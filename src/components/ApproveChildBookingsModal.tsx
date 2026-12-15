'use client'

import React, { useEffect, useState } from 'react'
import {
  Baby,
  Check,
  Link2,
  Loader2,
  Search,
  Sparkles,
  Ticket,
  UserCheck,
  X,
} from 'lucide-react'
import { MEMBER_TITLES, getMemberAge } from '@/lib/member-subscriptions'
import type { PendingChildApprovalItem } from '@/lib/pending-child-approvals'
import {
  ParentMemberPicker,
  type ChildParentOption,
} from '@/components/QuickAddChildMemberModal'
import {
  Button,
  FieldLabel,
  ModalShell,
  SelectInput,
  StatusBadge,
  TextInput,
  type BadgeTone,
} from '@/components/ui/primitives'

interface ExistingChildOption {
  id: number
  memberCode?: string | null
  fullName: string
  parentOneName?: string | null
  subsStatus: 'active' | 'arrears' | 'inactive'
}

function statusTone(status: string): BadgeTone {
  if (status === 'active') return 'emerald'
  if (status === 'arrears') return 'amber'
  return 'rose'
}

function formatShortDate(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

interface PendingChildCardProps {
  item: PendingChildApprovalItem
  onProcessed: (slotId: number, message: string, createdMember?: boolean) => void
}

function PendingChildCard({ item, onProcessed }: PendingChildCardProps) {
  const [title, setTitle] = useState('')
  const [firstName, setFirstName] = useState(item.suggestedFirstName)
  const [surname, setSurname] = useState(item.suggestedSurname)
  const [dob, setDob] = useState('')
  const [parentOne, setParentOne] = useState<ChildParentOption | null>(
    item.recommendedParentOne
      ? {
          id: item.recommendedParentOne.id,
          memberCode: item.recommendedParentOne.memberCode,
          fullName: item.recommendedParentOne.fullName,
          surname: item.recommendedParentOne.surname,
          phone: item.recommendedParentOne.phone,
          email: item.recommendedParentOne.email,
          subsStatus: item.recommendedParentOne.subsStatus,
        }
      : null,
  )
  const [parentTwo, setParentTwo] = useState<ChildParentOption | null>(
    item.recommendedParentTwo
      ? {
          id: item.recommendedParentTwo.id,
          memberCode: item.recommendedParentTwo.memberCode,
          fullName: item.recommendedParentTwo.fullName,
          surname: item.recommendedParentTwo.surname,
          phone: item.recommendedParentTwo.phone,
          email: item.recommendedParentTwo.email,
          subsStatus: item.recommendedParentTwo.subsStatus,
        }
      : null,
  )

  const [mode, setMode] = useState<'create' | 'link'>('create')
  const [linkQuery, setLinkQuery] = useState('')
  const [linkResults, setLinkResults] = useState<ExistingChildOption[]>([])
  const [searchingLink, setSearchingLink] = useState(false)
  const [selectedExistingChild, setSelectedExistingChild] = useState<ExistingChildOption | null>(
    item.existingChildCandidate
      ? {
          id: item.existingChildCandidate.id,
          memberCode: item.existingChildCandidate.memberCode,
          fullName: item.existingChildCandidate.fullName,
          parentOneName: item.existingChildCandidate.parentOneName,
          subsStatus: item.existingChildCandidate.subsStatus,
        }
      : null,
  )

  const [busyAction, setBusyAction] = useState<'approve' | 'link' | 'dismiss' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const computedAge = getMemberAge(dob)
  const isParentOneRecommended =
    Boolean(item.recommendedParentOne) && parentOne?.id === item.recommendedParentOne?.id
  const isParentTwoRecommended =
    Boolean(item.recommendedParentTwo) && parentTwo?.id === item.recommendedParentTwo?.id

  useEffect(() => {
    if (mode !== 'link') return
    const q = linkQuery.trim()
    if (q.length < 2) {
      setLinkResults([])
      return
    }
    let cancelled = false
    const timer = setTimeout(async () => {
      setSearchingLink(true)
      try {
        const res = await fetch(`/api/members/search?q=${encodeURIComponent(q)}`, {
          credentials: 'include',
        })
        if (!res.ok) return
        const data = await res.json()
        if (!cancelled) {
          const onlyKids = (data.members || []).filter(
            (m: ExistingChildOption & { isChildMember?: boolean }) => Boolean(m.isChildMember),
          )
          setLinkResults(onlyKids)
        }
      } finally {
        if (!cancelled) setSearchingLink(false)
      }
    }, 220)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [linkQuery, mode])

  async function handleApprove() {
    if (busyAction) return
    if (!firstName.trim()) {
      setError('Child First Name is required.')
      return
    }
    if (!parentOne) {
      setError('Parent Member 1 is required.')
      return
    }

    setBusyAction('approve')
    setError(null)
    try {
      const res = await fetch('/api/members/approve-child-from-booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'approve',
          slotId: item.slotId,
          title: title || null,
          firstName: firstName.trim(),
          surname: surname.trim() || null,
          dob: dob || null,
          parentOneId: parentOne.id,
          parentTwoId: parentTwo?.id || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Failed to approve Child Member.')
        return
      }
      const created = data.member
      onProcessed(
        item.slotId,
        `Approved ${created?.fullName || firstName} (${created?.memberCode || 'CHD'}) and linked to ${item.bookingCode}.`,
        true,
      )
    } catch {
      setError('Network error while approving Child Member.')
    } finally {
      setBusyAction(null)
    }
  }

  async function handleLinkExisting(childToLink?: ExistingChildOption) {
    const target = childToLink || selectedExistingChild
    if (busyAction || !target) return

    setBusyAction('link')
    setError(null)
    try {
      const res = await fetch('/api/members/approve-child-from-booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'link_existing',
          slotId: item.slotId,
          existingChildMemberId: target.id,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Failed to link existing Child Member.')
        return
      }
      onProcessed(
        item.slotId,
        `Linked ${item.attendeeName} on ${item.bookingCode} to ${target.fullName} (${target.memberCode || 'Child'}).`,
        false,
      )
    } catch {
      setError('Network error while linking Child Member.')
    } finally {
      setBusyAction(null)
    }
  }

  async function handleDismiss() {
    if (busyAction) return
    setBusyAction('dismiss')
    setError(null)
    try {
      const res = await fetch('/api/members/approve-child-from-booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'dismiss',
          slotId: item.slotId,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Failed to dismiss booking slot.')
        return
      }
      onProcessed(item.slotId, `Dismissed ${item.attendeeName} (${item.bookingCode}).`, false)
    } catch {
      setError('Network error while dismissing booking slot.')
    } finally {
      setBusyAction(null)
    }
  }

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm space-y-3.5">
      {/* Booking context header */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-neutral-100 pb-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-extrabold text-neutral-950">{item.attendeeName}</span>
            <StatusBadge tone="sky">
              <Ticket className="mr-1 inline h-3 w-3" />
              {item.ticketTypeName}
            </StatusBadge>
            <span className="rounded-md bg-neutral-100 px-2 py-0.5 font-mono text-xs font-bold text-neutral-700">
              {item.bookingCode}
            </span>
          </div>
          <div className="text-xs text-neutral-600">
            <span className="font-semibold text-neutral-800">{item.eventName}</span>
            {item.bookingCreatedAt ? ` · ${formatShortDate(item.bookingCreatedAt)}` : ''}
            {' · '}
            Primary Holder: <span className="font-bold text-neutral-900">{item.holderName}</span>
            {item.holderPhone ? ` (${item.holderPhone})` : ''}
          </div>
        </div>

        <button
          type="button"
          disabled={Boolean(busyAction)}
          onClick={() => {
            setError(null)
            setMode((m) => (m === 'create' ? 'link' : 'create'))
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-xs font-bold text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
        >
          <Link2 className="h-3.5 w-3.5" />
          {mode === 'create' ? 'Link Existing Instead' : 'Create New Child'}
        </button>
      </div>

      {/* Existing duplicate child hint */}
      {item.existingChildCandidate && mode === 'create' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-950">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>
              Possible existing Child Member:{' '}
              <strong>{item.existingChildCandidate.fullName}</strong>{' '}
              ({item.existingChildCandidate.memberCode || 'Child'}
              {item.existingChildCandidate.parentOneName
                ? ` · Parent: ${item.existingChildCandidate.parentOneName}`
                : ''}
              )
            </span>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={busyAction === 'link'}
            disabled={Boolean(busyAction)}
            onClick={() =>
              handleLinkExisting({
                id: item.existingChildCandidate!.id,
                memberCode: item.existingChildCandidate!.memberCode,
                fullName: item.existingChildCandidate!.fullName,
                parentOneName: item.existingChildCandidate!.parentOneName,
                subsStatus: item.existingChildCandidate!.subsStatus,
              })
            }
          >
            <Link2 className="h-3.5 w-3.5" />
            Link Existing
          </Button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-900">
          {error}
        </div>
      )}

      {mode === 'create' ? (
        <>
          {/* Parent matchers */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <ParentMemberPicker
                label="Parent Member 1"
                required
                selected={parentOne}
                excludeId={parentTwo?.id}
                placeholder="Search Parent 1 by name or phone…"
                onSelect={(p) => {
                  setParentOne(p)
                  if (!surname.trim() && p.surname) {
                    setSurname(p.surname)
                  }
                }}
                onClear={() => setParentOne(null)}
              />
              {isParentOneRecommended && item.recommendedParentOne && (
                <div className="flex items-center gap-1 text-[11px] font-semibold text-sky-700">
                  <Sparkles className="h-3 w-3 shrink-0" />
                  <span>Recommended: {item.recommendedParentOne.matchReason}</span>
                </div>
              )}
            </div>

            <div className="space-y-1">
              <ParentMemberPicker
                label="Parent Member 2 (Optional)"
                selected={parentTwo}
                excludeId={parentOne?.id}
                placeholder="Search 2nd parent…"
                onSelect={(p) => setParentTwo(p)}
                onClear={() => setParentTwo(null)}
              />
              {isParentTwoRecommended && item.recommendedParentTwo && (
                <div className="flex items-center gap-1 text-[11px] font-semibold text-sky-700">
                  <Sparkles className="h-3 w-3 shrink-0" />
                  <span>Recommended: {item.recommendedParentTwo.matchReason}</span>
                </div>
              )}
            </div>
          </div>

          {/* Child name & optional DOB */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-2">
              <FieldLabel htmlFor={`ac-title-${item.slotId}`}>Title</FieldLabel>
              <SelectInput
                id={`ac-title-${item.slotId}`}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              >
                <option value="">—</option>
                {MEMBER_TITLES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </SelectInput>
            </div>
            <div className="sm:col-span-4">
              <FieldLabel htmlFor={`ac-first-${item.slotId}`}>First Name *</FieldLabel>
              <TextInput
                id={`ac-first-${item.slotId}`}
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Child's first name"
              />
            </div>
            <div className="sm:col-span-3">
              <FieldLabel htmlFor={`ac-sur-${item.slotId}`}>Surname</FieldLabel>
              <TextInput
                id={`ac-sur-${item.slotId}`}
                value={surname}
                onChange={(e) => setSurname(e.target.value)}
                placeholder="Optional"
              />
            </div>
            <div className="sm:col-span-3">
              <div className="mb-1.5 flex items-center justify-between gap-1">
                <label
                  htmlFor={`ac-dob-${item.slotId}`}
                  className="text-sm font-bold text-neutral-800"
                >
                  DOB
                </label>
                {computedAge !== null && (
                  <span className="text-xs font-bold text-sky-700 tabular-nums">
                    {computedAge} yrs
                  </span>
                )}
              </div>
              <TextInput
                id={`ac-dob-${item.slotId}`}
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={busyAction === 'dismiss'}
              disabled={Boolean(busyAction)}
              onClick={handleDismiss}
            >
              <X className="h-4 w-4" />
              Dismiss
            </Button>
            <Button
              type="button"
              variant="success"
              size="sm"
              loading={busyAction === 'approve'}
              disabled={Boolean(busyAction)}
              onClick={handleApprove}
            >
              <Check className="h-4 w-4" />
              Approve &amp; Create Child Member
            </Button>
          </div>
        </>
      ) : (
        <div className="space-y-3">
          {selectedExistingChild ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-300 bg-sky-50 px-3 py-2.5 text-sm">
              <div className="min-w-0">
                <div className="truncate font-bold text-neutral-950">
                  {selectedExistingChild.fullName}
                </div>
                <div className="text-xs text-neutral-600">
                  {selectedExistingChild.memberCode || 'Child Member'}
                  {selectedExistingChild.parentOneName
                    ? ` · Parent: ${selectedExistingChild.parentOneName}`
                    : ''}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <StatusBadge tone={statusTone(selectedExistingChild.subsStatus)}>
                  {selectedExistingChild.subsStatus}
                </StatusBadge>
                <button
                  type="button"
                  onClick={() => setSelectedExistingChild(null)}
                  className="rounded-lg p-1 text-neutral-500 hover:bg-sky-100 hover:text-neutral-900"
                  aria-label="Clear selected child member"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="relative">
              <FieldLabel htmlFor={`ac-link-${item.slotId}`}>
                Search Existing Child Member
              </FieldLabel>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-neutral-500" />
                <TextInput
                  id={`ac-link-${item.slotId}`}
                  value={linkQuery}
                  onChange={(e) => setLinkQuery(e.target.value)}
                  placeholder="Type child or parent name…"
                  className="pl-9 pr-8"
                />
                {searchingLink && (
                  <Loader2 className="absolute right-3 top-3.5 h-4 w-4 animate-spin text-neutral-500" />
                )}
              </div>
              {linkResults.length > 0 && (
                <div className="mt-1 max-h-44 overflow-y-auto rounded-xl border border-neutral-300 bg-white shadow-lg">
                  {linkResults.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedExistingChild(c)
                        setLinkQuery('')
                        setLinkResults([])
                      }}
                      className="flex min-h-11 w-full items-center justify-between gap-2 border-b border-neutral-100 px-3 py-2 text-left text-xs last:border-b-0 hover:bg-neutral-50"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-bold text-neutral-950">{c.fullName}</div>
                        <div className="text-neutral-500">
                          {c.memberCode || 'Child Member'}
                          {c.parentOneName ? ` · Parent: ${c.parentOneName}` : ''}
                        </div>
                      </div>
                      <StatusBadge tone={statusTone(c.subsStatus)}>{c.subsStatus}</StatusBadge>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={busyAction === 'dismiss'}
              disabled={Boolean(busyAction)}
              onClick={handleDismiss}
            >
              <X className="h-4 w-4" />
              Dismiss
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={busyAction === 'link'}
              disabled={Boolean(busyAction) || !selectedExistingChild}
              onClick={() => handleLinkExisting()}
            >
              <Link2 className="h-4 w-4" />
              Link to Selected Child
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

interface ApproveChildBookingsModalProps {
  onClose: () => void
  onCountChange: (count: number) => void
  onMemberApproved: (message: string, shouldReloadMembers: boolean) => void
}

export function ApproveChildBookingsModal({
  onClose,
  onCountChange,
  onMemberApproved,
}: ApproveChildBookingsModalProps) {
  const [items, setItems] = useState<PendingChildApprovalItem[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [bannerMessage, setBannerMessage] = useState<string | null>(null)

  async function loadItems() {
    setLoading(true)
    setLoadError(null)
    try {
      const res = await fetch('/api/members/pending-child-approvals', {
        credentials: 'include',
        cache: 'no-store',
      })
      const data = await res.json()
      if (!res.ok) {
        setLoadError(data.error || 'Failed to load pending child approvals.')
        return
      }
      const nextItems = Array.isArray(data.items) ? data.items : []
      setItems(nextItems)
      onCountChange(nextItems.length)
    } catch {
      setLoadError('Network error while loading pending child approvals.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadItems()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function handleProcessed(slotId: number, message: string, createdMember?: boolean) {
    const next = items.filter((item) => item.slotId !== slotId)
    setItems(next)
    onCountChange(next.length)
    setBannerMessage(message)
    onMemberApproved(message, Boolean(createdMember))
  }

  return (
    <ModalShell
      title="Approve Child Members from Bookings"
      subtitle="Review plain-text child attendees booked under Child Member tickets. Parent Member 1 is auto-recommended from the primary booking holder."
      badge={
        <StatusBadge tone="sky">
          <Baby className="mr-1 inline h-3.5 w-3.5" />
          {items.length} Pending
        </StatusBadge>
      }
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4">
        {bannerMessage && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-950">
            <span>{bannerMessage}</span>
            <button
              type="button"
              onClick={() => setBannerMessage(null)}
              className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {loadError && (
          <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-sm font-semibold text-rose-900">
            {loadError}
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-sm font-semibold text-neutral-500">
            <Loader2 className="h-6 w-6 animate-spin text-sky-600" />
            <span>Loading pending child bookings…</span>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 px-6 py-10 text-center">
            <Baby className="mx-auto mb-2 h-8 w-8 text-emerald-600" />
            <div className="text-base font-extrabold text-neutral-900">All Caught Up</div>
            <p className="mt-1 text-sm text-neutral-600">
              There are no unlinked plain-text child attendees waiting for approval.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((item) => (
              <PendingChildCard
                key={item.slotId}
                item={item}
                onProcessed={handleProcessed}
              />
            ))}
          </div>
        )}

        <div className="flex justify-end pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </ModalShell>
  )
}
