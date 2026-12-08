'use client'

import React, { useEffect, useState } from 'react'
import { AlertTriangle, Baby, Loader2, Search, X } from 'lucide-react'
import { MEMBER_TITLES, getMemberAge } from '@/lib/member-subscriptions'
import {
  Button,
  FieldLabel,
  ModalShell,
  SelectInput,
  StatusBadge,
  TextInput,
  type BadgeTone,
} from '@/components/ui/primitives'

export interface ChildParentOption {
  id: number
  memberCode?: string | null
  fullName: string
  surname?: string | null
  phone?: string | null
  email?: string | null
  subsStatus: 'active' | 'arrears' | 'inactive'
}

export interface CreatedChildMemberResult {
  id: number
  memberCode?: string | null
  refNo?: string | null
  fullName: string
  surname?: string | null
  phone?: string | null
  email?: string | null
  dob?: string | null
  isChildMember: boolean
  parentOneId?: number | null
  parentOneName?: string | null
  parentTwoId?: number | null
  parentTwoName?: string | null
  subsStatus: 'active' | 'arrears' | 'inactive'
}

function statusTone(status: string): BadgeTone {
  if (status === 'active') return 'emerald'
  if (status === 'arrears') return 'amber'
  return 'rose'
}

interface ParentPickerProps {
  label: string
  required?: boolean
  selected: ChildParentOption | null
  onSelect: (p: ChildParentOption) => void
  onClear: () => void
  excludeId?: number | null
  placeholder: string
}

function ParentMemberPicker({
  label,
  required = false,
  selected,
  onSelect,
  onClear,
  excludeId,
  placeholder,
}: ParentPickerProps) {
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<ChildParentOption[]>([])

  useEffect(() => {
    const q = query.trim()
    if (!focused || selected || (q.length < 2 && !/^\d+$/.test(q))) return

    let cancelled = false
    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const res = await fetch(
          `/api/members/search?q=${encodeURIComponent(q)}&excludeChildren=1`,
          { credentials: 'include' },
        )
        if (res.ok && !cancelled) {
          const data = await res.json()
          setResults(
            (data.members || []).filter((m: ChildParentOption) => m.id !== excludeId),
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, 200)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query, focused, selected, excludeId])

  const visibleResults =
    focused && !selected && (query.trim().length >= 2 || /^\d+$/.test(query.trim()))
      ? results
      : []

  return (
    <div className="relative">
      <FieldLabel>
        {label} {required ? '*' : ''}
      </FieldLabel>
      {selected ? (
        <div className="flex min-h-12 items-center justify-between gap-2 rounded-xl border border-neutral-300 bg-neutral-50 px-3.5 py-2">
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-neutral-950">{selected.fullName}</div>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-neutral-600">
              {selected.memberCode && <span>{selected.memberCode}</span>}
              <StatusBadge tone={statusTone(selected.subsStatus)}>
                {selected.subsStatus}
              </StatusBadge>
            </div>
          </div>
          <button
            type="button"
            onClick={onClear}
            aria-label={`Clear ${label}`}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-neutral-500" />
          <TextInput
            type="text"
            value={query}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 180)}
            onChange={(e) => {
              setQuery(e.target.value)
              setFocused(true)
            }}
            placeholder={placeholder}
            className="pl-11 pr-10"
          />
          {focused && loading && (
            <Loader2 className="absolute right-3.5 top-3.5 h-5 w-5 animate-spin text-neutral-500" />
          )}
        </div>
      )}

      {visibleResults.length > 0 && (
        <div className="absolute z-30 mt-1.5 max-h-52 w-full overflow-y-auto rounded-xl border border-neutral-300 bg-white shadow-xl">
          {visibleResults.map((m) => (
            <button
              key={m.id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault()
                onSelect(m)
                setQuery('')
                setResults([])
                setFocused(false)
              }}
              className="flex min-h-12 w-full items-center justify-between gap-2 border-b border-neutral-200 px-3.5 py-2 text-left last:border-b-0 hover:bg-neutral-100"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-neutral-950">{m.fullName}</div>
                <div className="text-xs text-neutral-600">
                  {m.memberCode || 'Member'}
                  {m.phone ? ` · ${m.phone}` : ''}
                </div>
              </div>
              <StatusBadge tone={statusTone(m.subsStatus)}>{m.subsStatus}</StatusBadge>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

interface QuickAddChildMemberModalProps {
  initialName?: string
  initialParentOne?: ChildParentOption | null
  onClose: () => void
  onCreated: (child: CreatedChildMemberResult) => void
}

export function QuickAddChildMemberModal({
  initialName = '',
  initialParentOne = null,
  onClose,
  onCreated,
}: QuickAddChildMemberModalProps) {
  const [parentOne, setParentOne] = useState<ChildParentOption | null>(initialParentOne)
  const [parentTwo, setParentTwo] = useState<ChildParentOption | null>(null)
  const [title, setTitle] = useState('')
  const [firstName, setFirstName] = useState(() => {
    const trimmed = initialName.trim()
    if (!trimmed) return ''
    const parts = trimmed.split(/\s+/)
    return parts.length > 1 ? parts.slice(0, -1).join(' ') : trimmed
  })
  const [surname, setSurname] = useState(() => {
    const trimmed = initialName.trim()
    if (trimmed) {
      const parts = trimmed.split(/\s+/)
      if (parts.length > 1) return parts[parts.length - 1]
    }
    return initialParentOne?.surname || ''
  })
  const [nickname, setNickname] = useState('')
  const [dob, setDob] = useState('')
  const [phone, setPhone] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const computedAge = getMemberAge(dob)
  const neitherParentActive =
    Boolean(parentOne) &&
    parentOne?.subsStatus !== 'active' &&
    parentTwo?.subsStatus !== 'active'

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (saving) return
    if (!parentOne) {
      setError('Parent Member 1 is required.')
      return
    }
    if (!firstName.trim()) {
      setError('Child Name is required.')
      return
    }
    if (!dob) {
      setError('Date of Birth is required.')
      return
    }

    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/members/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          isChildMember: true,
          title: title || null,
          firstName: firstName.trim(),
          surname: surname.trim() || null,
          nickname: nickname.trim() || null,
          dob,
          phone: phone.trim() || null,
          parentOneId: parentOne.id,
          parentTwoId: parentTwo?.id || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Failed to add Child Member.')
        return
      }

      const saved = data.member
      onCreated({
        id: Number(saved.id),
        memberCode: saved.memberCode || null,
        refNo: saved.refNo || null,
        fullName: saved.fullName,
        surname: saved.surname || null,
        phone: saved.phone || parentOne.phone || parentTwo?.phone || null,
        email: saved.email || parentOne.email || parentTwo?.email || null,
        dob: saved.dob ? String(saved.dob).slice(0, 10) : dob,
        isChildMember: true,
        parentOneId: parentOne.id,
        parentOneName: parentOne.fullName,
        parentTwoId: parentTwo?.id || null,
        parentTwoName: parentTwo?.fullName || null,
        subsStatus: saved.subsStatus || 'arrears',
      })
    } catch {
      setError('Network error while adding Child Member.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalShell
      title="Add Child Member"
      subtitle="Zero-subscription child profile linked to Parent Member 1 (and optional Parent 2) for member-rate bookings."
      badge={
        <StatusBadge tone="sky">
          <Baby className="mr-1 inline h-3.5 w-3.5" />
          Child Member
        </StatusBadge>
      }
      onClose={onClose}
      disableClose={saving}
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-sm font-semibold text-rose-900">
            {error}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <ParentMemberPicker
            label="Parent Member 1"
            required
            selected={parentOne}
            excludeId={parentTwo?.id}
            placeholder="Search parent name or phone…"
            onSelect={(p) => {
              setParentOne(p)
              if (!surname.trim() && p.surname) {
                setSurname(p.surname)
              }
            }}
            onClear={() => setParentOne(null)}
          />
          <ParentMemberPicker
            label="Parent Member 2 (Optional)"
            selected={parentTwo}
            excludeId={parentOne?.id}
            placeholder="Search 2nd parent…"
            onSelect={(p) => setParentTwo(p)}
            onClear={() => setParentTwo(null)}
          />
        </div>

        {neitherParentActive && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-950">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>
              Neither linked parent currently has an <strong>active</strong> subscription. This child
              can be saved now, but Member-Only tickets require at least one active parent.
            </span>
          </div>
        )}

        <div className="grid grid-cols-4 gap-3">
          <div>
            <FieldLabel htmlFor="qc-title">Title</FieldLabel>
            <SelectInput
              id="qc-title"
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
          <div className="col-span-3 sm:col-span-2">
            <FieldLabel htmlFor="qc-first">Name *</FieldLabel>
            <TextInput
              id="qc-first"
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Child's first name"
            />
          </div>
          <div className="col-span-4 sm:col-span-1">
            <FieldLabel htmlFor="qc-sur">Surname</FieldLabel>
            <TextInput
              id="qc-sur"
              value={surname}
              onChange={(e) => setSurname(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-1">
              <label htmlFor="qc-dob" className="text-sm font-bold text-neutral-800">
                Date of Birth *
              </label>
              {computedAge !== null && (
                <span className="text-xs font-bold text-sky-700 tabular-nums">
                  {computedAge} yrs
                </span>
              )}
            </div>
            <TextInput
              id="qc-dob"
              type="date"
              required
              value={dob}
              onChange={(e) => setDob(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="qc-nick">Nickname</FieldLabel>
            <TextInput
              id="qc-nick"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Optional"
            />
          </div>
          <div>
            <FieldLabel htmlFor="qc-phone">Phone</FieldLabel>
            <TextInput
              id="qc-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Optional"
            />
          </div>
        </div>

        <div className="flex gap-2.5 pt-2">
          <Button
            type="button"
            variant="secondary"
            disabled={saving}
            onClick={onClose}
            className="flex-1"
          >
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={saving} className="flex-[1.5]">
            Save Child Member
          </Button>
        </div>
      </form>
    </ModalShell>
  )
}
