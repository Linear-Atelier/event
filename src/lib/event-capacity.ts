import type { Payload } from 'payload'
import { sql } from '@payloadcms/db-postgres/drizzle'

export interface EventCapacityState {
  maxCapacity: number | null
  bookedPax: number
  remaining: number | null
  isFull: boolean
  isNearlyFull: boolean
  pctFull: number | null
}

/**
 * Computes capacity status from an event's optional `maxCapacity` and active `bookedPax`.
 */
export function computeCapacityState(
  maxCapacity: number | null | undefined,
  bookedPax: number,
): EventCapacityState {
  const safeBooked = Math.max(0, Math.floor(Number(bookedPax) || 0))
  const safeMax =
    maxCapacity != null && Number(maxCapacity) > 0 ? Math.floor(Number(maxCapacity)) : null

  if (safeMax === null) {
    return {
      maxCapacity: null,
      bookedPax: safeBooked,
      remaining: null,
      isFull: false,
      isNearlyFull: false,
      pctFull: null,
    }
  }

  const remaining = Math.max(0, safeMax - safeBooked)
  const pctFull = Math.min(100, Math.round((safeBooked / safeMax) * 100))

  return {
    maxCapacity: safeMax,
    bookedPax: safeBooked,
    remaining,
    isFull: safeBooked >= safeMax,
    isNearlyFull: safeBooked < safeMax && pctFull >= 90,
    pctFull,
  }
}

/**
 * Returns total active booked guests (pax) for an event (`status != 'cancelled'`).
 */
export async function getEventBookedPax(payload: Payload, eventId: number): Promise<number> {
  const db = payload.db.drizzle
  const res = await db.execute(sql`
    SELECT COALESCE(SUM(total_pax), 0)::int AS "bookedPax"
    FROM bookings
    WHERE event_id = ${eventId}
      AND status != 'cancelled'
  `)
  const row = res.rows[0] as { bookedPax?: number } | undefined
  return Number(row?.bookedPax) || 0
}

/**
 * Returns a map of `phaseRowId -> tickets sold` across all active (`status != 'cancelled'`) bookings for an event.
 */
export async function getEventPhaseSoldCounts(
  payload: Payload,
  eventId: number,
): Promise<Map<string, number>> {
  const db = payload.db.drizzle
  const res = await db.execute(sql`
    SELECT bt.phase_row_id AS "phaseRowId", COUNT(*)::int AS "sold"
    FROM booking_tickets bt
    INNER JOIN bookings b ON b.id = bt.booking_id
    WHERE b.event_id = ${eventId}
      AND b.status != 'cancelled'
      AND bt.phase_row_id IS NOT NULL
    GROUP BY bt.phase_row_id
  `)
  const map = new Map<string, number>()
  for (const row of res.rows as Array<{ phaseRowId?: string; sold?: number }>) {
    if (row.phaseRowId) {
      map.set(String(row.phaseRowId), Number(row.sold) || 0)
    }
  }
  return map
}
