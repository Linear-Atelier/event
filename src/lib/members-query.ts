import type { Payload, Where } from 'payload'
import { sql } from '@payloadcms/db-postgres/drizzle'
import { hasAnyRole } from '@/access/roles'
import { compareFinancialYearCodesDesc } from '@/lib/financial-year'
import { getMemberAge, isChildUpgradeEligible } from '@/lib/member-subscriptions'
import { buildMemberSubscriptionLedger } from '@/lib/subscription-ledger'
import type { MemberRow, MemberSubRow } from '@/components/MembersClient'
import type { Member, User } from '@/payload-types'

export interface HandlerOption {
  id: number
  name: string
  phone: string | null
  email: string | null
  isActiveHandler: boolean
  assignedCount: number
  activeAssignedCount: number
  archivedAssignedCount: number
}

export interface UnassignedCounts {
  total: number
  active: number
  archived: number
}

export type MemberStatusFilter =
  | 'all'
  | 'active'
  | 'due'
  | 'inactive'
  | 'archived'
  | 'youth'
  | 'child'

export interface MembersPageStats {
  total: number
  active: number
  due: number
  dueCurrent: number
  hasGaps: number
  inactive: number
  archived: number
  youth: number
  children: number
  upgradeEligible: number
  activePct: number
  currentFyCollected: number
  currentFyExpected: number
  totalArrears: number
  withPhone: number
  withDob: number
  withEmail: number
  withAddress: number
}

export interface MembersPageResult {
  members: MemberRow[]
  page: number
  limit: number
  totalDocs: number
  totalPages: number
  stats: MembersPageStats
  matchingEmailDueIds: number[]
  matchingMemberIds: number[]
}

export async function fetchHandlerDirectory(params: {
  payload: Payload
  user: User
}): Promise<{ handlers: HandlerOption[]; unassignedCounts: UnassignedCounts }> {
  const { payload, user } = params
  const [usersRes, aggRes] = await Promise.all([
    payload.find({
      collection: 'users',
      user,
      overrideAccess: false,
      sort: 'name',
      limit: 200,
      depth: 0,
    }),
    payload.db.drizzle.execute(sql`
      SELECT
        handler_id AS "handlerId",
        COUNT(*)::int AS "total",
        COUNT(*) FILTER (WHERE COALESCE(is_archived, false) = false)::int AS "active",
        COUNT(*) FILTER (WHERE COALESCE(is_archived, false) = true)::int AS "archived"
      FROM members
      GROUP BY handler_id
    `),
  ])

  const countsByHandlerId = new Map<number, UnassignedCounts>()
  const unassignedCounts: UnassignedCounts = { total: 0, active: 0, archived: 0 }

  for (const row of aggRes.rows as Array<{
    handlerId: number | null
    total?: number
    active?: number
    archived?: number
  }>) {
    const counts: UnassignedCounts = {
      total: Number(row.total) || 0,
      active: Number(row.active) || 0,
      archived: Number(row.archived) || 0,
    }
    if (row.handlerId === null || row.handlerId === undefined) {
      unassignedCounts.total = counts.total
      unassignedCounts.active = counts.active
      unassignedCounts.archived = counts.archived
    } else {
      countsByHandlerId.set(Number(row.handlerId), counts)
    }
  }

  const handlers: HandlerOption[] = []
  for (const u of usersRes.docs) {
    const id = Number(u.id)
    const isActiveHandler = hasAnyRole(u, ['member_manager'])
    const counts = countsByHandlerId.get(id) || { total: 0, active: 0, archived: 0 }
    if (!isActiveHandler && counts.total === 0) continue
    handlers.push({
      id,
      name: u.name,
      phone: u.phone || null,
      email: u.email || null,
      isActiveHandler,
      assignedCount: counts.total,
      activeAssignedCount: counts.active,
      archivedAssignedCount: counts.archived,
    })
  }

  return { handlers, unassignedCounts }
}

export const MEMBERS_PAGE_SIZE = 50

export async function fetchMembersPage(params: {
  payload: Payload
  user: User
  currentFyCode: string
  page?: number
  limit?: number
  all?: boolean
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
    all = false,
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

  const now = new Date()
  const allRows: MemberRow[] = membersRes.docs.map((m) => {
    const handlerObj =
      typeof m.handler === 'object' && m.handler !== null ? (m.handler as User) : null
    const parentOneObj =
      typeof m.parentOne === 'object' && m.parentOne !== null ? (m.parentOne as Member) : null
    const parentTwoObj =
      typeof m.parentTwo === 'object' && m.parentTwo !== null ? (m.parentTwo as Member) : null
    const dob = m.dob ? String(m.dob).slice(0, 10) : null
    const isChildMember = Boolean(m.isChildMember)
    const age = getMemberAge(dob, now)
    const upgradeEligible = isChildMember && !m.isArchived && isChildUpgradeEligible(dob, now)
    const parentOneHandlerId = parentOneObj?.handler
      ? typeof parentOneObj.handler === 'object'
        ? Number(parentOneObj.handler.id)
        : Number(parentOneObj.handler)
      : null

    return {
      id: Number(m.id),
      memberCode: m.memberCode || null,
      refNo: m.refNo || null,
      title: m.title || null,
      firstName: m.firstName || m.fullName,
      surname: m.surname || null,
      nickname: m.nickname || null,
      fullName: m.fullName,
      subscriptionAmount: isChildMember ? 0 : Number(m.subscriptionAmount) || 0,
      handlerId: handlerObj ? Number(handlerObj.id) : m.handler ? Number(m.handler) : null,
      handlerName: handlerObj?.name || null,
      phone: m.phone || null,
      email: m.email || null,
      dob,
      address: m.address || null,
      youth: Boolean(m.youth),
      spouseOfMember: Boolean(m.spouseOfMember),
      childOfMember: Boolean(m.childOfMember),
      isChildMember,
      age,
      upgradeEligible,
      parentOneId: parentOneObj ? Number(parentOneObj.id) : m.parentOne ? Number(m.parentOne) : null,
      parentOneName: parentOneObj?.fullName || null,
      parentOneHandlerId,
      parentTwoId: parentTwoObj ? Number(parentTwoObj.id) : m.parentTwo ? Number(m.parentTwo) : null,
      parentTwoName: parentTwoObj?.fullName || null,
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
  let children = 0
  let upgradeEligible = 0
  let currentFyCollected = 0
  let currentFyExpected = 0
  let totalArrears = 0
  let withPhone = 0
  let withDob = 0
  let withEmail = 0
  let withAddress = 0

  const q = search.trim().toLowerCase()
  const matched: MemberRow[] = []
  const matchingEmailDueIds: number[] = []
  const matchingMemberIds: number[] = []

  for (const m of allRows) {
    const ledger = buildMemberSubscriptionLedger({
      joinedFy: m.joinedFy,
      subscriptionAmount: m.subscriptionAmount,
      subscriptions: m.subscriptions,
      currentFyCode,
      isArchived: m.isArchived,
      isChildMember: m.isChildMember,
    })

    const isAutoInactive =
      !m.isChildMember &&
      !m.isArchived &&
      (m.subsStatus === 'inactive' || ledger.isAutoInactive)
    if (m.youth) youth += 1
    if (m.isChildMember) {
      children += 1
      if (m.upgradeEligible) upgradeEligible += 1
    }
    if (m.phone?.trim()) withPhone += 1
    if (m.dob?.trim()) withDob += 1
    if (m.email?.trim()) withEmail += 1
    if (m.address?.trim()) withAddress += 1
    if (m.isArchived) archived += 1
    else if (!m.isChildMember) {
      if (m.subsStatus === 'active') active += 1
      else if (isAutoInactive) inactive += 1
    }

    if (!m.isChildMember) {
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
    }

    if (
      statusFilter === 'active' &&
      (m.isArchived || m.isChildMember || m.subsStatus !== 'active')
    ) {
      continue
    }
    if (statusFilter === 'due' && (m.isChildMember || ledger.unpaidYears.length === 0)) continue
    if (statusFilter === 'inactive' && !isAutoInactive) continue
    if (statusFilter === 'archived' && !m.isArchived) continue
    if (statusFilter === 'youth' && !m.youth) continue
    if (statusFilter === 'child' && !m.isChildMember) continue

    if (q) {
      const hitsSearch =
        m.fullName.toLowerCase().includes(q) ||
        (m.nickname?.toLowerCase().includes(q) ?? false) ||
        (m.refNo?.toLowerCase().includes(q) ?? false) ||
        (m.memberCode?.toLowerCase().includes(q) ?? false) ||
        (m.phone?.toLowerCase().includes(q) ?? false) ||
        (m.parentOneName?.toLowerCase().includes(q) ?? false) ||
        (m.parentTwoName?.toLowerCase().includes(q) ?? false) ||
        m.subscriptions.some((s) => s.receiptNo?.toLowerCase().includes(q))
      if (!hitsSearch) continue
    }

    matched.push(m)
    matchingMemberIds.push(m.id)
    if (!m.isChildMember && ledger.unpaidYears.length > 0 && m.email) {
      matchingEmailDueIds.push(m.id)
    }
  }

  const archivedAdults = allRows.filter((m) => m.isArchived && !m.isChildMember).length
  const activeEligible = allRows.length - children - archivedAdults
  const activePct = activeEligible > 0 ? Math.round((active / activeEligible) * 100) : 0

  const safeLimit = all ? Math.max(1, matched.length) : Math.min(Math.max(1, limit), 200)
  const totalDocs = matched.length
  const totalPages = all ? 1 : Math.max(1, Math.ceil(totalDocs / safeLimit))
  const safePage = all ? 1 : Math.min(Math.max(1, page), totalPages)
  const startIdx = (safePage - 1) * safeLimit
  const pageMembers = all ? matched : matched.slice(startIdx, startIdx + safeLimit)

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
      children,
      upgradeEligible,
      activePct,
      currentFyCollected,
      currentFyExpected,
      totalArrears,
      withPhone,
      withDob,
      withEmail,
      withAddress,
    },
    matchingEmailDueIds,
    matchingMemberIds,
  }
}
