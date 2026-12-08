import {
  formatFinancialYearRange,
  formatFinancialYearShort,
  getAdjacentFinancialYear,
  listFinancialYearsBetween,
  parseFinancialYearCode,
} from './financial-year'
import { computeMemberSubsStatus } from './member-subscriptions'

export interface LedgerSubInput {
  id: number
  financialYear: string
  amountPaid: number
  receiptNo: string | null
  paidAt: string | null
  paymentMode: string
  notes: string | null
}

export type LedgerYearState =
  | 'paid'
  | 'waived'
  | 'due_current'
  | 'gap'
  | 'advance_unpaid'

export interface LedgerYearEntry {
  fyCode: string
  shortLabel: string
  rangeLabel: string
  state: LedgerYearState
  expectedAmount: number
  record: LedgerSubInput | null
}

export interface MemberLedgerSummary {
  effectiveStartFy: string
  timeline: LedgerYearEntry[]
  paidCount: number
  waivedCount: number
  unpaidCurrentFy: boolean
  gapYears: string[]
  unpaidYears: string[]
  totalArrearsAmount: number
  isAutoInactive: boolean
}

/**
 * Computes a member's complete April–March subscription ledger from their
 * effective start year (joinedFy || earliest recorded FY || currentFy)
 * through currentFy + 1 (advance year).
 */
export function buildMemberSubscriptionLedger(params: {
  joinedFy?: string | null
  subscriptionAmount: number
  subscriptions: LedgerSubInput[]
  currentFyCode: string
  isArchived?: boolean
  isChildMember?: boolean
}): MemberLedgerSummary {
  const { joinedFy, subscriptionAmount, subscriptions, currentFyCode, isArchived, isChildMember } =
    params
  if (isChildMember) {
    return {
      effectiveStartFy: currentFyCode,
      timeline: [],
      paidCount: 0,
      waivedCount: 0,
      unpaidCurrentFy: false,
      gapYears: [],
      unpaidYears: [],
      totalArrearsAmount: 0,
      isAutoInactive: false,
    }
  }
  const currentInfo = parseFinancialYearCode(currentFyCode)
  const nextFyCode = getAdjacentFinancialYear(currentFyCode, 1).code

  const byFy = new Map<string, LedgerSubInput>()
  let earliestStartYear: number | null = null
  let earliestFyCode: string | null = null

  for (const s of subscriptions) {
    const parsed = parseFinancialYearCode(s.financialYear)
    if (!parsed) continue
    byFy.set(parsed.code, s)
    if (earliestStartYear === null || parsed.startYear < earliestStartYear) {
      earliestStartYear = parsed.startYear
      earliestFyCode = parsed.code
    }
  }

  const parsedJoined = joinedFy ? parseFinancialYearCode(joinedFy) : null
  let effectiveStartFy = currentFyCode
  if (parsedJoined && earliestStartYear !== null) {
    effectiveStartFy =
      parsedJoined.startYear <= earliestStartYear ? parsedJoined.code : earliestFyCode!
  } else if (parsedJoined) {
    effectiveStartFy = parsedJoined.code
  } else if (earliestFyCode) {
    effectiveStartFy = earliestFyCode
  }

  // Clamp effectiveStartFy so it's never after currentFyCode
  const effParsed = parseFinancialYearCode(effectiveStartFy)
  if (effParsed && currentInfo && effParsed.startYear > currentInfo.startYear) {
    effectiveStartFy = currentFyCode
  }

  const yearsAsc = listFinancialYearsBetween(effectiveStartFy, nextFyCode)
  const timelineDesc: LedgerYearEntry[] = []
  let paidCount = 0
  let waivedCount = 0
  let unpaidCurrentFy = false
  const gapYears: string[] = []
  const unpaidYears: string[] = []

  // Build newest -> oldest for UI display
  for (let i = yearsAsc.length - 1; i >= 0; i--) {
    const fy = yearsAsc[i]
    const rec = byFy.get(fy.code) || null
    const isNextAdvance = fy.code === nextFyCode
    const isCurrent = fy.code === currentFyCode

    let state: LedgerYearState
    if (rec && rec.paymentMode === 'WAIVED') {
      state = 'waived'
      waivedCount += 1
    } else if (rec && rec.amountPaid > 0) {
      state = 'paid'
      paidCount += 1
    } else if (isNextAdvance) {
      state = 'advance_unpaid'
    } else if (isCurrent) {
      state = 'due_current'
      if (!isArchived) {
        unpaidCurrentFy = true
        unpaidYears.push(fy.code)
      }
    } else {
      state = 'gap'
      if (!isArchived) {
        gapYears.push(fy.code)
        unpaidYears.push(fy.code)
      }
    }

    timelineDesc.push({
      fyCode: fy.code,
      shortLabel: formatFinancialYearShort(fy.code),
      rangeLabel: formatFinancialYearRange(fy.code),
      state,
      expectedAmount: subscriptionAmount,
      record: rec,
    })
  }

  // Sort unpaidYears chronologically ascending for clean reminder messages
  unpaidYears.reverse()
  gapYears.reverse()

  const computedStatus = computeMemberSubsStatus({
    isArchived: Boolean(isArchived),
    joinedFy,
    subscriptions,
    currentFyCode,
  })

  return {
    effectiveStartFy,
    timeline: timelineDesc,
    paidCount,
    waivedCount,
    unpaidCurrentFy,
    gapYears,
    unpaidYears,
    totalArrearsAmount: unpaidYears.length * Math.max(0, subscriptionAmount),
    isAutoInactive: computedStatus.isAutoInactive,
  }
}

export interface ReminderSenderContact {
  name?: string | null
  phone?: string | null
  email?: string | null
}

/**
 * Builds the personalized reminder message text (used for Email, WhatsApp, and Copy).
 */
export function buildSubscriptionReminderText(params: {
  memberName: string
  refNo?: string | null
  handlerName?: string | null
  senderContact?: ReminderSenderContact | null
  unpaidYears: string[]
  subscriptionAmount: number
  totalArrearsAmount: number
}): string {
  const {
    memberName,
    refNo,
    handlerName,
    senderContact,
    unpaidYears,
    subscriptionAmount,
    totalArrearsAmount,
  } = params
  const yearList = unpaidYears.map((fy) => formatFinancialYearRange(fy)).join(', ')

  const senderName = senderContact?.name?.trim() || null
  const senderPhone = senderContact?.phone?.trim() || null
  const senderEmail = senderContact?.email?.trim() || null
  const hasSenderDetails = Boolean(senderName || senderPhone || senderEmail)

  const contactLines: string[] = []
  if (hasSenderDetails) {
    contactLines.push(
      `Kindly contact ${senderName || 'the AIAIA Cochin Committee'} to settle your subscription and keep your membership active:`,
    )
    if (senderPhone) contactLines.push(`Phone: ${senderPhone}`)
    if (senderEmail) contactLines.push(`Email: ${senderEmail}`)
  } else {
    const contactTarget = handlerName
      ? `your Committee Member (${handlerName}) or the AIAIA Cochin Committee`
      : 'your Committee Member handler or the AIAIA Cochin Committee'
    contactLines.push(
      `Kindly contact ${contactTarget} to settle your subscription and keep your membership active.`,
    )
  }

  return [
    `Dear ${memberName}`,
    '',
    `Warm greetings from AIAIA Cochin Branch.`,
    `This is a gentle reminder that your annual subscription (${unpaidYears.length} ${unpaidYears.length === 1 ? 'year' : 'years'} @ ₹${subscriptionAmount.toLocaleString('en-IN')}/yr) is pending for: ${yearList}.`,
    `Total Amount Due: ₹${totalArrearsAmount.toLocaleString('en-IN')}.`,
    '',
    ...contactLines,
    '',
    `Thank you,`,
    senderName ? `${senderName}\nAIAIA Cochin Branch` : `AIAIA Cochin Branch`,
  ].join('\n')
}
