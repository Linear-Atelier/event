import type { Payload, PayloadRequest } from 'payload'
import { getFinancialYearForDate, parseFinancialYearCode } from './financial-year'

export const MEMBER_TITLES = ['Mr.', 'Mrs.', 'Ms.', 'Miss'] as const
export type MemberTitle = (typeof MEMBER_TITLES)[number]

export const AUTO_INACTIVE_UNPAID_YEARS = 3
export const CHILD_UPGRADE_MIN_AGE = 15

export function getMemberAge(dob?: string | null, now = new Date()): number | null {
  if (!dob) return null
  const iso = String(dob).slice(0, 10)
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2]) - 1
  const day = Number(match[3])
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null
  let age = now.getFullYear() - year
  const monthDiff = now.getMonth() - month
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < day)) {
    age -= 1
  }
  return age >= 0 ? age : null
}

export function isChildUpgradeEligible(dob?: string | null, now = new Date()): boolean {
  const age = getMemberAge(dob, now)
  return age !== null && age >= CHILD_UPGRADE_MIN_AGE
}

export function computeChildMemberSubsStatus(params: {
  isArchived?: boolean | null
  parentStatuses: Array<{
    subsStatus?: string | null
    isArchived?: boolean | null
  }>
}): 'active' | 'arrears' | 'inactive' {
  if (params.isArchived) return 'inactive'
  const nonArchivedParents = params.parentStatuses.filter((p) => !p.isArchived)
  if (nonArchivedParents.some((p) => p.subsStatus === 'active')) return 'active'
  if (nonArchivedParents.some((p) => p.subsStatus === 'arrears')) return 'arrears'
  return 'inactive'
}

export function normalizeMemberTitle(raw?: string | null): MemberTitle | null {
  if (!raw) return null
  const clean = raw.trim().replace(/[.,/]+$/g, '').toLowerCase()
  if (clean === 'mr') return 'Mr.'
  if (clean === 'mrs') return 'Mrs.'
  if (clean === 'ms') return 'Ms.'
  if (clean === 'miss') return 'Miss'
  return null
}

export interface SubscriptionStatusInput {
  isArchived?: boolean | null
  joinedFy?: string | null
  subscriptions: Array<{
    financialYear: string
    amountPaid?: number | null
    paymentMode?: string | null
  }>
  currentFyCode?: string
}

export interface ComputedMemberSubsStatus {
  subsStatus: 'active' | 'arrears' | 'inactive'
  subsPaidUntil: string | null
  isAutoInactive: boolean
}

/**
 * Pure single-source-of-truth computation for a member's subscription status:
 * - Archived (`isArchived === true`) -> `inactive` (manual closure, `isAutoInactive: false`)
 * - Paid/waived for current FY (or advance) -> `active`
 * - Member for >= 3 FYs with NO paid/waived record in the last 3 FYs
 *   (e.g. FY24-25, FY25-26, FY26-27 during FY26-27) -> `inactive` (`isAutoInactive: true`)
 * - Otherwise -> `arrears`
 */
export function computeMemberSubsStatus(
  input: SubscriptionStatusInput,
): ComputedMemberSubsStatus {
  const currentFy =
    (input.currentFyCode ? parseFinancialYearCode(input.currentFyCode) : null) ||
    getFinancialYearForDate(new Date())

  let latestFy: ReturnType<typeof parseFinancialYearCode> = null
  let earliestStartYear: number | null = null
  const settledStartYears = new Set<number>()

  for (const sub of input.subscriptions) {
    const isWaived = sub.paymentMode === 'WAIVED'
    if (!isWaived && (Number(sub.amountPaid) || 0) <= 0) continue
    const parsed = parseFinancialYearCode(sub.financialYear)
    if (!parsed) continue

    settledStartYears.add(parsed.startYear)
    if (!latestFy || parsed.startYear > latestFy.startYear) {
      latestFy = parsed
    }
    if (earliestStartYear === null || parsed.startYear < earliestStartYear) {
      earliestStartYear = parsed.startYear
    }
  }

  const subsPaidUntil = latestFy ? latestFy.endIso : null

  if (input.isArchived) {
    return {
      subsStatus: 'inactive',
      subsPaidUntil,
      isAutoInactive: false,
    }
  }

  if (latestFy && latestFy.startYear >= currentFy.startYear) {
    return {
      subsStatus: 'active',
      subsPaidUntil,
      isAutoInactive: false,
    }
  }

  const parsedJoined = parseFinancialYearCode(input.joinedFy)
  let effectiveStartYear = currentFy.startYear
  if (parsedJoined && earliestStartYear !== null) {
    effectiveStartYear = Math.min(parsedJoined.startYear, earliestStartYear)
  } else if (parsedJoined) {
    effectiveStartYear = parsedJoined.startYear
  } else if (earliestStartYear !== null) {
    effectiveStartYear = earliestStartYear
  }

  const windowStartYear = currentFy.startYear - (AUTO_INACTIVE_UNPAID_YEARS - 1)
  const eligibleForAutoInactive = effectiveStartYear <= windowStartYear

  let hasPaymentInWindow = false
  for (let y = windowStartYear; y <= currentFy.startYear; y++) {
    if (settledStartYears.has(y)) {
      hasPaymentInWindow = true
      break
    }
  }

  if (eligibleForAutoInactive && !hasPaymentInWindow) {
    return {
      subsStatus: 'inactive',
      subsPaidUntil,
      isAutoInactive: true,
    }
  }

  return {
    subsStatus: 'arrears',
    subsPaidUntil,
    isAutoInactive: false,
  }
}

/**
 * Recomputes a single member's `subsStatus` and `subsPaidUntil` from their
 * `member-subscriptions` records (applying both `isArchived` and the 3-year unpaid rule).
 */
export async function recomputeMemberSubsStatus(
  payload: Payload,
  memberId: number,
  req?: PayloadRequest,
): Promise<ComputedMemberSubsStatus> {
  const member = await payload.findByID({
    collection: 'members',
    id: memberId,
    overrideAccess: true,
    depth: 0,
    ...(req ? { req } : {}),
  })

  if (member.isChildMember) {
    const parentIds = [member.parentOne, member.parentTwo]
      .map((p) => (typeof p === 'object' && p !== null ? Number(p.id) : p ? Number(p) : null))
      .filter((id): id is number => Boolean(id && Number.isInteger(id)))

    const parentsRes =
      parentIds.length > 0
        ? await payload.find({
            collection: 'members',
            overrideAccess: true,
            where: { id: { in: parentIds } },
            limit: parentIds.length,
            depth: 0,
            ...(req ? { req } : {}),
          })
        : { docs: [] }

    const derivedStatus = computeChildMemberSubsStatus({
      isArchived: Boolean(member.isArchived),
      parentStatuses: parentsRes.docs.map((p) => ({
        subsStatus: p.subsStatus,
        isArchived: p.isArchived,
      })),
    })

    if (member.subsStatus !== derivedStatus || (member.subsPaidUntil || null) !== null) {
      await payload.update({
        collection: 'members',
        id: memberId,
        overrideAccess: true,
        data: {
          subsStatus: derivedStatus,
          subsPaidUntil: null,
        },
        context: { skipMemberSubsRecompute: true },
        ...(req ? { req } : {}),
      })
    }

    return {
      subsStatus: derivedStatus,
      subsPaidUntil: null,
      isAutoInactive: false,
    }
  }

  const subsRes = await payload.find({
    collection: 'member-subscriptions',
    overrideAccess: true,
    where: {
      member: { equals: memberId },
    },
    limit: 200,
    depth: 0,
    ...(req ? { req } : {}),
  })

  const computed = computeMemberSubsStatus({
    isArchived: Boolean(member.isArchived),
    joinedFy: member.joinedFy || null,
    subscriptions: subsRes.docs,
  })

  if (
    member.subsStatus !== computed.subsStatus ||
    (member.subsPaidUntil || null) !== computed.subsPaidUntil
  ) {
    await payload.update({
      collection: 'members',
      id: memberId,
      overrideAccess: true,
      data: {
        subsStatus: computed.subsStatus,
        subsPaidUntil: computed.subsPaidUntil,
      },
      context: { skipMemberSubsRecompute: true },
      ...(req ? { req } : {}),
    })
  }

  // Cascade status updates to any Child Members linked to this parent
  const linkedChildren = await payload.find({
    collection: 'members',
    overrideAccess: true,
    where: {
      and: [
        { isChildMember: { equals: true } },
        {
          or: [{ parentOne: { equals: memberId } }, { parentTwo: { equals: memberId } }],
        },
      ],
    },
    limit: 50,
    depth: 0,
    ...(req ? { req } : {}),
  })

  for (const child of linkedChildren.docs) {
    await recomputeMemberSubsStatus(payload, Number(child.id), req)
  }

  return computed
}

/**
 * Batch-syncs all members' `subsStatus` & `subsPaidUntil` in Postgres.
 * Used by the monthly Vercel Cron job (including April 1 FY rollover) and admin backfill.
 */
export async function syncAllMemberSubsStatuses(
  payload: Payload,
  currentFyCode?: string,
): Promise<{
  currentFy: string
  checked: number
  updated: number
  newlyInactive: number
  reactivated: number
}> {
  const fyCode = currentFyCode || getFinancialYearForDate(new Date()).code

  const [membersRes, subsRes] = await Promise.all([
    payload.find({
      collection: 'members',
      overrideAccess: true,
      limit: 5000,
      depth: 0,
    }),
    payload.find({
      collection: 'member-subscriptions',
      overrideAccess: true,
      limit: 30000,
      depth: 0,
    }),
  ])

  const subsByMember = new Map<
    number,
    Array<{ financialYear: string; amountPaid?: number | null; paymentMode?: string | null }>
  >()
  for (const s of subsRes.docs) {
    const mId =
      typeof s.member === 'object' && s.member !== null ? Number(s.member.id) : Number(s.member)
    if (!mId) continue
    const list = subsByMember.get(mId) || []
    list.push({
      financialYear: s.financialYear,
      amountPaid: s.amountPaid,
      paymentMode: s.paymentMode,
    })
    subsByMember.set(mId, list)
  }

  let updated = 0
  let newlyInactive = 0
  let reactivated = 0

  const adultStatusById = new Map<
    number,
    { subsStatus: 'active' | 'arrears' | 'inactive'; isArchived: boolean }
  >()
  const childDocs: typeof membersRes.docs = []

  for (const m of membersRes.docs) {
    if (m.isChildMember) {
      childDocs.push(m)
      continue
    }
    const mId = Number(m.id)
    const computed = computeMemberSubsStatus({
      isArchived: Boolean(m.isArchived),
      joinedFy: m.joinedFy || null,
      subscriptions: subsByMember.get(mId) || [],
      currentFyCode: fyCode,
    })

    adultStatusById.set(mId, {
      subsStatus: computed.subsStatus,
      isArchived: Boolean(m.isArchived),
    })

    if (
      m.subsStatus !== computed.subsStatus ||
      (m.subsPaidUntil || null) !== computed.subsPaidUntil
    ) {
      await payload.update({
        collection: 'members',
        id: mId,
        overrideAccess: true,
        data: {
          subsStatus: computed.subsStatus,
          subsPaidUntil: computed.subsPaidUntil,
        },
        context: { skipMemberSubsRecompute: true },
      })
      updated += 1
      if (m.subsStatus !== 'inactive' && computed.subsStatus === 'inactive') {
        newlyInactive += 1
      } else if (m.subsStatus === 'inactive' && computed.subsStatus !== 'inactive') {
        reactivated += 1
      }
    }
  }

  for (const child of childDocs) {
    const childId = Number(child.id)
    const parentIds = [child.parentOne, child.parentTwo]
      .map((p) => (typeof p === 'object' && p !== null ? Number(p.id) : p ? Number(p) : null))
      .filter((id): id is number => Boolean(id && Number.isInteger(id)))

    const parentStatuses = parentIds
      .map((pid) => adultStatusById.get(pid))
      .filter((s): s is NonNullable<typeof s> => Boolean(s))

    const derived = computeChildMemberSubsStatus({
      isArchived: Boolean(child.isArchived),
      parentStatuses,
    })

    if (child.subsStatus !== derived || (child.subsPaidUntil || null) !== null) {
      await payload.update({
        collection: 'members',
        id: childId,
        overrideAccess: true,
        data: {
          subsStatus: derived,
          subsPaidUntil: null,
        },
        context: { skipMemberSubsRecompute: true },
      })
      updated += 1
    }
  }

  return {
    currentFy: fyCode,
    checked: membersRes.docs.length,
    updated,
    newlyInactive,
    reactivated,
  }
}
