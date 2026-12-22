import React from 'react'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@payload-config'
import {
  canManageFinance,
  canViewFinance,
  getDefaultRouteForUser,
} from '@/access/roles'
import { getServerUser } from '@/lib/auth'
import { isEventPast } from '@/lib/event-date'
import { fetchFinanceEventReports } from '@/lib/finance-event-report'
import { getFinancialYearForDate, parseFinancialYearCode } from '@/lib/financial-year'
import { FinanceClient, type SettlementStatus } from '@/components/FinanceClient'
import type { Event, User } from '@/payload-types'

export const dynamic = 'force-dynamic'

export default async function FinancePage(props: {
  searchParams: Promise<{ eventId?: string; fy?: string }>
}) {
  const user = await getServerUser()
  if (!user) redirect('/login')
  if (!canViewFinance(user)) redirect(getDefaultRouteForUser(user))

  const sp = await props.searchParams
  const now = new Date()
  const currentFy = getFinancialYearForDate(now)
  const requestedFy = parseFinancialYearCode(sp.fy)?.code || null
  const payload = await getPayload({ config })

  const [eventsRes, bookingsRes] = await Promise.all([
    payload.find({
      collection: 'events',
      user,
      overrideAccess: false,
      sort: '-date',
      limit: 50,
      depth: 0,
    }),
    payload.find({
      collection: 'bookings',
      user,
      overrideAccess: false,
      sort: '-createdAt',
      limit: 2000,
      depth: 1,
    }),
  ])

  const sortedAsc = [...eventsRes.docs].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  )
  const recentOrToday = [...sortedAsc]
    .reverse()
    .find((e) => new Date(e.date).getTime() <= now.getTime())
  const upcoming = sortedAsc.find((e) => !isEventPast(e.date, e.endDate, now))
  const defaultEventId = recentOrToday?.id ?? upcoming?.id ?? eventsRes.docs[0]?.id ?? null
  const initialEventId = sp.eventId ? Number(sp.eventId) : requestedFy ? null : defaultEventId

  const canConfirmReceived = canManageFinance(user)
  const canExport = canManageFinance(user)

  const eventReportsByEventId = await fetchFinanceEventReports({
    payload,
    events: eventsRes.docs.map((e) => ({
      id: e.id,
      date: e.date,
      venue: e.venue,
      maxCapacity: e.maxCapacity ?? null,
    })),
  })

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6 lg:max-w-5xl pb-20">
      <FinanceClient
        events={eventsRes.docs.map((e) => ({
          id: e.id,
          code: e.code,
          name: e.name,
          date: e.date,
          endDate: e.endDate || null,
          venue: e.venue,
          fyCode: getFinancialYearForDate(e.date).code,
        }))}
        eventReportsByEventId={eventReportsByEventId}
        currentFyCode={currentFy.code}
        initialFyCode={requestedFy}
        initialEventId={initialEventId}
        canConfirmReceived={canConfirmReceived}
        canExport={canExport}
        bookings={bookingsRes.docs.map((b) => {
          const evId = typeof b.event === 'object' ? (b.event as Event).id : b.event
          const officer =
            typeof b.collectedByOfficer === 'object' && b.collectedByOfficer !== null
              ? (b.collectedByOfficer as User).name
              : 'Unassigned'
          const settlementStatus: SettlementStatus =
            b.settlementStatus === 'received_by_treasurer' || b.treasurerVerified
              ? 'received_by_treasurer'
              : 'with_officer'

          return {
            id: b.id,
            eventId: evId,
            bookingCode: b.bookingCode,
            holderName: b.holderName,
            phone: b.phone,
            totalPax: b.totalPax,
            totalAmount: b.totalAmount,
            paidAmount:
              typeof b.paidAmount === 'number'
                ? b.paidAmount
                : b.paymentStatus === 'paid'
                  ? b.totalAmount
                  : 0,
            refundAmount: Number(b.refundAmount) || 0,
            refundMethod: b.refundMethod || 'NONE',
            paymentMode: b.paymentMode || null,
            paymentStatus: b.paymentStatus,
            status: b.status,
            officerName: officer,
            settlementStatus,
            transferReference: b.transferReference || null,
            transferredAt: b.transferredAt || null,
            receivedAt: b.treasurerVerifiedAt || null,
            createdAt: b.createdAt,
          }
        })}
      />
    </main>
  )
}
