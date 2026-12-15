import { sql } from 'drizzle-orm'
import type { Payload } from 'payload'

export interface RecommendedParent {
  id: number
  memberCode: string | null
  fullName: string
  surname: string | null
  phone: string | null
  email: string | null
  subsStatus: 'active' | 'arrears' | 'inactive'
  handlerId: number | null
  matchReason: string
}

export interface ExistingChildCandidate {
  id: number
  memberCode: string | null
  fullName: string
  surname: string | null
  parentOneId: number | null
  parentOneName: string | null
  subsStatus: 'active' | 'arrears' | 'inactive'
}

export interface PendingChildApprovalItem {
  slotId: number
  bookingId: number
  bookingCode: string
  bookingCreatedAt: string
  eventId: number
  eventName: string
  ticketCode: string
  ticketTypeName: string
  attendeeName: string
  suggestedFirstName: string
  suggestedSurname: string
  holderName: string
  holderPhone: string
  recommendedParentOne: RecommendedParent | null
  recommendedParentTwo: RecommendedParent | null
  existingChildCandidate: ExistingChildCandidate | null
}

function normalizePhoneTail(phone: string | null | undefined): string {
  const digits = String(phone || '').replace(/\D+/g, '')
  return digits.length >= 10 ? digits.slice(-10) : digits
}

function normalizeName(name: string | null | undefined): string {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
}

function normalizeSubsStatus(val: unknown): 'active' | 'arrears' | 'inactive' {
  if (val === 'active' || val === 'inactive') return val
  return 'arrears'
}

function splitSuggestedChildName(
  attendeeName: string,
  parentOneSurname: string | null,
): { firstName: string; surname: string } {
  const trimmed = attendeeName.trim().replace(/\s+/g, ' ')
  if (!trimmed) return { firstName: '', surname: parentOneSurname || '' }
  const parts = trimmed.split(' ')
  if (parts.length > 1) {
    return {
      firstName: parts.slice(0, -1).join(' '),
      surname: parts[parts.length - 1] || parentOneSurname || '',
    }
  }
  return {
    firstName: trimmed,
    surname: parentOneSurname || '',
  }
}

function extractRows<T>(result: unknown): T[] {
  return ((result as { rows?: T[] })?.rows || []) as T[]
}

export async function countPendingChildApprovals(payload: Payload): Promise<number> {
  const result = await payload.db.drizzle.execute(sql`
    SELECT COUNT(*)::int AS cnt
    FROM ticket_checkin_slots s
    INNER JOIN booking_tickets bt ON bt.id = s.booking_ticket_id
    INNER JOIN bookings b ON b.id = s.booking_id
    INNER JOIN ticket_types tt ON tt.name = bt.ticket_type_name
    WHERE b.status::text != 'cancelled'
      AND s.member_id IS NULL
      AND COALESCE(s.child_member_dismissed, false) = false
      AND COALESCE(tt.member_only, false) = true
      AND COALESCE(tt.child_only, false) = true
      AND COALESCE(TRIM(s.attendee_name), '') != ''
  `)
  const rows = extractRows<{ cnt: number }>(result)
  return Number(rows[0]?.cnt || 0)
}

interface RawSlotRow {
  slotId: number
  bookingId: number
  attendeeName: string
  ticketCode: string
  ticketTypeName: string
  bookingCode: string
  holderName: string
  holderPhone: string
  bookingCreatedAt: string | Date
  eventId: number
  eventName: string
  holderMemberId: number | null
  holderMemberCode: string | null
  holderMemberFullName: string | null
  holderMemberSurname: string | null
  holderMemberPhone: string | null
  holderMemberEmail: string | null
  holderMemberSubsStatus: string | null
  holderMemberHandlerId: number | null
  holderMemberIsChild: boolean
}

interface RawAdultMember {
  id: number
  bookingId?: number
  memberCode: string | null
  fullName: string
  surname: string | null
  phone: string | null
  email: string | null
  subsStatus: string | null
  handlerId: number | null
}

interface RawChildMember {
  id: number
  memberCode: string | null
  fullName: string
  firstName: string | null
  surname: string | null
  parentOneId: number | null
  parentTwoId: number | null
  parentOneName: string | null
  subsStatus: string | null
}

export async function fetchPendingChildApprovals(
  payload: Payload,
): Promise<PendingChildApprovalItem[]> {
  const slotsRes = await payload.db.drizzle.execute(sql`
    SELECT
      s.id AS "slotId",
      s.booking_id AS "bookingId",
      s.attendee_name AS "attendeeName",
      bt.ticket_code AS "ticketCode",
      bt.ticket_type_name AS "ticketTypeName",
      b.booking_code AS "bookingCode",
      b.holder_name AS "holderName",
      b.phone AS "holderPhone",
      b.created_at AS "bookingCreatedAt",
      b.event_id AS "eventId",
      e.name AS "eventName",
      bm.id AS "holderMemberId",
      bm.member_code AS "holderMemberCode",
      bm.full_name AS "holderMemberFullName",
      bm.surname AS "holderMemberSurname",
      bm.phone AS "holderMemberPhone",
      bm.email AS "holderMemberEmail",
      bm.subs_status::text AS "holderMemberSubsStatus",
      bm.handler_id AS "holderMemberHandlerId",
      COALESCE(bm.is_child_member, false) AS "holderMemberIsChild"
    FROM ticket_checkin_slots s
    INNER JOIN booking_tickets bt ON bt.id = s.booking_ticket_id
    INNER JOIN bookings b ON b.id = s.booking_id
    INNER JOIN events e ON e.id = b.event_id
    INNER JOIN ticket_types tt ON tt.name = bt.ticket_type_name
    LEFT JOIN members bm ON bm.id = b.member_id
    WHERE b.status::text != 'cancelled'
      AND s.member_id IS NULL
      AND COALESCE(s.child_member_dismissed, false) = false
      AND COALESCE(tt.member_only, false) = true
      AND COALESCE(tt.child_only, false) = true
      AND COALESCE(TRIM(s.attendee_name), '') != ''
    ORDER BY b.created_at DESC, s.id ASC
    LIMIT 200
  `)

  const rawSlots = extractRows<RawSlotRow>(slotsRes)
  if (rawSlots.length === 0) return []

  const uniqueBookingIds = Array.from(new Set(rawSlots.map((r) => Number(r.bookingId))))
  const bookingIdList = sql.join(
    uniqueBookingIds.map((id) => sql`${id}`),
    sql`, `,
  )

  const [coAdultsRes, existingChildrenRes] = await Promise.all([
    payload.db.drizzle.execute(sql`
      SELECT DISTINCT
        s.booking_id AS "bookingId",
        m.id,
        m.member_code AS "memberCode",
        m.full_name AS "fullName",
        m.surname,
        m.phone,
        m.email,
        m.subs_status::text AS "subsStatus",
        m.handler_id AS "handlerId"
      FROM ticket_checkin_slots s
      INNER JOIN members m ON m.id = s.member_id
      WHERE s.booking_id IN (${bookingIdList})
        AND COALESCE(m.is_child_member, false) = false
      ORDER BY m.id ASC
    `),
    payload.db.drizzle.execute(sql`
      SELECT
        m.id,
        m.member_code AS "memberCode",
        m.full_name AS "fullName",
        m.first_name AS "firstName",
        m.surname,
        m.parent_one_id AS "parentOneId",
        m.parent_two_id AS "parentTwoId",
        p1.full_name AS "parentOneName",
        CASE
          WHEN COALESCE(m.is_archived, false) = true THEN 'inactive'
          WHEN (p1.id IS NOT NULL AND COALESCE(p1.is_archived, false) = false AND p1.subs_status = 'active')
            OR (p2.id IS NOT NULL AND COALESCE(p2.is_archived, false) = false AND p2.subs_status = 'active')
            THEN 'active'
          WHEN (p1.id IS NOT NULL AND COALESCE(p1.is_archived, false) = false AND p1.subs_status = 'arrears')
            OR (p2.id IS NOT NULL AND COALESCE(p2.is_archived, false) = false AND p2.subs_status = 'arrears')
            THEN 'arrears'
          ELSE 'inactive'
        END AS "subsStatus"
      FROM members m
      LEFT JOIN members p1 ON p1.id = m.parent_one_id
      LEFT JOIN members p2 ON p2.id = m.parent_two_id
      WHERE COALESCE(m.is_child_member, false) = true
        AND COALESCE(m.is_archived, false) = false
    `),
  ])

  const coAdultsByBooking = new Map<number, RawAdultMember[]>()
  for (const row of extractRows<RawAdultMember>(coAdultsRes)) {
    const bId = Number(row.bookingId)
    const list = coAdultsByBooking.get(bId) || []
    if (!list.some((x) => Number(x.id) === Number(row.id))) {
      list.push(row)
    }
    coAdultsByBooking.set(bId, list)
  }

  const existingChildren = extractRows<RawChildMember>(existingChildrenRes)

  // Only load adult directory for phone/name fallback if any booking lacks a direct holder member or co-booked adult
  const needsFallbackLookup = rawSlots.some((r) => {
    const hasHolderAdult = Boolean(r.holderMemberId && !r.holderMemberIsChild)
    const hasCoAdults = (coAdultsByBooking.get(Number(r.bookingId))?.length || 0) > 0
    return !hasHolderAdult && !hasCoAdults
  })

  const adultsByPhone = new Map<string, RawAdultMember>()
  const adultsByName = new Map<string, RawAdultMember>()

  if (needsFallbackLookup) {
    const adultsRes = await payload.db.drizzle.execute(sql`
      SELECT
        id,
        member_code AS "memberCode",
        full_name AS "fullName",
        surname,
        phone,
        email,
        subs_status::text AS "subsStatus",
        handler_id AS "handlerId"
      FROM members
      WHERE COALESCE(is_child_member, false) = false
        AND COALESCE(is_archived, false) = false
      ORDER BY id ASC
    `)
    for (const a of extractRows<RawAdultMember>(adultsRes)) {
      const pTail = normalizePhoneTail(a.phone)
      if (pTail.length >= 10 && !adultsByPhone.has(pTail)) {
        adultsByPhone.set(pTail, a)
      }
      const nKey = normalizeName(a.fullName)
      if (nKey && !adultsByName.has(nKey)) {
        adultsByName.set(nKey, a)
      }
    }
  }

  return rawSlots.map((row) => {
    const bookingId = Number(row.bookingId)
    const coAdults = coAdultsByBooking.get(bookingId) || []

    let recommendedParentOne: RecommendedParent | null = null
    let recommendedParentTwo: RecommendedParent | null = null

    if (row.holderMemberId && !row.holderMemberIsChild && row.holderMemberFullName) {
      recommendedParentOne = {
        id: Number(row.holderMemberId),
        memberCode: row.holderMemberCode || null,
        fullName: row.holderMemberFullName,
        surname: row.holderMemberSurname || null,
        phone: row.holderMemberPhone || null,
        email: row.holderMemberEmail || null,
        subsStatus: normalizeSubsStatus(row.holderMemberSubsStatus),
        handlerId: row.holderMemberHandlerId ? Number(row.holderMemberHandlerId) : null,
        matchReason: 'Primary Booking Holder',
      }
    } else if (coAdults.length > 0) {
      const first = coAdults[0]
      recommendedParentOne = {
        id: Number(first.id),
        memberCode: first.memberCode || null,
        fullName: first.fullName,
        surname: first.surname || null,
        phone: first.phone || null,
        email: first.email || null,
        subsStatus: normalizeSubsStatus(first.subsStatus),
        handlerId: first.handlerId ? Number(first.handlerId) : null,
        matchReason: 'Adult Member on Booking',
      }
    } else {
      const pTail = normalizePhoneTail(row.holderPhone)
      const byPhone = pTail.length >= 10 ? adultsByPhone.get(pTail) : undefined
      const byName = adultsByName.get(normalizeName(row.holderName))
      const matched = byPhone || byName
      if (matched) {
        recommendedParentOne = {
          id: Number(matched.id),
          memberCode: matched.memberCode || null,
          fullName: matched.fullName,
          surname: matched.surname || null,
          phone: matched.phone || null,
          email: matched.email || null,
          subsStatus: normalizeSubsStatus(matched.subsStatus),
          handlerId: matched.handlerId ? Number(matched.handlerId) : null,
          matchReason: byPhone ? 'Matched Holder Phone' : 'Matched Holder Name',
        }
      }
    }

    // Recommend Parent 2 if another distinct adult member is on the same booking
    const secondAdult = coAdults.find(
      (a) => !recommendedParentOne || Number(a.id) !== recommendedParentOne.id,
    )
    if (secondAdult) {
      recommendedParentTwo = {
        id: Number(secondAdult.id),
        memberCode: secondAdult.memberCode || null,
        fullName: secondAdult.fullName,
        surname: secondAdult.surname || null,
        phone: secondAdult.phone || null,
        email: secondAdult.email || null,
        subsStatus: normalizeSubsStatus(secondAdult.subsStatus),
        handlerId: secondAdult.handlerId ? Number(secondAdult.handlerId) : null,
        matchReason: 'Co-Booked Adult Member',
      }
    }

    const { firstName: suggestedFirstName, surname: suggestedSurname } = splitSuggestedChildName(
      row.attendeeName,
      recommendedParentOne?.surname || null,
    )

    // Check for an existing Child Member that likely matches this child
    const normAttendee = normalizeName(row.attendeeName)
    const normFirst = normalizeName(suggestedFirstName)
    let existingChildCandidate: ExistingChildCandidate | null = null

    const matchedChild =
      existingChildren.find((c) => {
        const sameParent =
          recommendedParentOne &&
          (Number(c.parentOneId) === recommendedParentOne.id ||
            Number(c.parentTwoId) === recommendedParentOne.id)
        if (!sameParent) return false
        return (
          normalizeName(c.fullName) === normAttendee ||
          (normFirst.length >= 2 && normalizeName(c.firstName) === normFirst)
        )
      }) ||
      existingChildren.find((c) => normalizeName(c.fullName) === normAttendee)

    if (matchedChild) {
      existingChildCandidate = {
        id: Number(matchedChild.id),
        memberCode: matchedChild.memberCode || null,
        fullName: matchedChild.fullName,
        surname: matchedChild.surname || null,
        parentOneId: matchedChild.parentOneId ? Number(matchedChild.parentOneId) : null,
        parentOneName: matchedChild.parentOneName || null,
        subsStatus: normalizeSubsStatus(matchedChild.subsStatus),
      }
    }

    return {
      slotId: Number(row.slotId),
      bookingId,
      bookingCode: row.bookingCode,
      bookingCreatedAt:
        row.bookingCreatedAt instanceof Date
          ? row.bookingCreatedAt.toISOString()
          : String(row.bookingCreatedAt || ''),
      eventId: Number(row.eventId),
      eventName: row.eventName,
      ticketCode: row.ticketCode,
      ticketTypeName: row.ticketTypeName,
      attendeeName: row.attendeeName.trim(),
      suggestedFirstName,
      suggestedSurname,
      holderName: row.holderName,
      holderPhone: row.holderPhone,
      recommendedParentOne,
      recommendedParentTwo,
      existingChildCandidate,
    }
  })
}
