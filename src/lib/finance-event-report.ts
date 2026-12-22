import { sql } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'

export interface TicketTypeBreakdownRow {
  ticketTypeName: string
  category: 'Member' | 'Child Member' | 'Non-Member'
  ticketsSold: number
  paxCount: number
  checkedInPax: number
  revenue: number
}

export interface PhaseBreakdownRow {
  phaseName: string
  ticketsSold: number
  paxCount: number
  revenue: number
}

export interface AgeBuckets {
  under15: number
  age15to25: number
  age26to40: number
  age41to60: number
  age60plus: number
  knownDobCount: number
}

export interface MemberDemographics {
  adultMembers: number
  youthMembers: number
  childMembers: number
  nonMemberGuests: number
}

export interface EventDemographicReport {
  eventId: number
  venue: string
  maxCapacity: number | null
  confirmedBookings: number
  payAtDoorBookings: number
  cancelledBookings: number
  complimentaryPax: number
  totalPax: number
  checkedInPax: number
  tablesAssigned: number
  tablesRevenue: number
  ticketTypes: TicketTypeBreakdownRow[]
  phases: PhaseBreakdownRow[]
  demographics: MemberDemographics
  ageBuckets: AgeBuckets
}

function extractRows<T>(res: unknown): T[] {
  return ((res as { rows?: T[] })?.rows || []) as T[]
}

function computeAgeAtDate(dobStr: string | Date, refDate: Date): number | null {
  const dob = dobStr instanceof Date ? dobStr : new Date(dobStr)
  if (Number.isNaN(dob.getTime())) return null
  let age = refDate.getFullYear() - dob.getFullYear()
  const monthDiff = refDate.getMonth() - dob.getMonth()
  if (monthDiff < 0 || (monthDiff === 0 && refDate.getDate() < dob.getDate())) {
    age -= 1
  }
  return age >= 0 && age <= 120 ? age : null
}

export async function fetchFinanceEventReports(params: {
  payload: Payload
  events: Array<{
    id: number
    date: string
    venue: string
    maxCapacity?: number | null
  }>
}): Promise<Record<number, EventDemographicReport>> {
  const { payload, events } = params
  if (events.length === 0) return {}

  const eventMap = new Map(events.map((e) => [Number(e.id), e]))
  const eventIds = events.map((e) => Number(e.id))
  const eventIdList = sql.join(
    eventIds.map((id) => sql`${id}`),
    sql`, `,
  )

  const [bookingStatsRes, ticketBreakdownRes, phaseBreakdownRes, tablesRes, slotsDemoRes] =
    await Promise.all([
      payload.db.drizzle.execute(sql`
        SELECT
          b.event_id AS "eventId",
          COUNT(*) FILTER (WHERE b.status::text = 'confirmed')::int AS "confirmedBookings",
          COUNT(*) FILTER (WHERE b.status::text = 'pay_at_door')::int AS "payAtDoorBookings",
          COUNT(*) FILTER (WHERE b.status::text = 'cancelled')::int AS "cancelledBookings",
          COALESCE(SUM(b.total_pax) FILTER (WHERE b.status::text IN ('confirmed', 'pay_at_door')), 0)::int AS "totalPax",
          COALESCE(SUM(b.total_pax) FILTER (WHERE b.status::text IN ('confirmed', 'pay_at_door') AND b.payment_mode::text = 'COMPLIMENTARY'), 0)::int AS "complimentaryPax"
        FROM bookings b
        WHERE b.event_id IN (${eventIdList})
        GROUP BY b.event_id
      `),
      payload.db.drizzle.execute(sql`
        SELECT
          b.event_id AS "eventId",
          COALESCE(NULLIF(TRIM(bt.ticket_type_name), ''), 'Ticket') AS "ticketTypeName",
          COALESCE(tt.member_only, false) AS "memberOnly",
          COALESCE(tt.child_only, false) AS "childOnly",
          COUNT(DISTINCT bt.id)::int AS "ticketsSold",
          COALESCE(SUM(bt.pax_count), 0)::int AS "paxCount",
          COALESCE(SUM(CASE WHEN b.payment_mode::text = 'COMPLIMENTARY' THEN 0 ELSE bt.unit_price END), 0)::numeric AS "revenue"
        FROM booking_tickets bt
        INNER JOIN bookings b ON b.id = bt.booking_id
        LEFT JOIN ticket_types tt ON tt.name = bt.ticket_type_name
        WHERE b.event_id IN (${eventIdList})
          AND b.status::text IN ('confirmed', 'pay_at_door')
        GROUP BY b.event_id, COALESCE(NULLIF(TRIM(bt.ticket_type_name), ''), 'Ticket'), COALESCE(tt.member_only, false), COALESCE(tt.child_only, false)
        ORDER BY "paxCount" DESC, "ticketTypeName" ASC
      `),
      payload.db.drizzle.execute(sql`
        SELECT
          b.event_id AS "eventId",
          COALESCE(NULLIF(TRIM(bt.phase_name), ''), 'Standard') AS "phaseName",
          COUNT(DISTINCT bt.id)::int AS "ticketsSold",
          COALESCE(SUM(bt.pax_count), 0)::int AS "paxCount",
          COALESCE(SUM(CASE WHEN b.payment_mode::text = 'COMPLIMENTARY' THEN 0 ELSE bt.unit_price END), 0)::numeric AS "revenue"
        FROM booking_tickets bt
        INNER JOIN bookings b ON b.id = bt.booking_id
        WHERE b.event_id IN (${eventIdList})
          AND b.status::text IN ('confirmed', 'pay_at_door')
        GROUP BY b.event_id, COALESCE(NULLIF(TRIM(bt.phase_name), ''), 'Standard')
        ORDER BY "paxCount" DESC
      `),
      payload.db.drizzle.execute(sql`
        SELECT
          b.event_id AS "eventId",
          COUNT(btbl.id)::int AS "tablesAssigned",
          COALESCE(SUM(CASE WHEN b.payment_mode::text = 'COMPLIMENTARY' THEN 0 ELSE COALESCE(btbl.price, 0) END), 0)::numeric AS "tablesRevenue"
        FROM booking_tables btbl
        INNER JOIN bookings b ON b.id = btbl.booking_id
        WHERE b.event_id IN (${eventIdList})
          AND b.status::text IN ('confirmed', 'pay_at_door')
        GROUP BY b.event_id
      `),
      payload.db.drizzle.execute(sql`
        SELECT
          b.event_id AS "eventId",
          COALESCE(NULLIF(TRIM(bt.ticket_type_name), ''), 'Ticket') AS "ticketTypeName",
          (s.checked_in_at IS NOT NULL) AS "checkedIn",
          (s.member_id IS NOT NULL) AS "hasMember",
          COALESCE(m.youth, false) AS "isYouth",
          COALESCE(m.is_child_member, false) AS "isChildMember",
          COALESCE(tt.member_only, false) AS "ticketMemberOnly",
          COALESCE(tt.child_only, false) AS "ticketChildOnly",
          m.dob AS "dob"
        FROM ticket_checkin_slots s
        INNER JOIN booking_tickets bt ON bt.id = s.booking_ticket_id
        INNER JOIN bookings b ON b.id = s.booking_id
        LEFT JOIN members m ON m.id = s.member_id
        LEFT JOIN ticket_types tt ON tt.name = bt.ticket_type_name
        WHERE b.event_id IN (${eventIdList})
          AND b.status::text IN ('confirmed', 'pay_at_door')
      `),
    ])

  const reports: Record<number, EventDemographicReport> = {}
  for (const ev of events) {
    reports[Number(ev.id)] = {
      eventId: Number(ev.id),
      venue: ev.venue,
      maxCapacity: ev.maxCapacity ?? null,
      confirmedBookings: 0,
      payAtDoorBookings: 0,
      cancelledBookings: 0,
      complimentaryPax: 0,
      totalPax: 0,
      checkedInPax: 0,
      tablesAssigned: 0,
      tablesRevenue: 0,
      ticketTypes: [],
      phases: [],
      demographics: {
        adultMembers: 0,
        youthMembers: 0,
        childMembers: 0,
        nonMemberGuests: 0,
      },
      ageBuckets: {
        under15: 0,
        age15to25: 0,
        age26to40: 0,
        age41to60: 0,
        age60plus: 0,
        knownDobCount: 0,
      },
    }
  }

  for (const row of extractRows<{
    eventId: number
    confirmedBookings: number
    payAtDoorBookings: number
    cancelledBookings: number
    totalPax: number
    complimentaryPax: number
  }>(bookingStatsRes)) {
    const r = reports[Number(row.eventId)]
    if (!r) continue
    r.confirmedBookings = Number(row.confirmedBookings) || 0
    r.payAtDoorBookings = Number(row.payAtDoorBookings) || 0
    r.cancelledBookings = Number(row.cancelledBookings) || 0
    r.totalPax = Number(row.totalPax) || 0
    r.complimentaryPax = Number(row.complimentaryPax) || 0
  }

  for (const row of extractRows<{
    eventId: number
    tablesAssigned: number
    tablesRevenue: string | number
  }>(tablesRes)) {
    const r = reports[Number(row.eventId)]
    if (!r) continue
    r.tablesAssigned = Number(row.tablesAssigned) || 0
    r.tablesRevenue = Number(row.tablesRevenue) || 0
  }

  for (const row of extractRows<{
    eventId: number
    phaseName: string
    ticketsSold: number
    paxCount: number
    revenue: string | number
  }>(phaseBreakdownRes)) {
    const r = reports[Number(row.eventId)]
    if (!r) continue
    r.phases.push({
      phaseName: row.phaseName,
      ticketsSold: Number(row.ticketsSold) || 0,
      paxCount: Number(row.paxCount) || 0,
      revenue: Number(row.revenue) || 0,
    })
  }

  // Track checked-in pax per (eventId, ticketTypeName) and demographics from slots
  const checkedInByEventAndType = new Map<string, number>()

  for (const slot of extractRows<{
    eventId: number
    ticketTypeName: string
    checkedIn: boolean
    hasMember: boolean
    isYouth: boolean
    isChildMember: boolean
    ticketMemberOnly: boolean
    ticketChildOnly: boolean
    dob: string | Date | null
  }>(slotsDemoRes)) {
    const evId = Number(slot.eventId)
    const r = reports[evId]
    if (!r) continue

    if (slot.checkedIn) {
      r.checkedInPax += 1
      const key = `${evId}::${slot.ticketTypeName}`
      checkedInByEventAndType.set(key, (checkedInByEventAndType.get(key) || 0) + 1)
    }

    if (slot.isChildMember || (slot.ticketMemberOnly && slot.ticketChildOnly)) {
      r.demographics.childMembers += 1
    } else if (slot.hasMember) {
      if (slot.isYouth) r.demographics.youthMembers += 1
      else r.demographics.adultMembers += 1
    } else {
      r.demographics.nonMemberGuests += 1
    }

    if (slot.dob) {
      const evMeta = eventMap.get(evId)
      const refDate = evMeta?.date ? new Date(evMeta.date) : new Date()
      const age = computeAgeAtDate(slot.dob, Number.isNaN(refDate.getTime()) ? new Date() : refDate)
      if (age !== null) {
        r.ageBuckets.knownDobCount += 1
        if (age < 15) r.ageBuckets.under15 += 1
        else if (age <= 25) r.ageBuckets.age15to25 += 1
        else if (age <= 40) r.ageBuckets.age26to40 += 1
        else if (age <= 60) r.ageBuckets.age41to60 += 1
        else r.ageBuckets.age60plus += 1
      }
    }
  }

  for (const row of extractRows<{
    eventId: number
    ticketTypeName: string
    memberOnly: boolean
    childOnly: boolean
    ticketsSold: number
    paxCount: number
    revenue: string | number
  }>(ticketBreakdownRes)) {
    const evId = Number(row.eventId)
    const r = reports[evId]
    if (!r) continue
    const category: TicketTypeBreakdownRow['category'] =
      row.memberOnly && row.childOnly
        ? 'Child Member'
        : row.memberOnly
          ? 'Member'
          : 'Non-Member'
    r.ticketTypes.push({
      ticketTypeName: row.ticketTypeName,
      category,
      ticketsSold: Number(row.ticketsSold) || 0,
      paxCount: Number(row.paxCount) || 0,
      checkedInPax: checkedInByEventAndType.get(`${evId}::${row.ticketTypeName}`) || 0,
      revenue: Number(row.revenue) || 0,
    })
  }

  return reports
}
