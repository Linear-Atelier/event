import type { Payload, PayloadRequest } from 'payload'
import { getFinancialYearForDate, parseFinancialYearCode } from './financial-year'

export const MEMBER_TITLES = ['Mr.', 'Mrs.', 'Ms.', 'Miss'] as const
export type MemberTitle = (typeof MEMBER_TITLES)[number]

export const AUTO_INACTIVE_UNPAID_YEARS = 3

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

  for (const m of membersRes.docs) {
    const mId = Number(m.id)
    const computed = computeMemberSubsStatus({
      isArchived: Boolean(m.isArchived),
      joinedFy: m.joinedFy || null,
      subscriptions: subsByMember.get(mId) || [],
      currentFyCode: fyCode,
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

  return {
    currentFy: fyCode,
    checked: membersRes.docs.length,
    updated,
    newlyInactive,
    reactivated,
  }
}
