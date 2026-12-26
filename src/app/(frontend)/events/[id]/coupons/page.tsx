import React from 'react'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import { sql } from '@payloadcms/db-postgres/drizzle'
import config from '@payload-config'
import { canViewEvents, getDefaultRouteForUser } from '@/access/roles'
import { getServerUser } from '@/lib/auth'
import { CouponGeneratorClient, type CouponGuestItem } from '@/components/CouponGeneratorClient'

export const dynamic = 'force-dynamic'

export default async function EventCouponsPage(props: {
  params: Promise<{ id: string }>
}) {
  const user = await getServerUser()
  if (!user) redirect('/login')
  if (!canViewEvents(user)) redirect(getDefaultRouteForUser(user))

  const { id } = await props.params
  const eventId = Number(id)
  if (!eventId || Number.isNaN(eventId)) notFound()

  const payload = await getPayload({ config })

  let event
  try {
    event = await payload.findByID({
      collection: 'events',
      id: eventId,
      user,
      overrideAccess: false,
      depth: 0,
    })
  } catch {
    notFound()
  }

  if (!event) notFound()

  const guestsRes = await payload.db.drizzle.execute(sql`
    SELECT
      COALESCE(
        NULLIF(TRIM(s.attendee_name), ''),
        NULLIF(TRIM(SPLIT_PART(s.label, ' — ', 1)), ''),
        b.holder_name
      ) AS "name",
      b.booking_code AS "bookingCode",
      bt.ticket_code AS "ticketCode",
      COALESCE(bt.ticket_type_name, '') AS "ticketTypeName",
      COALESCE(
        (
          SELECT STRING_AGG(btbl.table_label, ', ' ORDER BY btbl.table_label)
          FROM booking_tables btbl
          WHERE btbl.booking_id = b.id
        ),
        ''
      ) AS "tablesSummary"
    FROM ticket_checkin_slots s
    INNER JOIN booking_tickets bt ON bt.id = s.booking_ticket_id
    INNER JOIN bookings b ON b.id = s.booking_id
    WHERE b.event_id = ${eventId}
      AND b.status::text IN ('confirmed', 'pay_at_door')
    ORDER BY b.booking_code ASC, bt.ticket_code ASC, s.slot_index ASC
  `)

  const guests: CouponGuestItem[] = (
    (guestsRes.rows || []) as Array<{
      name?: string | null
      bookingCode?: string | null
      ticketCode?: string | null
      ticketTypeName?: string | null
      tablesSummary?: string | null
    }>
  ).map((row) => ({
    name: String(row.name || '').trim(),
    bookingCode: String(row.bookingCode || '').trim(),
    ticketCode: String(row.ticketCode || '').trim(),
    ticketTypeName: String(row.ticketTypeName || '').trim(),
    tablesSummary: String(row.tablesSummary || '').trim(),
  }))

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6 lg:max-w-5xl pb-24 print:max-w-none print:p-0">
      <CouponGeneratorClient
        event={{
          id: Number(event.id),
          code: event.code,
          name: event.name,
          date: event.date,
          venue: event.venue,
          maxCapacity: event.maxCapacity ?? null,
          color: event.color || 'sky',
          bookedPax: guests.length,
        }}
        guests={guests}
      />
    </main>
  )
}
