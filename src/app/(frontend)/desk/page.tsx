import React from 'react'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@payload-config'
import { canBookTickets, getDefaultRouteForUser, isSuperAdminUser } from '@/access/roles'
import { getServerUser } from '@/lib/auth'
import { isEventPast } from '@/lib/event-date'
import { expireStalePendingBookings, isRazorpayBookingsEnabled } from '@/lib/razorpay'
import { BookingDeskClient } from '@/components/BookingDeskClient'

export const dynamic = 'force-dynamic'

export default async function BookingDeskPage(props: {
  searchParams: Promise<{ eventId?: string }>
}) {
  const user = await getServerUser()
  if (!user) redirect('/login')
  if (!canBookTickets(user)) redirect(getDefaultRouteForUser(user))

  const sp = await props.searchParams
  const payload = await getPayload({ config })
  await expireStalePendingBookings(payload)

  const [eventsRes, razorpayEnabled] = await Promise.all([
    payload.find({
      collection: 'events',
      user,
      overrideAccess: false,
      sort: 'date',
      limit: 50,
      depth: 0,
    }),
    isRazorpayBookingsEnabled(payload),
  ])

  const now = new Date()
  const nextUpcomingEvent =
    eventsRes.docs.find((e) => !isEventPast(e.date, e.endDate, now)) ||
    eventsRes.docs[eventsRes.docs.length - 1] ||
    null

  const initialEventId = sp.eventId ? Number(sp.eventId) : nextUpcomingEvent?.id || null
  const canCreate = true

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6 lg:max-w-5xl pb-20">
      <BookingDeskClient
        events={eventsRes.docs.map((e) => ({
          id: e.id,
          code: e.code,
          name: e.name,
          date: e.date,
          endDate: e.endDate || null,
          venue: e.venue,
        }))}
        initialEventId={initialEventId}
        canCreate={canCreate}
        isSuperAdmin={isSuperAdminUser(user)}
        razorpayEnabled={razorpayEnabled}
      />
    </main>
  )
}
