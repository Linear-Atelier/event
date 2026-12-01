import type { Payload, Where } from 'payload'
import { compareFinancialYearCodesDesc } from '@/lib/financial-year'
import { buildMemberSubscriptionLedger } from '@/lib/subscription-ledger'
import type { MemberRow, MemberSubRow } from '@/components/MembersClient'
import type { User } from '@/payload-types'

export type MemberStatusFilter =
  | 'all'
  | 'active'
  | 'due'
  | 'inactive'
  | 'archived'
  | 'youth'

export interface MembersPageStats {
  total: number
  active: number
  due: number
  dueCurrent: number
  hasGaps: number
  inactive: number
  archived: number
  youth: number
  activePct: number
  currentFyCollected: number
  currentFyExpected: number
  totalArrears: number
}

export interface MembersPageResult {
  members: MemberRow[]
  page: number
  limit: number
  totalDocs: number
  totalPages: number
  stats: MembersPageStats
  matchingEmailDueIds: number[]
}

export const MEMBERS_PAGE_SIZE = 50

export async function fetchMembersPage(params: {
  payload: Payload
  user: User
  currentFyCode: string
  page?: number
  limit?: number
  handlerFilter?: string
  statusFilter?: MemberStatusFilter
  search?: string
}): Promise<MembersPageResult> {
  const {
    payload,
    user,
    currentFyCode,
    page = 1,
    limit = MEMBERS_PAGE_SIZE,
    handlerFilter = 'all',
    statusFilter = 'all',
    search = '',
  } = params

  let where: Where | undefined
  if (handlerFilter === 'unassigned') {
    where = { handler: { exists: false } }
  } else if (handlerFilter && handlerFilter !== 'all') {
    const hId = Number(handlerFilter)
    if (Number.isInteger(hId) && hId > 0) {
      where = { handler: { equals: hId } }
    }
  }

  const membersRes = await payload.find({
    collection: 'members',
    user,
    overrideAccess: false,
    where,
    sort: 'surname',
    limit: 3000,
    depth: 1,
  })

  const memberIds = membersRes.docs.map((m) => Number(m.id))
  const subsByMember = new Map<number, MemberSubRow[]>()

  if (memberIds.length > 0) {
    const subsRes = await payload.find({
      collection: 'member-subscriptions',
      user,
      overrideAccess: false,
      where: where ? { member: { in: memberIds } } : undefined,
      limit: 20000,
      depth: 0,
    })

    for (const s of subsRes.docs) {
      const mId =
        typeof s.member === 'object' && s.member !== null
          ? Number(s.member.id)
          : Number(s.member)
      if (!mId) continue
      const list = subsByMember.get(mId) || []
      list.push({
        id: Number(s.id),
        financialYear: s.financialYear,
        amountPaid: Number(s.amountPaid) || 0,
        receiptNo: s.receiptNo || null,
        paidAt: s.paidAt || null,
        paymentMode: s.paymentMode || 'CASH',
        notes: s.notes || null,
      })
      subsByMember.set(mId, list)
    }

    for (const list of subsByMember.values()) {
      list.sort((a, b) => compareFinancialYearCodesDesc(a.financialYear, b.financialYear))
    }
  }

  const allRows: MemberRow[] = membersRes.docs.map((m) => {
    const handlerObj =
      typeof m.handler === 'object' && m.handler !== null ? (m.handler as User) : null
    return {
      id: Number(m.id),
      memberCode: m.memberCode || null,
      refNo: m.refNo || null,
      title: m.title || null,
      firstName: m.firstName || m.fullName,
      surname: m.surname || null,
      nickname: m.nickname || null,
      fullName: m.fullName,
      subscriptionAmount: Number(m.subscriptionAmount) || 0,
      handlerId: handlerObj ? Number(handlerObj.id) : m.handler ? Number(m.handler) : null,
      handlerName: handlerObj?.name || null,
      phone: m.phone || null,
      email: m.email || null,
      dob: m.dob ? String(m.dob).slice(0, 10) : null,
      address: m.address || null,
      youth: Boolean(m.youth),
      spouseOfMember: Boolean(m.spouseOfMember),
      childOfMember: Boolean(m.childOfMember),
      isArchived: Boolean(m.isArchived),
      joinedFy: m.joinedFy || null,
      subsStatus: m.subsStatus,
      subsPaidUntil: m.subsPaidUntil || null,
      lastReminderSentAt: m.lastReminderSentAt || null,
      lastReminderChannel: m.lastReminderChannel || null,
      subscriptions: subsByMember.get(Number(m.id)) || [],
    }
  })

  // Compute scope-wide stats + filter matches
  let active = 0
  let due = 0
  let dueCurrent = 0
  let hasGaps = 0
  let inactive = 0
  let archived = 0
  let youth = 0
  let currentFyCollected = 0
  let currentFyExpected = 0
  let totalArrears = 0

  const q = search.trim().toLowerCase()
  const matched: MemberRow[] = []
  const matchingEmailDueIds: number[] = []

  for (const m of allRows) {
    const ledger = buildMemberSubscriptionLedger({
      joinedFy: m.joinedFy,
      subscriptionAmount: m.subscriptionAmount,
      subscriptions: m.subscriptions,
      currentFyCode,
      isArchived: m.isArchived,
    })

    const isAutoInactive = !m.isArchived && (m.subsStatus === 'inactive' || ledger.isAutoInactive)
    if (m.youth) youth += 1
    if (m.isArchived) archived += 1
    else if (m.subsStatus === 'active') active += 1
    else if (isAutoInactive) inactive += 1

    if (ledger.unpaidYears.length > 0) due += 1
    if (ledger.unpaidCurrentFy) dueCurrent += 1
    if (ledger.gapYears.length > 0) hasGaps += 1
    totalArrears += ledger.totalArrearsAmount

    if (!m.isArchived) {
      currentFyExpected += m.subscriptionAmount
    }
    const curSub = m.subscriptions.find((s) => s.financialYear === currentFyCode)
    if (curSub && curSub.paymentMode !== 'WAIVED') {
      currentFyCollected += curSub.amountPaid
    }

    if (statusFilter === 'active' && (m.isArchived || m.subsStatus !== 'active')) continue
    if (statusFilter === 'due' && ledger.unpaidYears.length === 0) continue
    if (statusFilter === 'inactive' && !isAutoInactive) continue
    if (statusFilter === 'archived' && !m.isArchived) continue
    if (statusFilter === 'youth' && !m.youth) continue

    if (q) {
      const hitsSearch =
        m.fullName.toLowerCase().includes(q) ||
        (m.nickname?.toLowerCase().includes(q) ?? false) ||
        (m.refNo?.toLowerCase().includes(q) ?? false) ||
        (m.memberCode?.toLowerCase().includes(q) ?? false) ||
        (m.phone?.toLowerCase().includes(q) ?? false) ||
        m.subscriptions.some((s) => s.receiptNo?.toLowerCase().includes(q))
      if (!hitsSearch) continue
    }

    matched.push(m)
    if (ledger.unpaidYears.length > 0 && m.email) {
      matchingEmailDueIds.push(m.id)
    }
  }

  const activeEligible = allRows.length - archived
  const activePct = activeEligible > 0 ? Math.round((active / activeEligible) * 100) : 0

  const safeLimit = Math.min(Math.max(1, limit), 200)
  const totalDocs = matched.length
  const totalPages = Math.max(1, Math.ceil(totalDocs / safeLimit))
  const safePage = Math.min(Math.max(1, page), totalPages)
  const startIdx = (safePage - 1) * safeLimit
  const pageMembers = matched.slice(startIdx, startIdx + safeLimit)

  return {
    members: pageMembers,
    page: safePage,
    limit: safeLimit,
    totalDocs,
    totalPages,
    stats: {
      total: allRows.length,
      active,
      due,
      dueCurrent,
      hasGaps,
      inactive,
      archived,
      youth,
      activePct,
      currentFyCollected,
      currentFyExpected,
      totalArrears,
    },
    matchingEmailDueIds,
  }
}
