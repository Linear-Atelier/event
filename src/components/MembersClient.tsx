'use client'

import React, { useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  CheckCircle2,
  Download,
  Edit3,
  Plus,
  Receipt,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react'
import { MEMBER_TITLES, type MemberTitle } from '@/lib/member-subscriptions'
import { compareFinancialYearCodesDesc } from '@/lib/financial-year'
import {
  Button,
  Card,
  EmptyState,
  FieldLabel,
  ModalShell,
  SelectInput,
  StatGrid,
  StatusBadge,
  TextArea,
  TextInput,
  type BadgeTone,
} from '@/components/ui/primitives'

export interface MemberSubRow {
  id: number
  financialYear: string
  amountPaid: number
  receiptNo: string | null
  paidAt: string | null
  paymentMode: string
  notes: string | null
}

export interface MemberRow {
  id: number
  memberCode: string | null
  refNo: string | null
  title: MemberTitle | null
  firstName: string
  surname: string | null
  fullName: string
  subscriptionAmount: number
  handlerId: number | null
  handlerName: string | null
  phone: string | null
  email: string | null
  dob: string | null
  address: string | null
  youth: boolean
  isInactive: boolean
  subsStatus: 'active' | 'arrears' | 'inactive'
  subsPaidUntil: string | null
  subscriptions: MemberSubRow[]
}

interface HandlerOption {
  id: number
  name: string
}

interface MembersClientProps {
  initialMembers: MemberRow[]
  handlers: HandlerOption[]
  currentFyCode: string
  canManage: boolean
}

function statusTone(status: MemberRow['subsStatus']): BadgeTone {
  if (status === 'active') return 'emerald'
  if (status === 'arrears') return 'amber'
  return 'neutral'
}

export function MembersClient({
  initialMembers,
  handlers,
  currentFyCode,
  canManage,
}: MembersClientProps) {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [members, setMembers] = useState<MemberRow[]>(initialMembers)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'arrears' | 'inactive' | 'youth'>('all')
  const [handlerFilter, setHandlerFilter] = useState<string>('all')
  const [toast, setToast] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [exporting, setExporting] = useState(false)

  // Subscriptions modal (Record + History combined)
  const [subsModalMember, setSubsModalMember] = useState<MemberRow | null>(null)
  const [subFy, setSubFy] = useState(currentFyCode)
  const [subAmount, setSubAmount] = useState('')
  const [subReceiptNo, setSubReceiptNo] = useState('')
  const [subMode, setSubMode] = useState<'CASH' | 'UPI' | 'BANK_TRANSFER' | 'LEGACY'>('CASH')
  const [subNotes, setSubNotes] = useState('')
  const [savingSub, setSavingSub] = useState(false)
  const [subError, setSubError] = useState<string | null>(null)

  // Add / Edit / View Member Profile Modal
  const [modalMember, setModalMember] = useState<MemberRow | 'new' | null>(null)
  const [formMemberCode, setFormMemberCode] = useState('')
  const [formRefNo, setFormRefNo] = useState('')
  const [formTitle, setFormTitle] = useState<string>('')
  const [formFirstName, setFormFirstName] = useState('')
  const [formSurname, setFormSurname] = useState('')
  const [formSubsAmt, setFormSubsAmt] = useState('240')
  const [formHandlerId, setFormHandlerId] = useState<string>('')
  const [formPhone, setFormPhone] = useState('')
  const [formEmail, setFormEmail] = useState('')
  const [formDob, setFormDob] = useState('')
  const [formAddress, setFormAddress] = useState('')
  const [formYouth, setFormYouth] = useState(false)
  const [formInactive, setFormInactive] = useState(false)
  const [savingMember, setSavingMember] = useState(false)
  const [memberError, setMemberError] = useState<string | null>(null)

  const handlerNameById = useMemo(
    () => new Map(handlers.map((h) => [h.id, h.name])),
    [handlers],
  )

  const stats = useMemo(() => {
    let active = 0
    let arrears = 0
    let inactive = 0
    let youth = 0
    let currentFyCollected = 0
    let currentFyExpected = 0

    for (const m of members) {
      if (m.youth) youth += 1
      if (m.subsStatus === 'active') active += 1
      else if (m.subsStatus === 'arrears') arrears += 1
      else inactive += 1

      if (!m.isInactive) {
        currentFyExpected += m.subscriptionAmount
      }
      const curSub = m.subscriptions.find((s) => s.financialYear === currentFyCode)
      if (curSub) {
        currentFyCollected += curSub.amountPaid
      }
    }

    const activeEligible = active + arrears
    const activePct = activeEligible > 0 ? Math.round((active / activeEligible) * 100) : 0

    return {
      total: members.length,
      active,
      arrears,
      inactive,
      youth,
      activePct,
      currentFyCollected,
      currentFyExpected,
    }
  }, [members, currentFyCode])

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase()
    return members.filter((m) => {
      if (statusFilter === 'youth') {
        if (!m.youth) return false
      } else if (statusFilter !== 'all' && m.subsStatus !== statusFilter) {
        return false
      }

      if (handlerFilter === 'unassigned') {
        if (m.handlerId !== null) return false
      } else if (handlerFilter !== 'all') {
        if (String(m.handlerId) !== handlerFilter) return false
      }

      if (!q) return true
      return (
        m.fullName.toLowerCase().includes(q) ||
        (m.refNo?.toLowerCase().includes(q) ?? false) ||
        (m.memberCode?.toLowerCase().includes(q) ?? false) ||
        (m.phone?.toLowerCase().includes(q) ?? false) ||
        m.subscriptions.some((s) => s.receiptNo?.toLowerCase().includes(q))
      )
    })
  }, [members, search, statusFilter, handlerFilter])

  function openSubsModal(m: MemberRow) {
    const existing = m.subscriptions.find((s) => s.financialYear === currentFyCode)
    setSubsModalMember(m)
    setSubFy(currentFyCode)
    setSubAmount(String(existing ? existing.amountPaid : m.subscriptionAmount || 240))
    setSubReceiptNo(existing?.receiptNo || '')
    setSubMode(
      existing?.paymentMode === 'UPI' ||
        existing?.paymentMode === 'BANK_TRANSFER' ||
        existing?.paymentMode === 'LEGACY'
        ? existing.paymentMode
        : 'CASH',
    )
    setSubNotes(existing?.notes || '')
    setSubError(null)
  }

  function loadSubIntoForm(s: MemberSubRow) {
    setSubFy(s.financialYear)
    setSubAmount(String(s.amountPaid))
    setSubReceiptNo(s.receiptNo || '')
    setSubMode(
      s.paymentMode === 'UPI' ||
        s.paymentMode === 'BANK_TRANSFER' ||
        s.paymentMode === 'LEGACY'
        ? s.paymentMode
        : 'CASH',
    )
    setSubNotes(s.notes || '')
    setSubError(null)
  }

  function openMemberModal(target: MemberRow | 'new') {
    setModalMember(target)
    setMemberError(null)

    if (target === 'new') {
      setFormMemberCode('')
      setFormRefNo('')
      setFormTitle('')
      setFormFirstName('')
      setFormSurname('')
      setFormSubsAmt('240')
      setFormHandlerId('')
      setFormPhone('')
      setFormEmail('')
      setFormDob('')
      setFormAddress('')
      setFormYouth(false)
      setFormInactive(false)
    } else {
      setFormMemberCode(target.memberCode || '')
      setFormRefNo(target.refNo || '')
      setFormTitle(target.title || '')
      setFormFirstName(target.firstName || '')
      setFormSurname(target.surname || '')
      setFormSubsAmt(String(target.subscriptionAmount || 0))
      setFormHandlerId(target.handlerId ? String(target.handlerId) : '')
      setFormPhone(target.phone || '')
      setFormEmail(target.email || '')
      setFormDob(target.dob || '')
      setFormAddress(target.address || '')
      setFormYouth(target.youth)
      setFormInactive(target.isInactive)
    }
  }

  async function handleSaveMember(e: React.FormEvent) {
    e.preventDefault()
    if (!canManage || !modalMember) return

    setSavingMember(true)
    setMemberError(null)
    try {
      const res = await fetch('/api/members/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          id: modalMember === 'new' ? undefined : modalMember.id,
          memberCode: formMemberCode || null,
          refNo: formRefNo || null,
          title: formTitle || null,
          firstName: formFirstName,
          surname: formSurname,
          subscriptionAmount: Number(formSubsAmt) || 0,
          handlerId: formHandlerId ? Number(formHandlerId) : null,
          phone: formPhone || null,
          email: formEmail || null,
          dob: formDob || null,
          address: formAddress || null,
          youth: formYouth,
          isInactive: formInactive,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setMemberError(data.error || 'Failed to save member')
        return
      }

      const saved = data.member
      const hId = saved.handler
        ? typeof saved.handler === 'object'
          ? Number(saved.handler.id)
          : Number(saved.handler)
        : null
      const nextRow: MemberRow = {
        id: Number(saved.id),
        memberCode: saved.memberCode || null,
        refNo: saved.refNo || null,
        title: saved.title || null,
        firstName: saved.firstName || saved.fullName,
        surname: saved.surname || null,
        fullName: saved.fullName,
        subscriptionAmount: Number(saved.subscriptionAmount) || 0,
        handlerId: hId,
        handlerName: hId ? handlerNameById.get(hId) || null : null,
        phone: saved.phone || null,
        email: saved.email || null,
        dob: saved.dob ? String(saved.dob).slice(0, 10) : null,
        address: saved.address || null,
        youth: Boolean(saved.youth),
        isInactive: Boolean(saved.isInactive),
        subsStatus: saved.subsStatus,
        subsPaidUntil: saved.subsPaidUntil || null,
        subscriptions: modalMember === 'new' ? [] : modalMember.subscriptions,
      }

      setMembers((prev) => {
        const exists = prev.some((m) => m.id === nextRow.id)
        const updated = exists
          ? prev.map((m) => (m.id === nextRow.id ? nextRow : m))
          : [nextRow, ...prev]
        return updated.sort((a, b) => (a.surname || a.fullName).localeCompare(b.surname || b.fullName))
      })

      setToast(
        modalMember === 'new'
          ? `Added member ${nextRow.fullName}.`
          : `Updated ${nextRow.fullName}.`,
      )
      setModalMember(null)
    } finally {
      setSavingMember(false)
    }
  }

  async function handleSaveSubscription(memberId: number) {
    if (!canManage) return
    setSavingSub(true)
    setSubError(null)
    try {
      const res = await fetch(`/api/members/${memberId}/subscriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          financialYear: subFy,
          amountPaid: Number(subAmount) || 0,
          receiptNo: subReceiptNo || null,
          paymentMode: subMode,
          notes: subNotes || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setSubError(data.error || 'Failed to save subscription')
        return
      }

      const subDoc = data.subscription
      const newSubRow: MemberSubRow = {
        id: Number(subDoc.id),
        financialYear: subDoc.financialYear,
        amountPaid: Number(subDoc.amountPaid) || 0,
        receiptNo: subDoc.receiptNo || null,
        paidAt: subDoc.paidAt || null,
        paymentMode: subDoc.paymentMode || 'CASH',
        notes: subDoc.notes || null,
      }

      setMembers((prev) =>
        prev.map((m) => {
          if (m.id !== memberId) return m
          const withoutFy = m.subscriptions.filter(
            (s) => s.financialYear !== newSubRow.financialYear,
          )
          const mergedSubs = [newSubRow, ...withoutFy].sort((a, b) =>
            compareFinancialYearCodesDesc(a.financialYear, b.financialYear),
          )
          const updated: MemberRow = {
            ...m,
            subsStatus: data.subsStatus,
            subsPaidUntil: data.subsPaidUntil,
            subscriptions: mergedSubs,
          }
          if (subsModalMember && subsModalMember.id === memberId) {
            setSubsModalMember(updated)
          }
          return updated
        }),
      )

      setToast(`Recorded ${newSubRow.financialYear} subscription (₹${newSubRow.amountPaid}).`)
      setSubReceiptNo('')
      setSubNotes('')
    } finally {
      setSavingSub(false)
    }
  }

  async function handleDeleteSubscription(memberId: number, subId: number) {
    if (!canManage) return
    setSavingSub(true)
    setSubError(null)
    try {
      const res = await fetch(`/api/members/${memberId}/subscriptions?subId=${subId}`, {
        method: 'DELETE',
        credentials: 'include',
      })
      const data = await res.json()
      if (!res.ok) {
        setSubError(data.error || 'Failed to remove subscription')
        return
      }

      setMembers((prev) =>
        prev.map((m) => {
          if (m.id !== memberId) return m
          const updated: MemberRow = {
            ...m,
            subsStatus: data.subsStatus,
            subsPaidUntil: data.subsPaidUntil,
            subscriptions: m.subscriptions.filter((s) => s.id !== subId),
          }
          if (subsModalMember && subsModalMember.id === memberId) {
            setSubsModalMember(updated)
          }
          return updated
        }),
      )
      setToast('Subscription record removed.')
    } finally {
      setSavingSub(false)
    }
  }

  async function handleImportCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setImporting(true)
    setToast(null)
    try {
      const csvText = await file.text()
      const res = await fetch('/api/members/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ csvText }),
      })
      const data = await res.json()
      if (!res.ok) {
        setToast(data.error || 'CSV import failed.')
        return
      }
      setToast(
        `Imported ${data.createdMembers} new, ${data.updatedMembers} updated members (${data.upsertedSubs} subscription records).`,
      )
      router.refresh()
    } finally {
      setImporting(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  async function handleExportExcel() {
    if (exporting) return
    setExporting(true)
    setToast(null)
    try {
      const res = await fetch('/api/members/export', { credentials: 'include' })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        setToast(data?.error || 'Failed to export Excel.')
        return
      }
      const blob = await res.blob()
      const disposition = res.headers.get('Content-Disposition') || ''
      const match = disposition.match(/filename="?([^"]+)"?/i)
      const fileName = match?.[1] || `aiaia-members-${new Date().toISOString().slice(0, 10)}.xlsx`
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch {
      setToast('Network error while exporting Excel.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-5">

      {/* Summary Metrics */}
      <StatGrid
        items={[
          {
            label: 'Members',
            value: stats.total,
            sub: `${stats.youth} youth`,
          },
          {
            label: `Active (${currentFyCode})`,
            value: stats.active,
            sub: `${stats.activePct}% paid`,
            tone: 'emerald',
            progressPct: stats.activePct,
          },
          {
            label: 'Arrears',
            value: stats.arrears,
            sub: `${stats.inactive} inactive`,
            tone: stats.arrears > 0 ? 'amber' : 'default',
          },
          {
            label: `${currentFyCode} Subs`,
            value: `₹${stats.currentFyCollected.toLocaleString('en-IN')}`,
            sub: `of ₹${stats.currentFyExpected.toLocaleString('en-IN')}`,
          },
        ]}
      />

      {toast && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-950">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss message"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-emerald-800 hover:bg-emerald-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-neutral-500" />
            <TextInput
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, REF NO, code, phone, or Rt No…"
              className="pl-11"
            />
          </div>
          <SelectInput
            aria-label="Filter by C/Member handler"
            value={handlerFilter}
            onChange={(e) => setHandlerFilter(e.target.value)}
          >
            <option value="all">All C/Members</option>
            <option value="unassigned">Unassigned Handler</option>
            {handlers.map((h) => (
              <option key={h.id} value={String(h.id)}>
                {h.name}
              </option>
            ))}
          </SelectInput>
        </div>

        <div className='flex justify-between'>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: 'all', label: `All (${stats.total})` },
                { key: 'active', label: `Active (${stats.active})` },
                { key: 'arrears', label: `Arrears (${stats.arrears})` },
                { key: 'inactive', label: `Inactive (${stats.inactive})` },
                { key: 'youth', label: `Youth (${stats.youth})` },
              ] as const
            ).map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => setStatusFilter(pill.key)}
                className={`min-h-10 rounded-full border px-4 text-sm font-bold transition ${statusFilter === pill.key
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-100'
                  }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
          {canManage && (
            <div className='flex gap-2'>
              <Button
                type="button"
                variant="success"
                loading={exporting}
                onClick={handleExportExcel}
              >
                {!exporting && <Download className="h-4 w-4" />}
                {exporting ? 'Exporting…' : 'Export Excel'}
              </Button>
              <Button type="button" variant="primary" onClick={() => openMemberModal('new')}>
                <Plus className="h-4 w-4" />
                Add Member
              </Button>
            </div>)}
        </div>
      </div>


      {/* Mobile Member Cards */}
      <div className="space-y-3 md:hidden">
        {filteredMembers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No matching members"
            description="Try clearing your search or switching filters above."
          />
        ) : (
          filteredMembers.map((m) => {
            const curSub = m.subscriptions.find((s) => s.financialYear === currentFyCode)
            return (
              <div
                key={m.id}
                className="overflow-hidden rounded-2xl border border-neutral-200 bg-white"
              >
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-base font-extrabold text-neutral-950">
                        {m.title ? `${m.title} ` : ''}
                        {m.fullName}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs font-semibold text-neutral-600 tabular-nums">
                        {m.refNo && <span>REF #{m.refNo}</span>}
                        {m.memberCode && <span>· {m.memberCode}</span>}
                        {m.handlerName && <span>· C/M: {m.handlerName}</span>}
                      </div>
                    </div>
                    <StatusBadge tone={statusTone(m.subsStatus)}>
                      {m.subsStatus.toUpperCase()}
                    </StatusBadge>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-2.5 text-xs font-semibold tabular-nums">
                    <span className="text-neutral-700">
                      Subs: ₹{m.subscriptionAmount.toLocaleString('en-IN')}/yr
                    </span>
                    {curSub ? (
                      <span className="text-emerald-700">
                        {currentFyCode}: ₹{curSub.amountPaid}
                        {curSub.receiptNo ? ` · Rt #${curSub.receiptNo}` : ''}
                      </span>
                    ) : (
                      <span className="text-amber-700">{currentFyCode}: Unpaid</span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 border-t border-neutral-200 bg-neutral-50 p-2.5">
                  <button
                    type="button"
                    onClick={() => openMemberModal(m)}
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 text-sm font-bold text-neutral-900 hover:bg-neutral-100"
                  >
                    <Edit3 className="h-4 w-4" />
                    {canManage ? 'Edit' : 'Details'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openSubsModal(m)}
                    className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold ${canManage
                      ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                      : 'bg-neutral-900 text-white hover:bg-neutral-800'
                      }`}
                  >
                    <Receipt className="h-4 w-4" />
                    {canManage ? (curSub ? 'Subs' : 'Record Subs') : 'Subs'}
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Desktop Members Table */}
      <Card className="hidden overflow-x-auto !p-0 md:block">
        <table className="min-w-full divide-y divide-neutral-200 text-left text-sm">
          <thead className="bg-neutral-50 text-xs font-bold uppercase tracking-wide text-neutral-600">
            <tr>
              <th className="px-4 py-3.5">Member ID / Ref</th>
              <th className="px-4 py-3.5">Member</th>
              <th className="px-4 py-3.5">C/Member</th>
              <th className="px-4 py-3.5">Annual Subs</th>
              <th className="px-4 py-3.5">{currentFyCode}</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {filteredMembers.map((m) => {
              const curSub = m.subscriptions.find((s) => s.financialYear === currentFyCode)
              return (
                <tr key={m.id} className="align-middle hover:bg-neutral-50/70">
                  <td className="px-4 py-3 tabular-nums">
                    <div className="font-bold text-neutral-950">
                      {m.memberCode || ''}
                    </div>
                    <div className="text-xs font-medium text-neutral-500">
                      {m.refNo ? `#${m.refNo}` : '—'}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-bold text-neutral-950">
                      {m.title ? `${m.title} ` : ''}
                      {m.fullName}
                    </div>
                    {m.phone && (
                      <div className="text-xs text-neutral-600 tabular-nums">{m.phone}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-neutral-700">
                    {m.handlerName || <span className="text-neutral-400">Unassigned</span>}
                  </td>
                  <td className="px-4 py-3 font-bold text-neutral-900 tabular-nums">
                    ₹{m.subscriptionAmount.toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {curSub ? (
                      <div>
                        <div className="font-bold text-emerald-700">₹{curSub.amountPaid}</div>
                        {curSub.receiptNo && (
                          <div className="text-xs text-neutral-600">Rt #{curSub.receiptNo}</div>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs font-bold text-amber-700">Unpaid</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge tone={statusTone(m.subsStatus)}>
                      {m.subsStatus.toUpperCase()}
                    </StatusBadge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openSubsModal(m)}
                        className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-bold ${canManage
                          ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                          : 'bg-neutral-900 text-white hover:bg-neutral-800'
                          }`}
                      >
                        <Receipt className="h-3.5 w-3.5" />
                        Subs
                      </button>
                      <button
                        type="button"
                        onClick={() => openMemberModal(m)}
                        className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-bold text-neutral-900 hover:bg-neutral-100"
                      >
                        {canManage ? 'Edit' : 'Details'}
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {filteredMembers.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-neutral-600">
                  No matching members found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>

      {/* COMBINED SUBSCRIPTIONS MODAL (RECORD + HISTORY) */}
      {subsModalMember && (
        <ModalShell
          title="Subscriptions"
          subtitle={`${subsModalMember.title ? `${subsModalMember.title} ` : ''}${subsModalMember.fullName}${subsModalMember.refNo ? ` · REF #${subsModalMember.refNo}` : ''}`}
          badge={
            <StatusBadge tone={statusTone(subsModalMember.subsStatus)}>
              {subsModalMember.subsStatus.toUpperCase()}
            </StatusBadge>
          }
          onClose={() => setSubsModalMember(null)}
          disableClose={savingSub}
          maxWidthClass="max-w-lg"
        >
          <div className="space-y-4">
            {subError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-sm font-semibold text-rose-900">
                {subError}
              </div>
            )}

            {canManage && (
              <div className="space-y-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
                <div className="text-xs font-extrabold uppercase tracking-wide text-neutral-600">
                  Record / Update Subscription
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <FieldLabel htmlFor="qsub-fy">Financial Year</FieldLabel>
                    <TextInput
                      id="qsub-fy"
                      value={subFy}
                      onChange={(e) => setSubFy(e.target.value)}
                      placeholder="FY26-27"
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="qsub-amt">Amount (₹)</FieldLabel>
                    <TextInput
                      id="qsub-amt"
                      type="number"
                      min={0}
                      value={subAmount}
                      onChange={(e) => setSubAmount(e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <FieldLabel htmlFor="qsub-rt">Receipt No (Rt No)</FieldLabel>
                    <TextInput
                      id="qsub-rt"
                      autoFocus
                      value={subReceiptNo}
                      onChange={(e) => setSubReceiptNo(e.target.value)}
                      placeholder="e.g. 7888"
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="qsub-mode">Payment Mode</FieldLabel>
                    <SelectInput
                      id="qsub-mode"
                      value={subMode}
                      onChange={(e) =>
                        setSubMode(e.target.value as 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'LEGACY')
                      }
                    >
                      <option value="CASH">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="BANK_TRANSFER">Bank Transfer</option>
                      <option value="LEGACY">Legacy Sheet</option>
                    </SelectInput>
                  </div>
                </div>
                <div>
                  <FieldLabel htmlFor="qsub-notes">Notes (Optional)</FieldLabel>
                  <TextInput
                    id="qsub-notes"
                    value={subNotes}
                    onChange={(e) => setSubNotes(e.target.value)}
                    placeholder="e.g. 6 months pro-rata"
                  />
                </div>
                <Button
                  type="button"
                  variant="success"
                  fullWidth
                  loading={savingSub}
                  onClick={() => handleSaveSubscription(subsModalMember.id)}
                >
                  {!savingSub && <CheckCircle2 className="h-4 w-4" />}
                  Save {subFy} Receipt
                </Button>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wide text-neutral-600">
                <span>Subscription History ({subsModalMember.subscriptions.length})</span>
                {canManage && subsModalMember.subscriptions.length > 0 && (
                  <span className="font-semibold normal-case text-neutral-500">
                    Tap a row to edit
                  </span>
                )}
              </div>

              {subsModalMember.subscriptions.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-neutral-300 py-6 text-center text-sm text-neutral-600">
                  No subscription records logged yet.
                </p>
              ) : (
                <div className="divide-y divide-neutral-200 rounded-2xl border border-neutral-200 bg-white">
                  {subsModalMember.subscriptions.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm"
                    >
                      <button
                        type="button"
                        disabled={!canManage}
                        onClick={() => loadSubIntoForm(s)}
                        className="min-w-0 flex-1 text-left disabled:cursor-default"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-neutral-950">
                            {s.financialYear}
                          </span>
                          <span className="font-bold text-emerald-700 tabular-nums">
                            ₹{s.amountPaid.toLocaleString('en-IN')}
                          </span>
                          {s.receiptNo && (
                            <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs font-bold text-neutral-700 tabular-nums">
                              Rt #{s.receiptNo}
                            </span>
                          )}
                        </div>
                        {s.notes && (
                          <div className="mt-0.5 text-xs text-neutral-600">{s.notes}</div>
                        )}
                      </button>
                      {canManage && (
                        <button
                          type="button"
                          disabled={savingSub}
                          onClick={() => handleDeleteSubscription(subsModalMember.id, s.id)}
                          aria-label={`Delete ${s.financialYear} record`}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-neutral-500 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </ModalShell>
      )}

      {/* ADD / EDIT / VIEW MEMBER PROFILE MODAL */}
      {modalMember && (
        <ModalShell
          title={
            modalMember === 'new'
              ? 'Add New Member'
              : `${modalMember.title ? `${modalMember.title} ` : ''}${modalMember.fullName}`
          }
          subtitle={
            modalMember === 'new'
              ? 'Create a member profile. Subscriptions can be recorded right after.'
              : `${modalMember.memberCode || ''}${modalMember.refNo ? ` · REF #${modalMember.refNo}` : ''}`
          }
          onClose={() => setModalMember(null)}
          disableClose={savingMember}
          maxWidthClass="max-w-xl"
        >
          <form onSubmit={handleSaveMember} className="space-y-3.5">
            {memberError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-sm font-semibold text-rose-900">
                {memberError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel htmlFor="m-code">Member Code</FieldLabel>
                <TextInput
                  id="m-code"
                  disabled={!canManage}
                  value={formMemberCode}
                  onChange={(e) => setFormMemberCode(e.target.value)}
                  placeholder="Auto (MEM-XXX)"
                />
              </div>
              <div>
                <FieldLabel htmlFor="m-ref">REF NO</FieldLabel>
                <TextInput
                  id="m-ref"
                  disabled={!canManage}
                  value={formRefNo}
                  onChange={(e) => setFormRefNo(e.target.value)}
                  placeholder="e.g. 277"
                />
              </div>
            </div>

            <div className="grid grid-cols-4 gap-3">
              <div>
                <FieldLabel htmlFor="m-title">Title</FieldLabel>
                <SelectInput
                  id="m-title"
                  disabled={!canManage}
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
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
                <FieldLabel htmlFor="m-first">Name</FieldLabel>
                <TextInput
                  id="m-first"
                  required
                  disabled={!canManage}
                  value={formFirstName}
                  onChange={(e) => setFormFirstName(e.target.value)}
                />
              </div>
              <div className="col-span-4 sm:col-span-1">
                <FieldLabel htmlFor="m-sur">Surname</FieldLabel>
                <TextInput
                  id="m-sur"
                  disabled={!canManage}
                  value={formSurname}
                  onChange={(e) => setFormSurname(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel htmlFor="m-subs">Annual Subs (₹)</FieldLabel>
                <TextInput
                  id="m-subs"
                  type="number"
                  min={0}
                  disabled={!canManage}
                  value={formSubsAmt}
                  onChange={(e) => setFormSubsAmt(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel htmlFor="m-handler">C/Member (Handler)</FieldLabel>
                <SelectInput
                  id="m-handler"
                  disabled={!canManage}
                  value={formHandlerId}
                  onChange={(e) => setFormHandlerId(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {handlers.map((h) => (
                    <option key={h.id} value={String(h.id)}>
                      {h.name}
                    </option>
                  ))}
                </SelectInput>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <FieldLabel htmlFor="m-phone">Phone</FieldLabel>
                <TextInput
                  id="m-phone"
                  disabled={!canManage}
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  placeholder="Optional"
                />
              </div>
              <div>
                <FieldLabel htmlFor="m-email">Email</FieldLabel>
                <TextInput
                  id="m-email"
                  type="email"
                  disabled={!canManage}
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="Optional"
                />
              </div>
              <div>
                <FieldLabel htmlFor="m-dob">Date of Birth</FieldLabel>
                <TextInput
                  id="m-dob"
                  type="date"
                  disabled={!canManage}
                  value={formDob}
                  onChange={(e) => setFormDob(e.target.value)}
                />
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="m-addr">Address</FieldLabel>
              <TextArea
                id="m-addr"
                rows={2}
                disabled={!canManage}
                value={formAddress}
                onChange={(e) => setFormAddress(e.target.value)}
                placeholder="Residential address"
              />
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-bold text-neutral-800">
                <input
                  type="checkbox"
                  disabled={!canManage}
                  checked={formYouth}
                  onChange={(e) => setFormYouth(e.target.checked)}
                  className="h-5 w-5 rounded accent-neutral-900"
                />
                Youth Member
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-bold text-neutral-800">
                <input
                  type="checkbox"
                  disabled={!canManage}
                  checked={formInactive}
                  onChange={(e) => setFormInactive(e.target.checked)}
                  className="h-5 w-5 rounded accent-neutral-900"
                />
                Manually Inactive
              </label>
            </div>

            {canManage && (
              <div className="flex gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={savingMember}
                  onClick={() => setModalMember(null)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  loading={savingMember}
                  className="flex-[1.5]"
                >
                  Save Member
                </Button>
              </div>
            )}
          </form>
        </ModalShell>
      )}
    </div>
  )
}
