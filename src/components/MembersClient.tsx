'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertTriangle,
  ArrowRightLeft,
  ArrowUpRight,
  Baby,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Edit3,
  Edit3Icon,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Receipt,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react'
import { MEMBER_TITLES, getMemberAge, type MemberTitle } from '@/lib/member-subscriptions'
import { ApproveChildBookingsModal } from '@/components/ApproveChildBookingsModal'
import {
  MEMBERS_PAGE_SIZE,
  type HandlerOption,
  type MembersPageResult,
  type MembersPageStats,
  type MemberStatusFilter,
  type UnassignedCounts,
} from '@/lib/members-query'
import {
  compareFinancialYearCodesDesc,
  formatFinancialYearRange,
  formatFinancialYearShort,
  getAdjacentFinancialYear,
  listFinancialYearsBetween,
} from '@/lib/financial-year'
import {
  buildMemberSubscriptionLedger,
  buildSubscriptionReminderText,
  type MemberLedgerSummary,
} from '@/lib/subscription-ledger'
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
  nickname: string | null
  fullName: string
  subscriptionAmount: number
  handlerId: number | null
  handlerName: string | null
  phone: string | null
  email: string | null
  dob: string | null
  address: string | null
  youth: boolean
  spouseOfMember: boolean
  childOfMember: boolean
  isChildMember: boolean
  age: number | null
  upgradeEligible: boolean
  parentOneId: number | null
  parentOneName: string | null
  parentOneHandlerId: number | null
  parentTwoId: number | null
  parentTwoName: string | null
  isArchived: boolean
  joinedFy: string | null
  subsStatus: 'active' | 'arrears' | 'inactive'
  subsPaidUntil: string | null
  lastReminderSentAt: string | null
  lastReminderChannel: string | null
  subscriptions: MemberSubRow[]
}

interface MembersClientProps {
  initialPage: MembersPageResult
  handlers: HandlerOption[]
  initialUnassignedCounts: UnassignedCounts
  currentFyCode: string
  canManage: boolean
  isSuperAdmin: boolean
  initialPendingChildCount: number
  whatsappRemindersEnabled: boolean
  initialScopedToOwn: boolean
  totalMembersCount: number
  currentUser: {
    id: number
    name: string
    phone: string | null
    email: string | null
  }
}

function statusTone(status: MemberRow['subsStatus']): BadgeTone {
  if (status === 'active') return 'emerald'
  if (status === 'arrears') return 'amber'
  return 'neutral'
}

function normalizeWaDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.length === 10) return `91${digits}`
  return digits
}

export function MembersClient({
  initialPage,
  handlers,
  initialUnassignedCounts,
  currentFyCode,
  canManage,
  isSuperAdmin,
  initialPendingChildCount,
  whatsappRemindersEnabled,
  initialScopedToOwn,
  totalMembersCount,
  currentUser,
}: MembersClientProps) {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const headerCheckboxRef = useRef<HTMLInputElement | null>(null)
  const fetchSeqRef = useRef(0)
  const didMountSearchRef = useRef(false)

  const [members, setMembers] = useState<MemberRow[]>(initialPage.members)
  const [pendingChildCount, setPendingChildCount] = useState<number>(initialPendingChildCount)
  const [childApprovalModalOpen, setChildApprovalModalOpen] = useState(false)
  const [page, setPage] = useState<number>(initialPage.page)
  const [totalDocs, setTotalDocs] = useState<number>(initialPage.totalDocs)
  const [totalPages, setTotalPages] = useState<number>(initialPage.totalPages)
  const [stats, setStats] = useState<MembersPageStats>(initialPage.stats)
  const [matchingEmailDueIds, setMatchingEmailDueIds] = useState<number[]>(
    initialPage.matchingEmailDueIds,
  )
  const [matchingMemberIds, setMatchingMemberIds] = useState<number[]>(
    initialPage.matchingMemberIds,
  )
  const [handlerList, setHandlerList] = useState<HandlerOption[]>(handlers)
  const [unassignedCounts, setUnassignedCounts] = useState<UnassignedCounts>(
    initialUnassignedCounts,
  )
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [loadedAll, setLoadedAll] = useState(!initialScopedToOwn)
  const [loadingPage, setLoadingPage] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<MemberStatusFilter>('all')
  const [handlerFilter, setHandlerFilter] = useState<string>(
    initialScopedToOwn ? String(currentUser.id) : 'all',
  )
  const [toast, setToast] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [exporting, setExporting] = useState(false)

  // Subscriptions Ledger Modal (zero-typing year-by-year timeline)
  const [subsModalMemberId, setSubsModalMemberId] = useState<number | null>(null)
  const [editingFy, setEditingFy] = useState<string | null>(null)
  const [subAmount, setSubAmount] = useState('')
  const [subReceiptNo, setSubReceiptNo] = useState('')
  const [subMode, setSubMode] = useState<'CASH' | 'UPI' | 'BANK_TRANSFER' | 'LEGACY' | 'WAIVED'>('CASH')
  const [subNotes, setSubNotes] = useState('')
  const [extraEarlierFy, setExtraEarlierFy] = useState('')
  const [savingSub, setSavingSub] = useState(false)
  const [subError, setSubError] = useState<string | null>(null)

  // Reminder Modal (single or bulk)
  const [remindMemberId, setRemindMemberId] = useState<number | null>(null)
  const [sendingReminder, setSendingReminder] = useState(false)
  const [bulkReminding, setBulkReminding] = useState(false)
  const [copiedReminder, setCopiedReminder] = useState(false)

  // Add / Edit / View Member Profile Modal
  const [modalMember, setModalMember] = useState<MemberRow | 'new' | null>(null)
  const [formMemberCode, setFormMemberCode] = useState('')
  const [formRefNo, setFormRefNo] = useState('')
  const [formTitle, setFormTitle] = useState<string>('')
  const [formFirstName, setFormFirstName] = useState('')
  const [formSurname, setFormSurname] = useState('')
  const [formNickname, setFormNickname] = useState('')
  const [formSubsAmt, setFormSubsAmt] = useState('240')
  const [formHandlerId, setFormHandlerId] = useState<string>('')
  const [formJoinedFy, setFormJoinedFy] = useState<string>('')
  const [formPhone, setFormPhone] = useState('')
  const [formEmail, setFormEmail] = useState('')
  const [formDob, setFormDob] = useState('')
  const [formAddress, setFormAddress] = useState('')
  const [formYouth, setFormYouth] = useState(false)
  const [formSpouseOfMember, setFormSpouseOfMember] = useState(false)
  const [formChildOfMember, setFormChildOfMember] = useState(false)
  const [formIsChildMember, setFormIsChildMember] = useState(false)
  const [formParentOne, setFormParentOne] = useState<{
    id: number
    name: string
    surname?: string | null
    handlerId?: number | null
    subsStatus?: string | null
  } | null>(null)
  const [formParentTwo, setFormParentTwo] = useState<{
    id: number
    name: string
    subsStatus?: string | null
  } | null>(null)
  const [parentPickerSlot, setParentPickerSlot] = useState<1 | 2 | null>(null)
  const [parentPickerQuery, setParentPickerQuery] = useState('')
  const [parentPickerResults, setParentPickerResults] = useState<
    Array<{
      id: number
      memberCode?: string | null
      fullName: string
      surname?: string | null
      phone?: string | null
      handlerId?: number | null
      subsStatus: string
    }>
  >([])
  const [searchingParents, setSearchingParents] = useState(false)
  const [formArchived, setFormArchived] = useState(false)
  const [savingMember, setSavingMember] = useState(false)
  const [memberError, setMemberError] = useState<string | null>(null)

  // 15+ Child -> Regular Member Upgrade Modal
  const [upgradeTarget, setUpgradeTarget] = useState<MemberRow | null>(null)
  const [upgradeSubsAmt, setUpgradeSubsAmt] = useState('240')
  const [upgradeJoinedFy, setUpgradeJoinedFy] = useState(currentFyCode)
  const [upgradeHandlerId, setUpgradeHandlerId] = useState('')
  const [upgradeYouth, setUpgradeYouth] = useState(true)
  const [upgradeRefNo, setUpgradeRefNo] = useState('')
  const [upgrading, setUpgrading] = useState(false)
  const [upgradeError, setUpgradeError] = useState<string | null>(null)

  // Batch Reassign Handler Modal
  const [reassignModalOpen, setReassignModalOpen] = useState(false)
  const [reassignMode, setReassignMode] = useState<'selected' | 'from_handler'>('from_handler')
  const [reassignFromHandler, setReassignFromHandler] = useState<string>('')
  const [reassignToHandler, setReassignToHandler] = useState<string>('')
  const [reassignIncludeArchived, setReassignIncludeArchived] = useState(true)
  const [reassigning, setReassigning] = useState(false)
  const [reassignError, setReassignError] = useState<string | null>(null)

  const handlerById = useMemo(
    () => new Map(handlerList.map((h) => [h.id, h])),
    [handlerList],
  )
  const handlerNameById = useMemo(
    () => new Map(handlerList.map((h) => [h.id, h.name])),
    [handlerList],
  )
  const activeHandlers = useMemo(
    () => handlerList.filter((h) => h.isActiveHandler),
    [handlerList],
  )
  const formerHandlersWithMembers = useMemo(
    () => handlerList.filter((h) => !h.isActiveHandler && h.assignedCount > 0),
    [handlerList],
  )
  const sourceHandlerOptions = useMemo(
    () => [
      ...formerHandlersWithMembers,
      ...activeHandlers.filter((h) => h.assignedCount > 0),
    ],
    [formerHandlersWithMembers, activeHandlers],
  )
  const activeFilterHandler = useMemo(() => {
    const id = Number(handlerFilter)
    return Number.isInteger(id) && id > 0 ? handlerById.get(id) || null : null
  }, [handlerFilter, handlerById])

  // Selectable FY options for Profile "Member Since" & "Add Earlier Year"
  const selectableFys = useMemo(() => {
    const start = getAdjacentFinancialYear(currentFyCode, -11).code
    const end = getAdjacentFinancialYear(currentFyCode, 1).code
    return listFinancialYearsBetween(start, end).reverse()
  }, [currentFyCode])

  // Precompute April–March ledger & gap summary for the current page's members
  const ledgerByMemberId = useMemo(() => {
    const map = new Map<number, MemberLedgerSummary>()
    for (const m of members) {
      map.set(
        m.id,
        buildMemberSubscriptionLedger({
          joinedFy: m.joinedFy,
          subscriptionAmount: m.subscriptionAmount,
          subscriptions: m.subscriptions,
          currentFyCode,
          isArchived: m.isArchived,
          isChildMember: m.isChildMember,
        }),
      )
    }
    return map
  }, [members, currentFyCode])

  const fetchPage = useCallback(
    async (opts: {
      page?: number
      handler?: string
      status?: MemberStatusFilter
      q?: string
      markLoadedAll?: boolean
      scrollToTop?: boolean
    }) => {
      const targetPage = opts.page ?? page
      const targetHandler = opts.handler ?? handlerFilter
      const targetStatus = opts.status ?? statusFilter
      const targetQ = opts.q ?? search

      const reqId = ++fetchSeqRef.current
      setLoadingPage(true)
      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          limit: String(MEMBERS_PAGE_SIZE),
          handler: targetHandler,
          status: targetStatus,
          q: targetQ,
        })
        const res = await fetch(`/api/members/list?${params.toString()}`)
        const data = (await res.json()) as MembersPageResult & { error?: string }
        if (reqId !== fetchSeqRef.current) return
        if (!res.ok) {
          setToast(data.error || 'Failed to load members.')
          return
        }
        setMembers(data.members)
        setPage(data.page)
        setTotalDocs(data.totalDocs)
        setTotalPages(data.totalPages)
        setStats(data.stats)
        setMatchingEmailDueIds(data.matchingEmailDueIds)
        setMatchingMemberIds(data.matchingMemberIds || [])
        if (opts.markLoadedAll || targetHandler !== String(currentUser.id)) {
          setLoadedAll(true)
        }
        if (opts.scrollToTop && typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }
      } catch {
        if (reqId === fetchSeqRef.current) {
          setToast('Network error while loading members.')
        }
      } finally {
        if (reqId === fetchSeqRef.current) {
          setLoadingPage(false)
        }
      }
    },
    [page, handlerFilter, statusFilter, search, currentUser.id],
  )

  // Debounced server-side search
  useEffect(() => {
    if (!didMountSearchRef.current) {
      didMountSearchRef.current = true
      return
    }
    const timer = setTimeout(() => {
      setSelectedIds(new Set())
      void fetchPage({ page: 1, q: search })
    }, 250)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const filteredMembers = members

  const allPageSelected =
    filteredMembers.length > 0 && filteredMembers.every((m) => selectedIds.has(m.id))
  const somePageSelected = filteredMembers.some((m) => selectedIds.has(m.id))

  useEffect(() => {
    if (headerCheckboxRef.current) {
      headerCheckboxRef.current.indeterminate = somePageSelected && !allPageSelected
    }
  }, [somePageSelected, allPageSelected])

  function toggleSelectMember(id: number) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleSelectPage() {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (allPageSelected) {
        for (const m of filteredMembers) next.delete(m.id)
      } else {
        for (const m of filteredMembers) next.add(m.id)
      }
      return next
    })
  }

  function selectAllMatching() {
    setSelectedIds(new Set(matchingMemberIds))
  }

  function clearSelection() {
    setSelectedIds(new Set())
  }

  function openReassignModal(mode: 'selected' | 'from_handler', presetFrom?: string) {
    if (!canManage) return
    setReassignMode(mode)
    if (presetFrom !== undefined) {
      setReassignFromHandler(presetFrom)
    } else if (handlerFilter === 'unassigned' && unassignedCounts.total > 0) {
      setReassignFromHandler('unassigned')
    } else if (
      handlerFilter !== 'all' &&
      handlerFilter !== 'unassigned' &&
      (handlerById.get(Number(handlerFilter))?.assignedCount || 0) > 0
    ) {
      setReassignFromHandler(handlerFilter)
    } else if (formerHandlersWithMembers.length > 0) {
      setReassignFromHandler(String(formerHandlersWithMembers[0].id))
    } else if (sourceHandlerOptions.length > 0) {
      setReassignFromHandler(String(sourceHandlerOptions[0].id))
    } else if (unassignedCounts.total > 0) {
      setReassignFromHandler('unassigned')
    } else {
      setReassignFromHandler('')
    }
    setReassignToHandler('')
    setReassignIncludeArchived(true)
    setReassignError(null)
    setReassignModalOpen(true)
  }

  async function handleReassignSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canManage || reassigning) return
    if (!reassignToHandler) {
      setReassignError('Please choose a target handler (or Unassigned).')
      return
    }

    const targetHandlerId =
      reassignToHandler === 'unassigned' ? null : Number(reassignToHandler)

    if (reassignMode === 'selected' && selectedIds.size === 0) {
      setReassignError('No members selected.')
      return
    }
    if (reassignMode === 'from_handler' && !reassignFromHandler) {
      setReassignError('Please choose a source handler.')
      return
    }

    setReassigning(true)
    setReassignError(null)
    try {
      const payloadBody =
        reassignMode === 'selected'
          ? {
            mode: 'ids',
            memberIds: Array.from(selectedIds),
            targetHandlerId,
          }
          : {
            mode: 'from_handler',
            fromHandlerId:
              reassignFromHandler === 'unassigned'
                ? 'unassigned'
                : Number(reassignFromHandler),
            targetHandlerId,
            includeArchived: reassignIncludeArchived,
          }

      const res = await fetch('/api/members/reassign-handler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payloadBody),
      })
      const data = await res.json()
      if (!res.ok) {
        setReassignError(data.error || 'Failed to reassign handler.')
        return
      }

      const nextHandlers: HandlerOption[] = data.handlers || handlerList
      setHandlerList(nextHandlers)
      if (data.unassignedCounts) setUnassignedCounts(data.unassignedCounts)
      setSelectedIds(new Set())
      setReassignModalOpen(false)

      const count = Number(data.updatedCount) || 0
      setToast(
        `Reassigned ${count} ${count === 1 ? 'member' : 'members'} to ${data.targetHandlerName || 'Unassigned'}.`,
      )

      const currentFilterStillExists =
        handlerFilter === 'all' ||
        handlerFilter === 'unassigned' ||
        nextHandlers.some((h) => String(h.id) === handlerFilter)

      if (!currentFilterStillExists) {
        setHandlerFilter('all')
        await fetchPage({ page: 1, handler: 'all', markLoadedAll: true })
      } else {
        await fetchPage({ page })
      }
    } catch {
      setReassignError('Network error while reassigning handler.')
    } finally {
      setReassigning(false)
    }
  }

  const subsModalMember = useMemo(
    () => (subsModalMemberId ? members.find((m) => m.id === subsModalMemberId) || null : null),
    [members, subsModalMemberId],
  )
  const subsModalLedger = useMemo(
    () => (subsModalMember ? ledgerByMemberId.get(subsModalMember.id) || null : null),
    [subsModalMember, ledgerByMemberId],
  )

  const remindMember = useMemo(
    () => (remindMemberId ? members.find((m) => m.id === remindMemberId) || null : null),
    [members, remindMemberId],
  )
  const remindLedger = useMemo(
    () => (remindMember ? ledgerByMemberId.get(remindMember.id) || null : null),
    [remindMember, ledgerByMemberId],
  )

  function openSubsModal(m: MemberRow) {
    setSubsModalMemberId(m.id)
    setEditingFy(null)
    setExtraEarlierFy('')
    setSubError(null)
  }

  function startEditingFy(member: MemberRow, fyCode: string, existing: MemberSubRow | null) {
    setEditingFy(fyCode)
    setSubAmount(String(existing ? existing.amountPaid : member.subscriptionAmount || 240))
    setSubReceiptNo(existing?.receiptNo || '')
    setSubMode(
      existing?.paymentMode === 'UPI' ||
        existing?.paymentMode === 'BANK_TRANSFER' ||
        existing?.paymentMode === 'LEGACY' ||
        existing?.paymentMode === 'WAIVED'
        ? existing.paymentMode
        : 'CASH',
    )
    setSubNotes(existing?.notes || '')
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
      setFormNickname('')
      setFormSubsAmt('240')
      setFormHandlerId(
        initialScopedToOwn && handlerFilter === String(currentUser.id)
          ? String(currentUser.id)
          : '',
      )
      setFormJoinedFy(currentFyCode)
      setFormPhone('')
      setFormEmail('')
      setFormDob('')
      setFormAddress('')
      setFormYouth(false)
      setFormSpouseOfMember(false)
      setFormChildOfMember(false)
      setFormIsChildMember(false)
      setFormParentOne(null)
      setFormParentTwo(null)
      setFormArchived(false)
    } else {
      setFormMemberCode(target.memberCode || '')
      setFormRefNo(target.refNo || '')
      setFormTitle(target.title || '')
      setFormFirstName(target.firstName || '')
      setFormSurname(target.surname || '')
      setFormNickname(target.nickname || '')
      setFormSubsAmt(String(target.subscriptionAmount || 0))
      setFormHandlerId(target.handlerId ? String(target.handlerId) : '')
      setFormJoinedFy(target.joinedFy || '')
      setFormPhone(target.phone || '')
      setFormEmail(target.email || '')
      setFormDob(target.dob || '')
      setFormAddress(target.address || '')
      setFormYouth(target.youth)
      setFormSpouseOfMember(target.spouseOfMember)
      setFormChildOfMember(target.childOfMember)
      setFormIsChildMember(target.isChildMember)
      setFormParentOne(
        target.parentOneId
          ? {
            id: target.parentOneId,
            name: target.parentOneName || `Member #${target.parentOneId}`,
            handlerId: target.parentOneHandlerId,
          }
          : null,
      )
      setFormParentTwo(
        target.parentTwoId
          ? {
            id: target.parentTwoId,
            name: target.parentTwoName || `Member #${target.parentTwoId}`,
          }
          : null,
      )
      setFormArchived(target.isArchived)
    }
    setParentPickerSlot(null)
    setParentPickerQuery('')
    setParentPickerResults([])
  }

  useEffect(() => {
    const q = parentPickerQuery.trim()
    if (!parentPickerSlot || (q.length < 2 && !/^\d+$/.test(q))) return
    let cancelled = false
    const timer = setTimeout(async () => {
      setSearchingParents(true)
      try {
        const res = await fetch(
          `/api/members/search?q=${encodeURIComponent(q)}&excludeChildren=1`,
          { credentials: 'include' },
        )
        if (res.ok && !cancelled) {
          const data = await res.json()
          const selfId = modalMember && modalMember !== 'new' ? modalMember.id : null
          setParentPickerResults(
            (data.members || []).filter((m: { id: number }) => m.id !== selfId),
          )
        }
      } finally {
        if (!cancelled) setSearchingParents(false)
      }
    }, 200)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [parentPickerQuery, parentPickerSlot, modalMember])

  function openUpgradeModal(m: MemberRow) {
    setUpgradeTarget(m)
    setUpgradeSubsAmt('240')
    setUpgradeJoinedFy(currentFyCode)
    const defaultHandler = m.parentOneHandlerId ?? m.handlerId
    setUpgradeHandlerId(defaultHandler ? String(defaultHandler) : '')
    setUpgradeYouth(true)
    setUpgradeRefNo(m.refNo || '')
    setUpgradeError(null)
  }

  async function handleUpgradeSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canManage || !upgradeTarget || upgrading) return
    setUpgrading(true)
    setUpgradeError(null)
    try {
      const res = await fetch('/api/members/upgrade-child', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          memberId: upgradeTarget.id,
          subscriptionAmount: Number(upgradeSubsAmt) || 0,
          joinedFy: upgradeJoinedFy || currentFyCode,
          handlerId: upgradeHandlerId ? Number(upgradeHandlerId) : null,
          youth: upgradeYouth,
          refNo: upgradeRefNo.trim() || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setUpgradeError(data.error || 'Failed to upgrade Child Member.')
        return
      }
      if (data.handlers) setHandlerList(data.handlers)
      if (data.unassignedCounts) setUnassignedCounts(data.unassignedCounts)
      const upgradedName = upgradeTarget.fullName
      setUpgradeTarget(null)
      setModalMember(null)
      setToast(`Upgraded ${upgradedName} to regular membership (${data.member?.memberCode || 'MEM'}).`)
      await fetchPage({ page })
    } catch {
      setUpgradeError('Network error while upgrading Child Member.')
    } finally {
      setUpgrading(false)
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
          nickname: formNickname || null,
          subscriptionAmount: formIsChildMember ? 0 : Number(formSubsAmt) || 0,
          handlerId: formHandlerId ? Number(formHandlerId) : null,
          joinedFy: formIsChildMember ? null : formJoinedFy || null,
          phone: formPhone || null,
          email: formEmail || null,
          dob: formDob || null,
          address: formAddress || null,
          youth: formIsChildMember ? false : formYouth,
          spouseOfMember: formIsChildMember ? false : formSpouseOfMember,
          childOfMember: formIsChildMember ? false : formChildOfMember,
          isChildMember: formIsChildMember,
          parentOneId: formIsChildMember ? formParentOne?.id || null : null,
          parentTwoId: formIsChildMember ? formParentTwo?.id || null : null,
          isArchived: formArchived,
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
      const savedDob = saved.dob ? String(saved.dob).slice(0, 10) : null
      const savedIsChild = Boolean(saved.isChildMember)
      const savedAge = getMemberAge(savedDob)
      const nextRow: MemberRow = {
        id: Number(saved.id),
        memberCode: saved.memberCode || null,
        refNo: saved.refNo || null,
        title: saved.title || null,
        firstName: saved.firstName || saved.fullName,
        surname: saved.surname || null,
        nickname: saved.nickname || null,
        fullName: saved.fullName,
        subscriptionAmount: savedIsChild ? 0 : Number(saved.subscriptionAmount) || 0,
        handlerId: hId,
        handlerName: hId ? handlerNameById.get(hId) || null : null,
        phone: saved.phone || null,
        email: saved.email || null,
        dob: savedDob,
        address: saved.address || null,
        youth: Boolean(saved.youth),
        spouseOfMember: Boolean(saved.spouseOfMember),
        childOfMember: Boolean(saved.childOfMember),
        isChildMember: savedIsChild,
        age: savedAge,
        upgradeEligible: savedIsChild && !saved.isArchived && savedAge !== null && savedAge >= 15,
        parentOneId: formIsChildMember ? formParentOne?.id || null : null,
        parentOneName: formIsChildMember ? saved.parentOneName || formParentOne?.name || null : null,
        parentOneHandlerId: formIsChildMember ? formParentOne?.handlerId ?? null : null,
        parentTwoId: formIsChildMember ? formParentTwo?.id || null : null,
        parentTwoName: formIsChildMember ? saved.parentTwoName || formParentTwo?.name || null : null,
        isArchived: Boolean(saved.isArchived),
        joinedFy: saved.joinedFy || null,
        subsStatus: saved.subsStatus,
        subsPaidUntil: saved.subsPaidUntil || null,
        lastReminderSentAt: modalMember === 'new' ? null : modalMember.lastReminderSentAt,
        lastReminderChannel: modalMember === 'new' ? null : modalMember.lastReminderChannel,
        subscriptions: modalMember === 'new' ? [] : modalMember.subscriptions,
      }

      setMembers((prev) => {
        const exists = prev.some((m) => m.id === nextRow.id)
        const updated = exists
          ? prev.map((m) => (m.id === nextRow.id ? nextRow : m))
          : [nextRow, ...prev]
        return updated.sort((a, b) =>
          (a.surname || a.fullName).localeCompare(b.surname || b.fullName),
        )
      })

      setToast(
        modalMember === 'new'
          ? `Added member ${nextRow.fullName}.`
          : `Updated ${nextRow.fullName}.`,
      )
      setModalMember(null)
      void fetchPage({ page })
    } finally {
      setSavingMember(false)
    }
  }

  async function saveSubscriptionRecord(
    memberId: number,
    payloadBody: {
      financialYear: string
      amountPaid: number
      receiptNo: string | null
      paymentMode: 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'LEGACY' | 'WAIVED'
      notes: string | null
    },
  ) {
    if (!canManage) return
    setSavingSub(true)
    setSubError(null)
    try {
      const res = await fetch(`/api/members/${memberId}/subscriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payloadBody),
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
          return {
            ...m,
            subsStatus: data.subsStatus,
            subsPaidUntil: data.subsPaidUntil,
            subscriptions: mergedSubs,
          }
        }),
      )

      setEditingFy(null)
      setExtraEarlierFy('')
      setToast(
        newSubRow.paymentMode === 'WAIVED'
          ? `Marked ${formatFinancialYearShort(newSubRow.financialYear)} as Waived.`
          : `Saved ${formatFinancialYearShort(newSubRow.financialYear)} (₹${newSubRow.amountPaid}${newSubRow.receiptNo ? ` · #${newSubRow.receiptNo}` : ''}).`,
      )
      void fetchPage({ page })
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
          return {
            ...m,
            subsStatus: data.subsStatus,
            subsPaidUntil: data.subsPaidUntil,
            subscriptions: m.subscriptions.filter((s) => s.id !== subId),
          }
        }),
      )
      setToast('Subscription record removed.')
      void fetchPage({ page })
    } finally {
      setSavingSub(false)
    }
  }

  async function handleSendReminder(
    memberIds: number[],
    channel: 'email' | 'whatsapp' | 'wa_manual',
    isBulk = false,
  ) {
    if (!canManage || memberIds.length === 0) return
    if (isBulk) setBulkReminding(true)
    else setSendingReminder(true)
    try {
      const res = await fetch('/api/members/remind', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ memberIds, channel }),
      })
      const data = await res.json()
      if (!res.ok) {
        setToast(data.error || 'Failed to send reminder.')
        return
      }

      const ts = data.timestamp || new Date().toISOString()
      const chLabel = channel === 'wa_manual' ? 'whatsapp' : channel
      setMembers((prev) =>
        prev.map((m) =>
          memberIds.includes(m.id)
            ? { ...m, lastReminderSentAt: ts, lastReminderChannel: chLabel }
            : m,
        ),
      )

      if (channel === 'wa_manual') return
      const parts: string[] = []
      if (data.sentEmail > 0) parts.push(`${data.sentEmail} email${data.sentEmail === 1 ? '' : 's'}`)
      if (data.sentWhatsApp > 0)
        parts.push(`${data.sentWhatsApp} WhatsApp${data.sentWhatsApp === 1 ? '' : 's'}`)
      if (data.errors?.length > 0) {
        setToast(`Reminder issue: ${data.errors[0]}`)
      } else if (parts.length > 0) {
        setToast(`Sent ${parts.join(' & ')} reminder.`)
        if (!isBulk) setRemindMemberId(null)
      } else {
        setToast('No reminders sent (missing email/phone or no unpaid years).')
      }
    } finally {
      if (isBulk) setBulkReminding(false)
      else setSendingReminder(false)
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
      const params = new URLSearchParams()
      if (handlerFilter && handlerFilter !== 'all') params.set('handler', handlerFilter)
      if (statusFilter && statusFilter !== 'all') params.set('status', statusFilter)
      if (search.trim()) params.set('q', search.trim())
      const qs = params.toString()
      const res = await fetch(`/api/members/export${qs ? `?${qs}` : ''}`, {
        credentials: 'include',
      })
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

  async function handleLoadAllMembers(nextHandlerFilter = 'all') {
    setSelectedIds(new Set())
    setHandlerFilter(nextHandlerFilter)
    await fetchPage({
      page: 1,
      handler: nextHandlerFilter,
      markLoadedAll: true,
    })
  }

  function renderPagination() {
    if (totalDocs === 0) return null
    const startItem = (page - 1) * MEMBERS_PAGE_SIZE + 1
    const endItem = Math.min(page * MEMBERS_PAGE_SIZE, totalDocs)

    // Compact page numbers (1 ... prev, curr, next ... last)
    const pageNumbers: Array<number | 'ellipsis'> = []
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pageNumbers.push(i)
    } else {
      pageNumbers.push(1)
      if (page > 3) pageNumbers.push('ellipsis')
      for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) {
        pageNumbers.push(i)
      }
      if (page < totalPages - 2) pageNumbers.push('ellipsis')
      pageNumbers.push(totalPages)
    }

    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-neutral-600 tabular-nums">
          <span>
            Showing{' '}
            <span className="font-extrabold text-neutral-950">
              {startItem}–{endItem}
            </span>{' '}
            of <span className="font-extrabold text-neutral-950">{totalDocs}</span>{' '}
            {totalDocs === 1 ? 'member' : 'members'}
          </span>
          {loadingPage && <Loader2 className="h-3.5 w-3.5 animate-spin text-neutral-500" />}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1 || loadingPage}
              onClick={() => void fetchPage({ page: page - 1, scrollToTop: true })}
              className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-bold text-neutral-800 hover:bg-neutral-100 disabled:pointer-events-none disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </button>

            <div className="hidden items-center gap-1 sm:flex">
              {pageNumbers.map((item, idx) =>
                item === 'ellipsis' ? (
                  <span key={`e-${idx}`} className="px-1.5 text-xs font-bold text-neutral-400">
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    disabled={loadingPage}
                    onClick={() => void fetchPage({ page: item, scrollToTop: true })}
                    className={`inline-flex h-9 min-w-9 items-center justify-center rounded-xl border px-2 text-xs font-bold tabular-nums transition ${item === page
                      ? 'border-neutral-900 bg-neutral-900 text-white'
                      : 'border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-100'
                      }`}
                  >
                    {item}
                  </button>
                ),
              )}
            </div>

            <span className="px-2 text-xs font-bold text-neutral-700 tabular-nums sm:hidden">
              {page} / {totalPages}
            </span>

            <button
              type="button"
              disabled={page >= totalPages || loadingPage}
              onClick={() => void fetchPage({ page: page + 1, scrollToTop: true })}
              className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-bold text-neutral-800 hover:bg-neutral-100 disabled:pointer-events-none disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    )
  }

  function renderUnpaidYears(m: MemberRow, ledger: MemberLedgerSummary) {
    if (m.isArchived) {
      return <span className="text-xs font-medium text-neutral-400">—</span>
    }
    if (ledger.unpaidYears.length === 0) {
      return null
    }
    return (
      <div className="flex flex-wrap items-center justify-between gap-2">

        <div className="flex flex-wrap items-center gap-1">
          {ledger.unpaidYears.map((fyCode) => {
            const isCurrent = fyCode === currentFyCode
            return (
              <span
                key={fyCode}
                title={`${formatFinancialYearRange(fyCode)} · ₹${m.subscriptionAmount} due`}
                className={`rounded-md border px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${isCurrent
                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                  : 'border-rose-300 bg-rose-50 text-rose-700'
                  }`}
              >
                {formatFinancialYearShort(fyCode)}
              </span>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">

      {/* Summary Metrics */}
      <StatGrid
        items={[
          {
            label: 'Members',
            value: stats.total,
            sub: `${stats.youth} youth${stats.children > 0 ? ` · ${stats.children} child` : ''} · ${stats.inactive} inactive${stats.archived > 0 ? ` · ${stats.archived} archived` : ''}`,
          },
          {
            label: `Active (${formatFinancialYearShort(currentFyCode)})`,
            value: stats.active,
            sub: `${stats.activePct}% paid`,
            tone: 'emerald',
            progressPct: stats.activePct,
          },
          {
            label: 'Payment Due',
            value: stats.due,
            sub: `${stats.dueCurrent} for ${formatFinancialYearShort(currentFyCode)} · ${stats.hasGaps} past`,
            tone: stats.due > 0 ? 'amber' : 'default',
          },
          {
            label: `${formatFinancialYearShort(currentFyCode)} Subs`,
            value: `₹${stats.currentFyCollected.toLocaleString('en-IN')}`,
            sub: `₹${stats.totalArrears.toLocaleString('en-IN')} arrears`,
          },
        ]}
      />

      {/* Profile Data Completeness Strip (Phone & DOB prioritized) */}
      <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-neutral-200 bg-white lg:grid-cols-4">
        {[
          {
            label: 'Phone',
            count: stats.withPhone,
            icon: Phone,
            priority: true,
          },
          {
            label: 'Email',
            count: stats.withEmail,
            icon: Mail,
            priority: true,
          },
          {
            label: 'DOB',
            count: stats.withDob,
            icon: Calendar,
            priority: false,
          },
          {
            label: 'Address',
            count: stats.withAddress,
            icon: MapPin,
            priority: false,
          },
        ].map((item, idx) => {
          const Icon = item.icon
          const pct = stats.total > 0 ? Math.round((item.count / stats.total) * 100) : 0
          return (
            <div
              key={item.label}
              className={`px-3.5 py-2 sm:px-4 sm:py-2.5 ${idx % 2 === 1 ? 'border-l border-neutral-200' : ''
                } ${idx >= 2 ? 'border-t border-neutral-200 lg:border-l lg:border-t-0' : ''}`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-neutral-600">
                  <Icon className="h-3.5 w-3.5 text-neutral-500" />
                  {item.label}
                </span>
                {item.priority && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-amber-900">
                    Priority
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex items-baseline justify-between gap-2 tabular-nums">
                <span className="text-sm font-extrabold text-neutral-950">
                  {item.count}
                  <span className="font-semibold text-neutral-400"> / {stats.total}</span>
                </span>
                <span
                  className={`text-xs font-bold ${pct >= 80
                      ? 'text-emerald-700'
                      : item.priority && pct < 50
                        ? 'text-amber-700'
                        : 'text-neutral-600'
                    }`}
                >
                  {pct}%
                </span>
              </div>
              <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-neutral-100">
                <div
                  className={`h-full rounded-full transition-all ${item.priority ? 'bg-amber-500' : 'bg-neutral-400'
                    }`}
                  style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                />
              </div>
            </div>
          )
        })}
      </div>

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

      {/* Member Manager Scoped View Banner */}
      {!loadedAll && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3">
          <div className="text-sm text-neutral-700">
            Showing members handled by{' '}
            <span className="font-extrabold text-neutral-950">{currentUser.name}</span>{' '}
            <span className="font-semibold text-neutral-500 tabular-nums">
              ({stats.total} of {totalMembersCount})
            </span>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={loadingPage}
            onClick={() => handleLoadAllMembers('all')}
          >
            {!loadingPage && <Users className="h-4 w-4" />}
            {loadingPage ? 'Loading all…' : `Load All Members (${totalMembersCount})`}
          </Button>
        </div>
      )}

      {/* Super Admin: Pending Child Member Approvals from Bookings */}
      {isSuperAdmin && pendingChildCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-300 bg-sky-50 px-4 py-3">
          <div className="flex items-start gap-2.5 text-sm text-sky-950">
            <Baby className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" />
            <div>
              <div className="font-extrabold">
                {pendingChildCount}{' '}
                {pendingChildCount === 1
                  ? 'Child Attendee from Bookings Pending Approval'
                  : 'Child Attendees from Bookings Pending Approval'}
              </div>
              <div className="text-xs text-sky-800">
                Review plain-text child bookings matched to their primary booking holder and approve
                them as Child Members.
              </div>
            </div>
          </div>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setChildApprovalModalOpen(true)}
          >
            <Baby className="h-4 w-4" />
            Review &amp; Approve ({pendingChildCount})
          </Button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-12">

          <SelectInput
            className='sm:col-span-3'
            aria-label="Filter by C/Member handler"
            value={handlerFilter}
            disabled={loadingPage}
            onChange={(e) => {
              const val = e.target.value
              setSelectedIds(new Set())
              setHandlerFilter(val)
              void fetchPage({
                page: 1,
                handler: val,
                markLoadedAll: val !== String(currentUser.id),
              })
            }}
          >
            <option value="all">
              {loadedAll ? 'All Members' : `Load All Members (${totalMembersCount})`}
            </option>
            <option value="unassigned">Unassigned</option>
            {handlerList.map((h) => (
              <option key={h.id} value={String(h.id)}>
                Assigned to {h.name}
                {!h.isActiveHandler ? ` (Former · ${h.assignedCount})` : ''}
              </option>
            ))}
          </SelectInput>
          <div className="relative sm:col-span-3">
            <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-neutral-500" />
            <TextInput
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, nickname, REF NO, code, phone, or Rt No…"
              className="pl-11"
            />
          </div>

          {canManage && (
            <div className="sm:col-span-6 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:justify-end">
              <Button
                type="button"
                variant="success"
                className="col-span-2 sm:flex-1"
                onClick={() => openMemberModal('new')}
              >
                <Plus className="h-4 w-4" />
                Add Member
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  openReassignModal(selectedIds.size > 0 ? 'selected' : 'from_handler')
                }
                className="sm:flex-1"
              >
                <ArrowRightLeft className="h-4 w-4" />
                Reassign
              </Button>
              <Button
                type="button"
                variant="primary"
                loading={exporting}
                onClick={handleExportExcel}
                className="sm:flex-1"
              >
                {!exporting && <Download className="h-4 w-4" />}
                {exporting ? 'Exporting…' : 'Export'}
              </Button>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">


          {canManage &&
            statusFilter === 'due' &&
            matchingEmailDueIds.length > 0 && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={bulkReminding}
                onClick={() => handleSendReminder(matchingEmailDueIds, 'email', true)}
              >
                {!bulkReminding && <Mail className="h-4 w-4" />}
                Email Reminders ({matchingEmailDueIds.length})
              </Button>
            )}
        </div>
      </div>

      <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible sm:pb-0">
        {(
          [
            { key: 'all', label: `All (${stats.total})` },
            { key: 'active', label: `Active (${stats.active})` },
            { key: 'due', label: `Due (${stats.due})` },
            { key: 'inactive', label: `Inactive (${stats.inactive})` },
            { key: 'archived', label: `Archived (${stats.archived})` },
            { key: 'youth', label: `Youth (${stats.youth})` },
            {
              key: 'child',
              label:
                stats.upgradeEligible > 0
                  ? `Child (${stats.children}) · ${stats.upgradeEligible} 15+`
                  : `Child (${stats.children})`,
            },
          ] as const
        ).map((pill) => (
          <button
            key={pill.key}
            type="button"
            disabled={loadingPage}
            onClick={() => {
              setSelectedIds(new Set())
              setStatusFilter(pill.key)
              void fetchPage({ page: 1, status: pill.key })
            }}
            className={`min-h-8 shrink-0 whitespace-nowrap rounded-full border px-3 text-xs font-bold transition sm:min-h-9 sm:px-3.5 sm:text-sm ${statusFilter === pill.key
              ? 'border-emerald-500 bg-emerald-600 text-white'
              : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-100'
              }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {/* Former Handler Notice Banner */}
      {canManage &&
        activeFilterHandler &&
        !activeFilterHandler.isActiveHandler &&
        activeFilterHandler.assignedCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
              <span>
                <span className="font-extrabold">{activeFilterHandler.name}</span> is no longer a
                Member Manager, but still has{' '}
                <span className="font-extrabold tabular-nums">
                  {activeFilterHandler.assignedCount}
                </span>{' '}
                assigned {activeFilterHandler.assignedCount === 1 ? 'member' : 'members'}.
              </span>
            </div>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => openReassignModal('from_handler', String(activeFilterHandler.id))}
            >
              <ArrowRightLeft className="h-4 w-4" />
              Transfer All ({activeFilterHandler.assignedCount})…
            </Button>
          </div>
        )}

      {/* Bulk Selection Action Bar */}
      {canManage && selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-900 bg-neutral-900 px-4 py-2.5 text-sm text-white">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-extrabold tabular-nums">
              {selectedIds.size} {selectedIds.size === 1 ? 'member' : 'members'} selected
            </span>
            {allPageSelected &&
              matchingMemberIds.length > filteredMembers.length &&
              selectedIds.size < matchingMemberIds.length && (
                <button
                  type="button"
                  onClick={selectAllMatching}
                  className="text-xs font-bold text-amber-300 underline underline-offset-2 hover:text-amber-200"
                >
                  Select all {matchingMemberIds.length} matching members
                </button>
              )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openReassignModal('selected')}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-extrabold text-neutral-950 hover:bg-neutral-100"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              Reassign Handler…
            </button>
            <button
              type="button"
              onClick={clearSelection}
              className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-neutral-700 px-2.5 text-xs font-bold text-neutral-200 hover:bg-neutral-800"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Mobile Member Cards */}
      <div
        className={`space-y-3 transition-opacity md:hidden ${loadingPage ? 'pointer-events-none opacity-60' : ''}`}
      >
        {filteredMembers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No matching members"
            description="Try clearing your search or switching filters above."
          />
        ) : (
          filteredMembers.map((m) => {
            const ledger = ledgerByMemberId.get(m.id)!
            const hasUnpaid = ledger.unpaidYears.length > 0
            const isSelected = selectedIds.has(m.id)
            return (
              <div
                key={m.id}
                className={`overflow-hidden rounded-2xl border bg-white ${isSelected ? 'border-neutral-900 ring-1 ring-neutral-900' : 'border-neutral-200'
                  }`}
              >
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2.5">
                      {canManage && (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectMember(m.id)}
                          aria-label={`Select ${m.fullName}`}
                          className="mt-0.5 h-5 w-5 shrink-0 rounded accent-neutral-900"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-base font-extrabold text-neutral-950">
                          <span>
                            {m.title ? `${m.title} ` : ''}
                            {m.fullName}
                            {m.nickname && (
                              <span className="ml-1.5 font-semibold text-neutral-500">
                                ({m.nickname})
                              </span>
                            )}
                          </span>
                          {m.isChildMember && (
                            <StatusBadge tone="sky">
                              CHILD{m.age !== null ? ` · ${m.age}y` : ''}
                            </StatusBadge>
                          )}
                          {m.upgradeEligible && (
                            <StatusBadge tone="amber">15+ · Upgrade</StatusBadge>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs font-semibold text-neutral-600 tabular-nums">
                          {m.refNo && <span>REF #{m.refNo}</span>}
                          {m.memberCode && <span>{m.refNo ? '· ' : ''}{m.memberCode}</span>}
                          {m.isChildMember ? (
                            <span>
                              · Child of{' '}
                              {[m.parentOneName, m.parentTwoName].filter(Boolean).join(' & ') ||
                                'Parent'}
                            </span>
                          ) : (
                            m.subscriptionAmount > 0 && <span>· ₹{m.subscriptionAmount}/yr</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-0.5">
                      <StatusBadge tone={m.isArchived ? 'neutral' : statusTone(m.subsStatus)}>
                        {m.isArchived
                          ? 'ARCHIVED'
                          : m.isChildMember && m.subsStatus === 'arrears'
                            ? 'PARENT DUE'
                            : m.subsStatus.toUpperCase()}
                      </StatusBadge>
                      {m.isChildMember && !m.isArchived && (
                        <span className="text-[10px] font-semibold text-neutral-500">via parent</span>
                      )}
                    </div>
                  </div>

                  {/* Unpaid Years (if any) */}
                  {renderUnpaidYears(m, ledger)}
                  {/* <span className="text-xs font-bold text-neutral-700 tabular-nums">
                      ₹{m.subscriptionAmount}/yr
                    </span> */}

                  {hasUnpaid && (
                    <div className="mt-2 flex items-center justify-between text-xs font-bold text-amber-800 tabular-nums">
                      <span>
                        Pending: {ledger.unpaidYears.length}{' '}
                        {ledger.unpaidYears.length === 1 ? 'yr' : 'yrs'} (₹
                        {ledger.totalArrearsAmount.toLocaleString('en-IN')})
                      </span>
                      {m.lastReminderSentAt && (
                        <span className="font-medium text-neutral-500">
                          Reminded{' '}
                          {new Date(m.lastReminderSentAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                          })}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div
                  className={`grid gap-2 border-t border-neutral-200 bg-neutral-50 p-2.5 ${m.isChildMember
                      ? canManage && m.upgradeEligible
                        ? 'grid-cols-2'
                        : 'grid-cols-1'
                      : canManage && hasUnpaid
                        ? 'grid-cols-3'
                        : 'grid-cols-2'
                    }`}
                >
                  <button
                    type="button"
                    onClick={() => openMemberModal(m)}
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-2.5 text-sm font-bold text-neutral-900 hover:bg-neutral-100"
                  >
                    <Edit3 className="h-4 w-4" />
                    {canManage ? 'Edit' : 'Details'}
                  </button>
                  {m.isChildMember ? (
                    canManage &&
                    m.upgradeEligible && (
                      <button
                        type="button"
                        onClick={() => openUpgradeModal(m)}
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-amber-400 bg-amber-50 px-2.5 text-sm font-bold text-amber-950 hover:bg-amber-100"
                      >
                        <ArrowUpRight className="h-4 w-4" />
                        Upgrade
                      </button>
                    )
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => openSubsModal(m)}
                        className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2.5 text-sm font-bold ${canManage
                          ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                          : 'bg-neutral-900 text-white hover:bg-neutral-800'
                          }`}
                      >
                        <Receipt className="h-4 w-4" />
                        Subs
                      </button>
                      {canManage && hasUnpaid && (
                        <button
                          type="button"
                          onClick={() => {
                            setRemindMemberId(m.id)
                            setCopiedReminder(false)
                          }}
                          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-2.5 text-sm font-bold text-amber-950 hover:bg-amber-100"
                        >
                          <Bell className="h-4 w-4" />
                          Remind
                        </button>
                      )}
                    </>
                  )}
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
              {canManage && (
                <th className="flex items-center w-10 px-4 py-3.5  pr-0">
                  <input
                    ref={headerCheckboxRef}
                    type="checkbox"
                    checked={allPageSelected}
                    onChange={toggleSelectPage}
                    disabled={filteredMembers.length === 0}
                    aria-label="Select all members on this page"
                    className="h-4 w-4 rounded accent-neutral-900"
                  />
                </th>
              )}
              <th className="px-4 py-3.5 whitespace-nowrap">M-ID / REF</th>
              <th className="px-4 py-3.5">Member</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5">C/Member</th>
              <th className="px-4 py-3.5">Payment Due</th>
              <th className="px-4 py-3.5">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {filteredMembers.map((m) => {
              const ledger = ledgerByMemberId.get(m.id)!
              const hasUnpaid = ledger.unpaidYears.length > 0
              const isSelected = selectedIds.has(m.id)
              return (
                <tr
                  key={m.id}
                  className={`align-middle hover:bg-neutral-50/70 ${isSelected ? 'bg-neutral-50' : ''}`}
                >
                  {canManage && (
                    <td className="px-4 py-3  pr-0">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectMember(m.id)}
                        aria-label={`Select ${m.fullName}`}
                        className="h-4 w-4 rounded accent-neutral-900"
                      />
                    </td>
                  )}
                  <td className="px-4 py-3 tabular-nums">
                    <div className="font-bold text-neutral-950">
                      {m.memberCode || ''}
                    </div>
                    <div className="text-xs font-medium text-neutral-500">
                      {m.refNo ? `#${m.refNo}` : '—'}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5 font-bold text-neutral-950">
                      <span>
                        {m.title ? `${m.title} ` : ''}
                        {m.fullName}
                        {m.nickname && (
                          <span className="ml-1.5 text-xs font-semibold text-neutral-500">
                            ({m.nickname})
                          </span>
                        )}
                      </span>
                      {m.isChildMember && (
                        <StatusBadge tone="sky">
                          CHILD{m.age !== null ? ` · ${m.age}y` : ''}
                        </StatusBadge>
                      )}
                      {m.upgradeEligible && (
                        <StatusBadge tone="amber">15+ · Upgrade</StatusBadge>
                      )}
                    </div>
                    <div className="text-xs text-neutral-600 tabular-nums">
                      {m.isChildMember
                        ? `Child of ${[m.parentOneName, m.parentTwoName].filter(Boolean).join(' & ') || 'Parent'}`
                        : `₹${m.subscriptionAmount}/yr`}
                      {m.phone ? ` · ${m.phone}` : ''}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col items-start gap-0.5">
                      <StatusBadge tone={m.isArchived ? 'neutral' : statusTone(m.subsStatus)}>
                        {m.isArchived
                          ? 'ARCHIVED'
                          : m.isChildMember && m.subsStatus === 'arrears'
                            ? 'PARENT DUE'
                            : m.subsStatus.toUpperCase()}
                      </StatusBadge>
                      {m.isChildMember ? (
                        !m.isArchived && (
                          <span className="text-[10px] font-semibold text-neutral-500">
                            via parent
                          </span>
                        )
                      ) : (
                        !m.isArchived &&
                        (m.subsStatus === 'inactive' || ledger.isAutoInactive) && (
                          <span className="text-[10px] font-semibold text-neutral-500">
                            3+ yrs unpaid
                          </span>
                        )
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-neutral-700">
                    {m.handlerName || <span className="text-neutral-400">Unassigned</span>}
                  </td>
                  <td className="px-4 py-3">
                    {m.isChildMember ? (
                      <span className="text-xs font-medium text-neutral-400">
                        No subs (Child)
                      </span>
                    ) : (
                      <>
                        {renderUnpaidYears(m, ledger)}
                        {hasUnpaid && (
                          <div className="mt-1 text-xs font-semibold text-amber-800 tabular-nums">
                            ₹{ledger.totalArrearsAmount.toLocaleString('en-IN')} due (
                            {ledger.unpaidYears.length}{' '}
                            {ledger.unpaidYears.length === 1 ? 'yr' : 'yrs'})
                          </div>
                        )}
                      </>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {!m.isChildMember && canManage && hasUnpaid && (
                        <button
                          type="button"
                          onClick={() => {
                            setRemindMemberId(m.id)
                            setCopiedReminder(false)
                          }}
                          title="Send Subscription Reminder"
                          className="w-full inline-flex min-h-10 items-center justify-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 text-xs font-bold text-amber-950 hover:bg-amber-100"
                        >
                          <Bell className="h-3.5 w-3.5" />
                          Remind
                        </button>
                      )}
                      {m.isChildMember ? (
                        canManage &&
                        m.upgradeEligible && (
                          <button
                            type="button"
                            onClick={() => openUpgradeModal(m)}
                            className="w-full inline-flex min-h-10 items-center justify-center gap-1 rounded-xl border border-amber-400 bg-amber-50 px-2.5 text-xs font-bold text-amber-950 hover:bg-amber-100"
                          >
                            <ArrowUpRight className="h-3.5 w-3.5" />
                            Upgrade
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={() => openSubsModal(m)}
                          className={`flex-1 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold ${canManage
                            ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                            : 'bg-neutral-900 text-white hover:bg-neutral-800'
                            }`}
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          Subs
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openMemberModal(m)}
                        className="flex-1 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-2.5 text-xs font-bold text-neutral-900 hover:bg-neutral-100"
                      >
                        <Edit3Icon className="h-3.5 w-3.5" />
                        {canManage ? 'Edit' : 'Details'}
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {filteredMembers.length === 0 && (
              <tr>
                <td colSpan={canManage ? 7 : 6} className="px-4 py-10 text-center text-sm text-neutral-600">
                  No matching members found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>

      {/* Pagination Controls */}
      {renderPagination()}

      {/* ZERO-TYPING APRIL–MARCH SUBSCRIPTION LEDGER MODAL */}
      {subsModalMember && subsModalLedger && (
        <ModalShell
          title="Subscription Ledger"
          subtitle={`${subsModalMember.title ? `${subsModalMember.title} ` : ''}${subsModalMember.fullName}${subsModalMember.refNo ? ` · REF #${subsModalMember.refNo}` : ''}`}
          badge={
            <StatusBadge
              tone={subsModalMember.isArchived ? 'neutral' : statusTone(subsModalMember.subsStatus)}
            >
              {subsModalMember.isArchived ? 'ARCHIVED' : subsModalMember.subsStatus.toUpperCase()}
            </StatusBadge>
          }
          onClose={() => {
            setSubsModalMemberId(null)
            setEditingFy(null)
          }}
          disableClose={savingSub}
          maxWidthClass="max-w-xl"
        >
          <div className="space-y-4">
            {/* Ledger Summary Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-3.5 text-sm">
              <div className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                <div>
                  <span className="text-xs font-bold uppercase text-neutral-500">Rate</span>
                  <div className="font-extrabold text-neutral-950">
                    ₹{subsModalMember.subscriptionAmount.toLocaleString('en-IN')}/yr
                  </div>
                </div>
                <div>
                  <span className="text-xs font-bold uppercase text-neutral-500">Paid</span>
                  <div className="font-extrabold text-emerald-700">
                    {subsModalLedger.paidCount}{' '}
                    {subsModalLedger.paidCount === 1 ? 'yr' : 'yrs'}
                  </div>
                </div>
                <div>
                  <span className="text-xs font-bold uppercase text-neutral-500">Total Due</span>
                  <div
                    className={`font-extrabold ${subsModalLedger.totalArrearsAmount > 0
                      ? 'text-rose-700'
                      : 'text-emerald-700'
                      }`}
                  >
                    ₹{subsModalLedger.totalArrearsAmount.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              {canManage && subsModalLedger.unpaidYears.length > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    const id = subsModalMember.id
                    setSubsModalMemberId(null)
                    setRemindMemberId(id)
                    setCopiedReminder(false)
                  }}
                >
                  <Bell className="h-4 w-4 text-amber-700" />
                  Send Reminder
                </Button>
              )}
            </div>

            {subError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-sm font-semibold text-rose-900">
                {subError}
              </div>
            )}

            {/* Interactive Year-by-Year Timeline */}
            <div className="divide-y divide-neutral-200 overflow-hidden rounded-2xl border border-neutral-200 bg-white">
              {subsModalLedger.timeline.map((entry) => {
                const isEditing = editingFy === entry.fyCode
                const isPaid = entry.state === 'paid'
                const isWaived = entry.state === 'waived'
                const isGap = entry.state === 'gap'
                const isDue = entry.state === 'due_current'
                const isAdvance = entry.state === 'advance_unpaid'

                return (
                  <div
                    key={entry.fyCode}
                    className={`px-3.5 py-3 ${isGap
                      ? 'bg-rose-50/40'
                      : isDue
                        ? 'bg-amber-50/40'
                        : isAdvance
                          ? 'bg-neutral-50/60'
                          : 'bg-white'
                      }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-extrabold text-neutral-950">
                            {entry.rangeLabel}
                          </span>
                          {isPaid && (
                            <StatusBadge tone="emerald">
                              ₹{entry.record?.amountPaid.toLocaleString('en-IN')}
                              {entry.record?.receiptNo ? ` · #${entry.record.receiptNo}` : ''}
                            </StatusBadge>
                          )}
                          {isWaived && <StatusBadge tone="sky">Waived</StatusBadge>}
                          {isDue && (
                            <StatusBadge tone="amber">
                              Due · ₹{entry.expectedAmount.toLocaleString('en-IN')}
                            </StatusBadge>
                          )}
                          {isGap && (
                            <StatusBadge tone="rose">
                              Gap · ₹{entry.expectedAmount.toLocaleString('en-IN')}
                            </StatusBadge>
                          )}
                          {isAdvance && <StatusBadge tone="neutral">Advance</StatusBadge>}
                        </div>
                        {entry.record?.notes && (
                          <div className="mt-0.5 text-xs text-neutral-600">
                            {entry.record.notes}
                          </div>
                        )}
                      </div>

                      {canManage && !isEditing && (
                        <div className="flex items-center gap-1.5">
                          {isPaid || isWaived ? (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  startEditingFy(subsModalMember, entry.fyCode, entry.record)
                                }
                                className="inline-flex min-h-9 items-center rounded-lg border border-neutral-300 bg-white px-2.5 text-xs font-bold text-neutral-800 hover:bg-neutral-100"
                              >
                                Edit
                              </button>
                              {entry.record && (
                                <button
                                  type="button"
                                  disabled={savingSub}
                                  onClick={() =>
                                    handleDeleteSubscription(subsModalMember.id, entry.record!.id)
                                  }
                                  aria-label={`Delete ${entry.fyCode}`}
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 hover:bg-rose-50 hover:text-rose-700"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => startEditingFy(subsModalMember, entry.fyCode, null)}
                                className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-emerald-700 px-3 text-xs font-bold text-white hover:bg-emerald-800"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {isAdvance ? 'Pay Advance' : 'Mark Paid'}
                              </button>
                              {isGap && (
                                <button
                                  type="button"
                                  disabled={savingSub}
                                  onClick={() =>
                                    saveSubscriptionRecord(subsModalMember.id, {
                                      financialYear: entry.fyCode,
                                      amountPaid: 0,
                                      receiptNo: null,
                                      paymentMode: 'WAIVED',
                                      notes: 'Exempted / Waived',
                                    })
                                  }
                                  className="inline-flex min-h-9 items-center rounded-lg border border-neutral-300 bg-white px-2.5 text-xs font-bold text-neutral-700 hover:bg-neutral-100"
                                >
                                  Waive
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Inline Row Editor (no FY typing!) */}
                    {canManage && isEditing && (
                      <div className="mt-3 space-y-2.5 rounded-xl border border-neutral-300 bg-white p-3">
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                          <div>
                            <FieldLabel htmlFor="inline-rt" className="text-xs">
                              Receipt No
                            </FieldLabel>
                            <TextInput
                              id="inline-rt"
                              autoFocus
                              value={subReceiptNo}
                              onChange={(e) => setSubReceiptNo(e.target.value)}
                              placeholder="e.g. 7888"
                              disabled={subMode === 'WAIVED'}
                            />
                          </div>
                          <div>
                            <FieldLabel htmlFor="inline-amt" className="text-xs">
                              Amount (₹)
                            </FieldLabel>
                            <TextInput
                              id="inline-amt"
                              type="number"
                              min={0}
                              value={subMode === 'WAIVED' ? '0' : subAmount}
                              onChange={(e) => setSubAmount(e.target.value)}
                              disabled={subMode === 'WAIVED'}
                            />
                          </div>
                          <div className="col-span-2 sm:col-span-1">
                            <FieldLabel htmlFor="inline-mode" className="text-xs">
                              Mode
                            </FieldLabel>
                            <SelectInput
                              id="inline-mode"
                              value={subMode}
                              onChange={(e) =>
                                setSubMode(
                                  e.target.value as
                                  | 'CASH'
                                  | 'UPI'
                                  | 'BANK_TRANSFER'
                                  | 'LEGACY'
                                  | 'WAIVED',
                                )
                              }
                            >
                              <option value="CASH">Cash</option>
                              <option value="UPI">UPI</option>
                              <option value="BANK_TRANSFER">Bank Transfer</option>
                              <option value="LEGACY">Legacy Sheet</option>
                              <option value="WAIVED">Waived / Exempt</option>
                            </SelectInput>
                          </div>
                        </div>
                        <TextInput
                          aria-label="Notes"
                          value={subNotes}
                          onChange={(e) => setSubNotes(e.target.value)}
                          placeholder="Notes (optional, e.g. 6 months pro-rata)"
                        />
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={savingSub}
                            onClick={() => setEditingFy(null)}
                            className="flex-1"
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            variant="success"
                            size="sm"
                            loading={savingSub}
                            onClick={() =>
                              saveSubscriptionRecord(subsModalMember.id, {
                                financialYear: entry.fyCode,
                                amountPaid: subMode === 'WAIVED' ? 0 : Number(subAmount) || 0,
                                receiptNo: subMode === 'WAIVED' ? null : subReceiptNo || null,
                                paymentMode: subMode,
                                notes: subNotes || null,
                              })
                            }
                            className="flex-[1.5]"
                          >
                            Save {entry.shortLabel}
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Add an earlier year without typing FY codes */}
            {canManage && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-3">
                <SelectInput
                  aria-label="Select earlier financial year"
                  value={extraEarlierFy}
                  onChange={(e) => setExtraEarlierFy(e.target.value)}
                  className="flex-1"
                >
                  <option value="">+ Record an earlier year…</option>
                  {selectableFys
                    .filter((fy) => !subsModalLedger.timeline.some((t) => t.fyCode === fy.code))
                    .map((fy) => (
                      <option key={fy.code} value={fy.code}>
                        {formatFinancialYearRange(fy.code)}
                      </option>
                    ))}
                </SelectInput>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={!extraEarlierFy || savingSub}
                  onClick={() => {
                    if (!extraEarlierFy) return
                    void saveSubscriptionRecord(subsModalMember.id, {
                      financialYear: extraEarlierFy,
                      amountPaid: subsModalMember.subscriptionAmount || 240,
                      receiptNo: null,
                      paymentMode: 'LEGACY',
                      notes: null,
                    })
                  }}
                >
                  Add Year
                </Button>
              </div>
            )}
          </div>
        </ModalShell>
      )}

      {/* SEND SUBSCRIPTION REMINDER MODAL */}
      {remindMember && remindLedger && (
        <ModalShell
          title="Subscription Reminder"
          subtitle={`${remindMember.title ? `${remindMember.title} ` : ''}${remindMember.fullName}${remindMember.refNo ? ` · REF #${remindMember.refNo}` : ''}`}
          onClose={() => setRemindMemberId(null)}
          disableClose={sendingReminder}
          maxWidthClass="max-w-lg"
        >
          {(() => {
            const displayName = `${remindMember.title ? `${remindMember.title} ` : ''}${remindMember.fullName}`
            const assignedHandler = remindMember.handlerId
              ? handlers.find((h) => h.id === remindMember.handlerId) || null
              : null
            const reminderContact = assignedHandler
              ? {
                name: assignedHandler.name,
                phone: assignedHandler.phone,
                email: assignedHandler.email,
              }
              : currentUser
            const reminderText = buildSubscriptionReminderText({
              memberName: displayName,
              refNo: remindMember.refNo,
              handlerName: remindMember.handlerName,
              senderContact: reminderContact,
              unpaidYears: remindLedger.unpaidYears,
              subscriptionAmount: remindMember.subscriptionAmount,
              totalArrearsAmount: remindLedger.totalArrearsAmount,
            })
            const waHref = remindMember.phone
              ? `https://wa.me/${normalizeWaDigits(remindMember.phone)}?text=${encodeURIComponent(reminderText)}`
              : null

            return (
              <div className="space-y-4">
                {/* Arrears Breakdown */}
                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950">
                  <div className="flex items-center justify-between font-extrabold">
                    <span>
                      {remindLedger.unpaidYears.length} Pending{' '}
                      {remindLedger.unpaidYears.length === 1 ? 'Year' : 'Years'}
                    </span>
                    <span className="text-base tabular-nums">
                      ₹{remindLedger.totalArrearsAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {remindLedger.unpaidYears.map((fy) => (
                      <span
                        key={fy}
                        className="rounded-lg bg-white/80 px-2 py-0.5 text-xs font-bold text-amber-900"
                      >
                        {formatFinancialYearRange(fy)}
                      </span>
                    ))}
                  </div>
                  {remindMember.lastReminderSentAt && (
                    <div className="mt-2 text-xs font-semibold text-amber-800">
                      Last reminded:{' '}
                      {new Date(remindMember.lastReminderSentAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                      {remindMember.lastReminderChannel
                        ? ` via ${remindMember.lastReminderChannel}`
                        : ''}
                    </div>
                  )}
                </div>

                {/* Direct Contact Info */}
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3.5 text-sm">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
                      Member Contact
                    </span>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => {
                          const target = remindMember
                          setRemindMemberId(null)
                          openMemberModal(target)
                        }}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-bold text-neutral-700 hover:bg-neutral-200/70"
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit
                      </button>
                    )}
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2 text-neutral-700">
                        <Phone className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
                        {remindMember.phone ? (
                          <a
                            href={`tel:${remindMember.phone.replace(/[^\d+]/g, '')}`}
                            className="truncate font-bold text-neutral-900 hover:underline"
                          >
                            {remindMember.phone}
                          </a>
                        ) : (
                          <span className="italic text-neutral-400">No phone on file</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2 text-neutral-700">
                        <Mail className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
                        {remindMember.email ? (
                          <a
                            href={`mailto:${remindMember.email}`}
                            className="truncate font-bold text-neutral-900 hover:underline"
                          >
                            {remindMember.email}
                          </a>
                        ) : (
                          <span className="italic text-neutral-400">No email on file</span>
                        )}
                      </div>
                    </div>

                    {remindMember.address && (
                      <div className="flex items-start gap-2 text-neutral-700">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-500" />
                        <span className="leading-snug text-neutral-700">
                          {remindMember.address}
                        </span>
                      </div>
                    )}

                    {remindMember.handlerName && (
                      <div className="flex items-center gap-2 border-t border-neutral-200/80 pt-2 text-neutral-600">
                        <Users className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
                        <span>
                          C/Member:{' '}
                          <span className="font-bold text-neutral-900">
                            {remindMember.handlerName}
                          </span>
                        </span>
                      </div>
                    )}


                    {remindMember.phone && (
                      <a
                        href={`tel:${remindMember.phone.replace(/[^\d+]/g, '')}`}
                        className="inline-flex shrink-0 w-full items-center justify-center gap-1 rounded-lg p-3 text-xs font-bold text-neutral-100 bg-neutral-900 hover:bg-neutral-800"
                      >
                        <Phone className="h-3 w-3" />
                        Call
                      </a>
                    )}
                  </div>
                </div>

                {/* Message Preview */}
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <FieldLabel className="mb-0">Message Preview</FieldLabel>
                  </div>
                  <pre className="whitespace-pre-wrap rounded-t-xl border border-neutral-200 bg-neutral-50 p-3 font-sans text-xs leading-relaxed text-neutral-800">
                    {reminderText}
                  </pre>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(reminderText)
                      setCopiedReminder(true)
                      setTimeout(() => setCopiedReminder(false), 2000)
                    }}
                    className={`inline-flex w-full items-center justify-center gap-1 rounded-b-xl border border-neutral-200 border-t-0 p-4 text-xs font-bold text-neutral-700
                      ${copiedReminder ? 'bg-green-200' : 'bg-neutral-100 hover:bg-neutral-50'}`}
                  >
                    {copiedReminder ? (
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedReminder ? 'Copied' : 'Copy'}
                  </button>
                </div>

                {/* Contact Missing Hint */}
                {!remindMember.email && !remindMember.phone && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                    <span>
                      No phone or email on file for this member. Edit their profile to add contact
                      details, or copy the message above.
                    </span>
                  </div>
                )}

                {/* Email Action */}
                <div className="space-y-2">
                  <Button
                    type="button"
                    variant="primary"
                    fullWidth
                    loading={sendingReminder}
                    disabled={!remindMember.email}
                    onClick={() => handleSendReminder([remindMember.id], 'email')}
                  >
                    {!sendingReminder && <Mail className="h-4 w-4" />}
                    {remindMember.email
                      ? `Send Email`
                      : 'No Email on File'}
                  </Button>

                  {/* WhatsApp Actions (Gated by Super Admin Portal Settings) */}
                  {whatsappRemindersEnabled ? (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <a
                        href={waHref || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-disabled={!waHref}
                        onClick={(e) => {
                          if (!waHref) {
                            e.preventDefault()
                            return
                          }
                          void handleSendReminder([remindMember.id], 'wa_manual')
                        }}
                        className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-bold transition ${waHref
                          ? 'border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800'
                          : 'pointer-events-none border-neutral-200 bg-neutral-100 text-neutral-400'
                          }`}
                      >
                        <MessageCircle className="h-4 w-4" />
                        {waHref ? 'Open WhatsApp' : 'No Phone on File'}
                      </a>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={!remindMember.phone || sendingReminder}
                        onClick={() => handleSendReminder([remindMember.id], 'whatsapp')}
                      >
                        <MessageCircle className="h-4 w-4" />
                        Send via WA API
                      </Button>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-xs font-semibold text-neutral-600">
                      WhatsApp reminders are disabled. A Super Admin can enable them in{' '}
                      <span className="font-bold text-neutral-900">/admin → Portal Settings</span>.
                    </div>
                  )}
                </div>
              </div>
            )
          })()}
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

            {modalMember === 'new' && (
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-neutral-100 p-1">
                <button
                  type="button"
                  disabled={savingMember}
                  onClick={() => {
                    setFormIsChildMember(false)
                    setMemberError(null)
                  }}
                  className={`min-h-9 rounded-lg px-3 text-xs font-bold transition ${!formIsChildMember
                      ? 'bg-white text-neutral-950 shadow-sm'
                      : 'text-neutral-600 hover:text-neutral-950'
                    }`}
                >
                  Regular Member
                </button>
                <button
                  type="button"
                  disabled={savingMember}
                  onClick={() => {
                    setFormIsChildMember(true)
                    setFormSubsAmt('0')
                    setFormYouth(false)
                    setFormSpouseOfMember(false)
                    setFormChildOfMember(false)
                    setMemberError(null)
                  }}
                  className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold transition ${formIsChildMember
                      ? 'bg-white text-sky-900 shadow-sm'
                      : 'text-neutral-600 hover:text-neutral-950'
                    }`}
                >
                  <Baby className="h-3.5 w-3.5" />
                  Child Member (₹0)
                </button>
              </div>
            )}

            {modalMember !== 'new' && modalMember.upgradeEligible && canManage && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-950">
                <span>
                  Age {modalMember.age} yrs — eligible to upgrade to Youth Member.
                </span>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => openUpgradeModal(modalMember)}
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                  Upgrade to Member
                </Button>
              </div>
            )}

            {formIsChildMember && (
              <div className="grid gap-3 rounded-2xl border border-sky-200 bg-sky-50/50 p-3.5 sm:grid-cols-2">
                {([1, 2] as const).map((slot) => {
                  const selectedParent = slot === 1 ? formParentOne : formParentTwo
                  const isSearching = parentPickerSlot === slot
                  return (
                    <div key={slot} className="relative">
                      <FieldLabel>
                        {slot === 1 ? 'Parent Member 1 *' : 'Parent Member 2 (Optional)'}
                      </FieldLabel>
                      {selectedParent ? (
                        <div className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-sky-300 bg-white px-3 py-1.5">
                          <span className="truncate text-sm font-bold text-neutral-950">
                            {selectedParent.name}
                          </span>
                          {canManage && !formArchived && (
                            <button
                              type="button"
                              onClick={() =>
                                slot === 1 ? setFormParentOne(null) : setFormParentTwo(null)
                              }
                              aria-label={`Clear Parent ${slot}`}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-rose-700"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="relative">
                          <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-neutral-500" />
                          <TextInput
                            type="text"
                            disabled={!canManage || formArchived}
                            value={isSearching ? parentPickerQuery : ''}
                            onFocus={() => {
                              setParentPickerSlot(slot)
                              setParentPickerQuery('')
                              setParentPickerResults([])
                            }}
                            onBlur={() =>
                              setTimeout(
                                () => setParentPickerSlot((c) => (c === slot ? null : c)),
                                180,
                              )
                            }
                            onChange={(e) => {
                              setParentPickerSlot(slot)
                              setParentPickerQuery(e.target.value)
                            }}
                            placeholder={`Search Parent ${slot}…`}
                            className="pl-9 pr-8"
                          />
                          {isSearching && searchingParents && (
                            <Loader2 className="absolute right-3 top-3.5 h-4 w-4 animate-spin text-neutral-500" />
                          )}
                        </div>
                      )}

                      {isSearching &&
                        !selectedParent &&
                        parentPickerResults.length > 0 && (
                          <div className="absolute z-30 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-neutral-300 bg-white shadow-xl">
                            {parentPickerResults
                              .filter((p) =>
                                slot === 1
                                  ? p.id !== formParentTwo?.id
                                  : p.id !== formParentOne?.id,
                              )
                              .map((p) => (
                                <button
                                  key={p.id}
                                  type="button"
                                  onMouseDown={(e) => {
                                    e.preventDefault()
                                    if (slot === 1) {
                                      setFormParentOne({
                                        id: p.id,
                                        name: p.fullName,
                                        surname: p.surname,
                                        handlerId: p.handlerId,
                                        subsStatus: p.subsStatus,
                                      })
                                      if (!formSurname.trim() && p.surname) {
                                        setFormSurname(p.surname)
                                      }
                                      if (!formHandlerId && p.handlerId) {
                                        setFormHandlerId(String(p.handlerId))
                                      }
                                    } else {
                                      setFormParentTwo({
                                        id: p.id,
                                        name: p.fullName,
                                        subsStatus: p.subsStatus,
                                      })
                                    }
                                    setParentPickerSlot(null)
                                    setParentPickerQuery('')
                                    setParentPickerResults([])
                                  }}
                                  className="flex min-h-11 w-full items-center justify-between gap-2 border-b border-neutral-200 px-3 py-2 text-left text-xs last:border-b-0 hover:bg-neutral-100"
                                >
                                  <div className="min-w-0">
                                    <div className="truncate font-bold text-neutral-950">
                                      {p.fullName}
                                    </div>
                                    <div className="text-neutral-500">
                                      {p.memberCode || 'Member'}
                                      {p.phone ? ` · ${p.phone}` : ''}
                                    </div>
                                  </div>
                                  <StatusBadge
                                    tone={statusTone(
                                      p.subsStatus as MemberRow['subsStatus'],
                                    )}
                                  >
                                    {p.subsStatus}
                                  </StatusBadge>
                                </button>
                              ))}
                          </div>
                        )}
                    </div>
                  )
                })}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel htmlFor="m-code">Member Code</FieldLabel>
                <TextInput
                  id="m-code"
                  disabled={!canManage || formArchived}
                  value={formMemberCode}
                  onChange={(e) => setFormMemberCode(e.target.value)}
                  placeholder={formIsChildMember ? 'Auto (CHD-XXX)' : 'Auto (MEM-XXX)'}
                />
              </div>
              <div>
                <FieldLabel htmlFor="m-ref">REF NO</FieldLabel>
                <TextInput
                  id="m-ref"
                  disabled={!canManage || formArchived}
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
                  disabled={!canManage || formArchived}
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
                  disabled={!canManage || formArchived}
                  value={formFirstName}
                  onChange={(e) => setFormFirstName(e.target.value)}
                />
              </div>
              <div className="col-span-4 sm:col-span-1">
                <FieldLabel htmlFor="m-sur">Surname</FieldLabel>
                <TextInput
                  id="m-sur"
                  disabled={!canManage || formArchived}
                  value={formSurname}
                  onChange={(e) => setFormSurname(e.target.value)}
                />
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="m-nick">Nickname (Optional)</FieldLabel>
              <TextInput
                id="m-nick"
                disabled={!canManage || formArchived}
                value={formNickname}
                onChange={(e) => setFormNickname(e.target.value)}
                placeholder="e.g. Kenny, Sonny, etc."
              />
            </div>


            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <FieldLabel htmlFor="m-phone">Phone</FieldLabel>
                <TextInput
                  id="m-phone"
                  disabled={!canManage || formArchived}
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
                  disabled={!canManage || formArchived}
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="Optional"
                />
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-1">
                  <label htmlFor="m-dob" className="text-sm font-bold text-neutral-800">
                    Date of Birth
                  </label>
                  {(() => {
                    const age = getMemberAge(formDob)
                    return age !== null ? (
                      <span className="text-xs font-bold text-sky-700 tabular-nums">
                        {age} yrs
                      </span>
                    ) : null
                  })()}
                </div>
                <TextInput
                  id="m-dob"
                  type="date"
                  disabled={!canManage || formArchived}
                  value={formDob}
                  onChange={(e) => setFormDob(e.target.value)}
                />
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="m-addr">Address (Optional)</FieldLabel>
              <TextArea
                id="m-addr"
                rows={2}
                disabled={!canManage || formArchived}
                value={formAddress}
                onChange={(e) => setFormAddress(e.target.value)}
                placeholder="Residential address"
              />
            </div>


            <div className='w-full h-[1px] bg-neutral-200 my-8' />

            <div className={`grid grid-cols-1 gap-3 ${formIsChildMember ? 'sm:grid-cols-1' : 'sm:grid-cols-3'}`}>
              {!formIsChildMember && (
                <div>
                  <FieldLabel htmlFor="m-subs">Annual Subs (₹)</FieldLabel>
                  <TextInput
                    id="m-subs"
                    type="number"
                    min={0}
                    disabled={!canManage || formArchived}
                    value={formSubsAmt}
                    onChange={(e) => setFormSubsAmt(e.target.value)}
                  />
                </div>
              )}
              <div>
                <FieldLabel htmlFor="m-handler">C/Member (Handler)</FieldLabel>
                <SelectInput
                  id="m-handler"
                  disabled={!canManage || formArchived}
                  value={formHandlerId}
                  onChange={(e) => setFormHandlerId(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {modalMember &&
                    modalMember !== 'new' &&
                    modalMember.handlerId &&
                    !activeHandlers.some((h) => h.id === modalMember.handlerId) && (
                      <option value={String(modalMember.handlerId)} disabled>
                        {modalMember.handlerName || `User #${modalMember.handlerId}`} (Former — select new handler)
                      </option>
                    )}
                  {activeHandlers.map((h) => (
                    <option key={h.id} value={String(h.id)}>
                      {h.name}
                    </option>
                  ))}
                </SelectInput>
              </div>
              {!formIsChildMember && (
                <div>
                  <FieldLabel htmlFor="m-joined">Member Since</FieldLabel>
                  <SelectInput
                    id="m-joined"
                    disabled={!canManage || formArchived}
                    value={formJoinedFy}
                    onChange={(e) => setFormJoinedFy(e.target.value)}
                  >
                    <option value="">Auto (Earliest Receipt)</option>
                    {selectableFys.map((fy) => (
                      <option key={fy.code} value={fy.code}>
                        {formatFinancialYearShort(fy.code)} (Apr {fy.startYear})
                      </option>
                    ))}
                  </SelectInput>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-4 pt-1 mb-10">
              {!formIsChildMember && (
                <div className='grid grid-cols-2 gap-2'>
                  <label
                    className={`col-span-2 inline-flex border border-blue-500 p-3 rounded-xl items-center gap-2 text-sm font-bold text-neutral-800 ${!canManage || formArchived ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                      } ${formYouth ? 'bg-blue-50' : ''}`}
                  >
                    <input
                      type="checkbox"
                      disabled={!canManage || formArchived}
                      checked={formYouth}
                      onChange={(e) => setFormYouth(e.target.checked)}
                      className="h-5 w-5 rounded accent-neutral-900"
                    />
                    <span className='flex-1'>Youth Member</span>
                  </label>
                  <label
                    className={`inline-flex border border-yellow-500 p-3 rounded-xl items-center gap-2 text-sm font-bold text-neutral-800 ${!canManage || formArchived ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                      } ${formSpouseOfMember ? 'bg-yellow-50' : ''}`}
                  >
                    <input
                      type="checkbox"
                      disabled={!canManage || formArchived}
                      checked={formSpouseOfMember}
                      onChange={(e) => {
                        const checked = e.target.checked
                        setFormSpouseOfMember(checked)
                        if (checked) setFormChildOfMember(false)
                      }}
                      className="h-5 w-5 rounded accent-neutral-900"
                    />
                    <span className='flex-1'>Spouse of a Member</span>
                  </label>
                  <label
                    className={`inline-flex border border-green-500 p-3 rounded-xl items-center gap-2 text-sm font-bold text-neutral-800 ${!canManage || formArchived ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                      } ${formChildOfMember ? 'bg-green-50' : ''}`}
                  >
                    <input
                      type="checkbox"
                      disabled={!canManage || formArchived}
                      checked={formChildOfMember}
                      onChange={(e) => {
                        const checked = e.target.checked
                        setFormChildOfMember(checked)
                        if (checked) setFormSpouseOfMember(false)
                      }}
                      className="h-5 w-5 rounded accent-neutral-900"
                    />
                    <span className='flex-1'>Child of a Member</span>
                  </label>
                </div>
              )}
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-bold text-neutral-900">
                <div className="w-full rounded-xl border border-orange-600 bg-orange-100 p-4">
                  <span className='inline-flex gap-2'>
                    <input
                      type="checkbox"
                      disabled={!canManage}
                      checked={formArchived}
                      onChange={(e) => setFormArchived(e.target.checked)}
                      className="h-5 w-5 rounded accent-neutral-900"
                    />
                    <span>Archive Member</span>
                  </span>
                  <p className="pointer-events-none pl-7 text-xs font-medium text-orange-900/80">
                    Resigned, deceased, or left branch — locks profile fields &amp; hides reminders.
                  </p>
                </div>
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
                  Save
                </Button>
              </div>
            )}
          </form>
        </ModalShell>
      )}

      {/* BATCH REASSIGN HANDLER MODAL */}
      {reassignModalOpen && canManage && (
        <ModalShell
          title="Reassign C/Member Handler"
          subtitle="Transfer a batch of members to another active Member Manager."
          onClose={() => setReassignModalOpen(false)}
          disableClose={reassigning}
          maxWidthClass="max-w-lg"
        >
          <form onSubmit={handleReassignSubmit} className="space-y-4">
            {selectedIds.size > 0 && (
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-neutral-100 p-1">
                <button
                  type="button"
                  disabled={reassigning}
                  onClick={() => {
                    setReassignMode('selected')
                    setReassignError(null)
                  }}
                  className={`min-h-9 rounded-lg px-3 text-xs font-bold transition ${reassignMode === 'selected'
                    ? 'bg-white text-neutral-950 shadow-sm'
                    : 'text-neutral-600 hover:text-neutral-950'
                    }`}
                >
                  Selected ({selectedIds.size})
                </button>
                <button
                  type="button"
                  disabled={reassigning}
                  onClick={() => {
                    setReassignMode('from_handler')
                    setReassignError(null)
                  }}
                  className={`min-h-9 rounded-lg px-3 text-xs font-bold transition ${reassignMode === 'from_handler'
                    ? 'bg-white text-neutral-950 shadow-sm'
                    : 'text-neutral-600 hover:text-neutral-950'
                    }`}
                >
                  Transfer from Handler
                </button>
              </div>
            )}

            {reassignError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-sm font-semibold text-rose-900">
                {reassignError}
              </div>
            )}

            {reassignMode === 'selected' ? (
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 text-sm">
                <div className="font-extrabold text-neutral-950">
                  {selectedIds.size} {selectedIds.size === 1 ? 'member' : 'members'} selected
                </div>
                <div className="mt-1 text-xs text-neutral-600">
                  {(() => {
                    const previewNames = members
                      .filter((m) => selectedIds.has(m.id))
                      .slice(0, 4)
                      .map((m) => m.fullName)
                    if (previewNames.length === 0) {
                      return 'Selected across filtered pages.'
                    }
                    const extra = selectedIds.size - previewNames.length
                    return `${previewNames.join(', ')}${extra > 0 ? ` + ${extra} more` : ''}`
                  })()}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <FieldLabel htmlFor="reassign-from">From C/Member (Source)</FieldLabel>
                  <SelectInput
                    id="reassign-from"
                    disabled={reassigning}
                    value={reassignFromHandler}
                    onChange={(e) => {
                      const nextFrom = e.target.value
                      setReassignFromHandler(nextFrom)
                      if (reassignToHandler === nextFrom) {
                        setReassignToHandler('')
                      }
                      setReassignError(null)
                    }}
                  >
                    <option value="">Select source handler…</option>
                    {sourceHandlerOptions.map((h) => (
                      <option key={h.id} value={String(h.id)}>
                        {h.name}
                        {!h.isActiveHandler ? ' — Former Handler' : ''} ({h.assignedCount})
                      </option>
                    ))}
                    {unassignedCounts.total > 0 && (
                      <option value="unassigned">
                        Unassigned ({unassignedCounts.total})
                      </option>
                    )}
                  </SelectInput>
                </div>

                {reassignFromHandler && (() => {
                  const sourceCounts =
                    reassignFromHandler === 'unassigned'
                      ? unassignedCounts
                      : (() => {
                        const h = handlerById.get(Number(reassignFromHandler))
                        return h
                          ? {
                            total: h.assignedCount,
                            active: h.activeAssignedCount,
                            archived: h.archivedAssignedCount,
                          }
                          : { total: 0, active: 0, archived: 0 }
                      })()

                  return (
                    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-sm">
                      <input
                        type="checkbox"
                        disabled={reassigning}
                        checked={reassignIncludeArchived}
                        onChange={(e) => setReassignIncludeArchived(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded accent-neutral-900"
                      />
                      <div>
                        <div className="font-bold text-neutral-900">
                          Include archived members
                        </div>
                        <div className="text-xs text-neutral-600 tabular-nums">
                          {reassignIncludeArchived
                            ? `Will transfer all ${sourceCounts.total} members${sourceCounts.archived > 0 ? ` (${sourceCounts.active} active, ${sourceCounts.archived} archived)` : ''}.`
                            : `Will transfer ${sourceCounts.active} active members (skipping ${sourceCounts.archived} archived).`}
                        </div>
                      </div>
                    </label>
                  )
                })()}
              </div>
            )}

            <div>
              <FieldLabel htmlFor="reassign-to">To C/Member (Target)</FieldLabel>
              <SelectInput
                id="reassign-to"
                disabled={reassigning}
                value={reassignToHandler}
                onChange={(e) => {
                  setReassignToHandler(e.target.value)
                  setReassignError(null)
                }}
              >
                <option value="">Select target handler…</option>
                {activeHandlers
                  .filter(
                    (h) =>
                      reassignMode !== 'from_handler' ||
                      String(h.id) !== reassignFromHandler,
                  )
                  .map((h) => (
                    <option key={h.id} value={String(h.id)}>
                      {h.name} ({h.assignedCount} assigned)
                    </option>
                  ))}
                {(reassignMode !== 'from_handler' ||
                  reassignFromHandler !== 'unassigned') && (
                    <option value="unassigned">Unassigned (Clear Handler)</option>
                  )}
              </SelectInput>
            </div>

            {(() => {
              if (!reassignToHandler) return null
              const transferCount =
                reassignMode === 'selected'
                  ? selectedIds.size
                  : reassignFromHandler === 'unassigned'
                    ? reassignIncludeArchived
                      ? unassignedCounts.total
                      : unassignedCounts.active
                    : (() => {
                      const h = handlerById.get(Number(reassignFromHandler))
                      if (!h) return 0
                      return reassignIncludeArchived ? h.assignedCount : h.activeAssignedCount
                    })()
              if (transferCount === 0) return null
              const targetLabel =
                reassignToHandler === 'unassigned'
                  ? 'Unassigned'
                  : handlerById.get(Number(reassignToHandler))?.name || 'selected handler'

              return (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-950">
                  Ready to transfer {transferCount}{' '}
                  {transferCount === 1 ? 'member' : 'members'} to {targetLabel}.
                </div>
              )
            })()}

            <div className="flex gap-2.5 pt-2">
              <Button
                type="button"
                variant="secondary"
                disabled={reassigning}
                onClick={() => setReassignModalOpen(false)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={reassigning}
                disabled={
                  !reassignToHandler ||
                  (reassignMode === 'from_handler' && !reassignFromHandler) ||
                  (reassignMode === 'selected' && selectedIds.size === 0)
                }
                className="flex-[1.5]"
              >
                Confirm Reassign
              </Button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* UPGRADE CHILD MEMBER -> REGULAR MEMBER MODAL */}
      {upgradeTarget && canManage && (
        <ModalShell
          title="Upgrade Child Member to Member"
          subtitle={`${upgradeTarget.fullName}${upgradeTarget.age !== null ? ` · Age ${upgradeTarget.age} yrs` : ''}`}
          badge={<StatusBadge tone="amber">15+ Upgrade</StatusBadge>}
          onClose={() => setUpgradeTarget(null)}
          disableClose={upgrading}
          maxWidthClass="max-w-lg"
        >
          <form onSubmit={handleUpgradeSubmit} className="space-y-4">
            {upgradeError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-sm font-semibold text-rose-900">
                {upgradeError}
              </div>
            )}

            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 text-xs text-neutral-700">
              Converting <strong className="text-neutral-950">{upgradeTarget.fullName}</strong>{' '}
              from Child Member ({upgradeTarget.memberCode || 'CHD'}) to regular Youth membership
              starts subscription tracking from{' '}
              <strong className="text-neutral-950">
                {formatFinancialYearShort(upgradeJoinedFy)}
              </strong>{' '}
              with zero retroactive arrears, while preserving past booking history.
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="upg-subs">Annual Subs (₹)</FieldLabel>
                <TextInput
                  id="upg-subs"
                  type="number"
                  min={0}
                  disabled={upgrading}
                  value={upgradeSubsAmt}
                  onChange={(e) => setUpgradeSubsAmt(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel htmlFor="upg-joined">Member Since</FieldLabel>
                <SelectInput
                  id="upg-joined"
                  disabled={upgrading}
                  value={upgradeJoinedFy}
                  onChange={(e) => setUpgradeJoinedFy(e.target.value)}
                >
                  {selectableFys.map((fy) => (
                    <option key={fy.code} value={fy.code}>
                      {formatFinancialYearShort(fy.code)} (Apr {fy.startYear})
                    </option>
                  ))}
                </SelectInput>
              </div>
              <div>
                <FieldLabel htmlFor="upg-handler">C/Member (Handler)</FieldLabel>
                <SelectInput
                  id="upg-handler"
                  disabled={upgrading}
                  value={upgradeHandlerId}
                  onChange={(e) => setUpgradeHandlerId(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {activeHandlers.map((h) => (
                    <option key={h.id} value={String(h.id)}>
                      {h.name}
                    </option>
                  ))}
                </SelectInput>
              </div>
              <div>
                <FieldLabel htmlFor="upg-ref">REF NO (Optional)</FieldLabel>
                <TextInput
                  id="upg-ref"
                  disabled={upgrading}
                  value={upgradeRefNo}
                  onChange={(e) => setUpgradeRefNo(e.target.value)}
                  placeholder="Optional"
                />
              </div>
            </div>

            <label className="inline-flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-blue-400 bg-blue-50 p-3 text-sm font-bold text-neutral-900">
              <input
                type="checkbox"
                disabled={upgrading}
                checked={upgradeYouth}
                onChange={(e) => setUpgradeYouth(e.target.checked)}
                className="h-5 w-5 rounded accent-neutral-900"
              />
              <span>Youth Member (Child of a Member remains unchecked)</span>
            </label>

            <div className="flex gap-2.5 pt-2">
              <Button
                type="button"
                variant="secondary"
                disabled={upgrading}
                onClick={() => setUpgradeTarget(null)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={upgrading} className="flex-[1.5]">
                Confirm Upgrade
              </Button>
            </div>
          </form>
        </ModalShell>
      )}

      {isSuperAdmin && childApprovalModalOpen && (
        <ApproveChildBookingsModal
          onClose={() => setChildApprovalModalOpen(false)}
          onCountChange={(nextCount) => setPendingChildCount(nextCount)}
          onMemberApproved={(msg, shouldReloadMembers) => {
            setToast(msg)
            if (shouldReloadMembers) {
              void fetchPage({ page })
            }
          }}
        />
      )}
    </div>
  )
}
