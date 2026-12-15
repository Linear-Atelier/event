import React from 'react'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@payload-config'
import {
  canAccessAdmin,
  canBookTickets,
  canCheckIn,
  canViewEvents,
  canViewFinance,
  canViewHome,
  canViewMembers,
  getDefaultRouteForUser,
  getUserRoles,
} from '@/access/roles'
import { getServerUser } from '@/lib/auth'
import { isEventPast, isScanAllowedForEventDate } from '@/lib/event-date'
import { isRazorpayBookingsEnabled } from '@/lib/razorpay'
import { GateScannerClient } from '@/components/GateScannerClient'

export const dynamic = 'force-dynamic'

export default async function GateScanPage(props: {
  searchParams: Promise<{ eventId?: string }>
}) {
  const user = await getServerUser()
  if (!user) redirect('/login')
  if (!canCheckIn(user)) redirect(getDefaultRouteForUser(user))

  const sp = await props.searchParams
  const payload = await getPayload({ config })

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
  const canScan = true
  const isSuperAdmin = canAccessAdmin(user)
  const roles = getUserRoles(user)
  const isGateStaffOnly = roles.length === 1 && roles[0] === 'gate_staff'
  const hasBottomNav =
    canViewHome(user) ||
    canViewEvents(user) ||
    canBookTickets(user) ||
    canViewFinance(user) ||
    canViewMembers(user)

  return (
    <div className="min-h-screen w-full bg-neutral-950 text-white">
      <main className="mx-auto w-full max-w-2xl">
        <GateScannerClient
          events={eventsRes.docs.map((e) => ({
            id: e.id,
            code: e.code,
            name: e.name,
            date: e.date,
            endDate: e.endDate || null,
            venue: e.venue,
            isScanOpen: isScanAllowedForEventDate(e.date, e.endDate, now),
          }))}
          initialEventId={initialEventId}
          canScan={canScan}
          isSuperAdmin={isSuperAdmin}
          isGateStaffOnly={isGateStaffOnly}
          hasBottomNav={hasBottomNav}
          razorpayEnabled={razorpayEnabled}
        />
      </main>
    </div>
  )
}
