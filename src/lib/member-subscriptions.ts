import type { Payload, PayloadRequest } from 'payload'
import { getFinancialYearForDate, parseFinancialYearCode } from './financial-year'

export const MEMBER_TITLES = ['Mr.', 'Mrs.', 'Ms.', 'Miss'] as const
export type MemberTitle = (typeof MEMBER_TITLES)[number]

export function normalizeMemberTitle(raw?: string | null): MemberTitle | null {
  if (!raw) return null
  const clean = raw.trim().replace(/[.,/]+$/g, '').toLowerCase()
  if (clean === 'mr') return 'Mr.'
  if (clean === 'mrs') return 'Mrs.'
  if (clean === 'ms') return 'Ms.'
  if (clean === 'miss') return 'Miss'
  return null
}

/**
 * Recomputes a member's `subsStatus` and `subsPaidUntil` from their
 * `member-subscriptions` records (respecting manual `isInactive` override).
 */
export async function recomputeMemberSubsStatus(
  payload: Payload,
  memberId: number,
  req?: PayloadRequest,
): Promise<{ subsStatus: 'active' | 'arrears' | 'inactive'; subsPaidUntil: string | null }> {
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

  let latestFy: ReturnType<typeof parseFinancialYearCode> = null
  for (const sub of subsRes.docs) {
    const isWaived = sub.paymentMode === 'WAIVED'
    if (!isWaived && (Number(sub.amountPaid) || 0) <= 0) continue
    const parsed = parseFinancialYearCode(sub.financialYear)
    if (!parsed) continue
    if (!latestFy || parsed.startYear > latestFy.startYear) {
      latestFy = parsed
    }
  }

  const currentFy = getFinancialYearForDate(new Date())
  const subsPaidUntil = latestFy ? latestFy.endIso : null
  const subsStatus: 'active' | 'arrears' | 'inactive' = member.isInactive
    ? 'inactive'
    : latestFy && latestFy.startYear >= currentFy.startYear
      ? 'active'
      : 'arrears'

  if (member.subsStatus !== subsStatus || (member.subsPaidUntil || null) !== subsPaidUntil) {
    await payload.update({
      collection: 'members',
      id: memberId,
      overrideAccess: true,
      data: {
        subsStatus,
        subsPaidUntil,
      },
      context: { skipMemberSubsRecompute: true },
      ...(req ? { req } : {}),
    })
  }

  return { subsStatus, subsPaidUntil }
}
