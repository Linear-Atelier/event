'use client'

import React, { useMemo, useState } from 'react'
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  Info,
  Printer,
  RotateCcw,
  X,
} from 'lucide-react'
import { isEventPast } from '@/lib/event-date'
import type { EventDemographicReport } from '@/lib/finance-event-report'
import { getAdjacentFinancialYear } from '@/lib/financial-year'
import {
  Button,
  Card,
  FieldLabel,
  SegmentedTabs,
  SelectInput,
  StatGrid,
  StatusBadge,
} from '@/components/ui/primitives'

export type SettlementStatus = 'with_officer' | 'received_by_treasurer'

interface FinanceEvent {
  id: number
  code: string
  name: string
  date: string
  endDate?: string | null
  venue?: string
  fyCode: string
}

interface FinanceBooking {
  id: number
  eventId: number
  bookingCode: string
  holderName: string
  phone: string
  totalPax: number
  totalAmount: number
  paidAmount?: number
  refundAmount?: number
  refundMethod?: string | null
  paymentMode: string | null
  paymentStatus: string
  status: string
  officerName: string
  settlementStatus: SettlementStatus
  transferReference?: string | null
  transferredAt?: string | null
  receivedAt?: string | null
  createdAt: string
}

function getNetBookingAmount(b: FinanceBooking): number {
  if (b.status === 'cancelled') {
    const paid = typeof b.paidAmount === 'number' ? b.paidAmount : 0
    const refunded = Number(b.refundAmount) || 0
    return Math.max(0, paid - refunded)
  }
  return b.totalAmount
}

interface FinanceClientProps {
  events: FinanceEvent[]
  eventReportsByEventId?: Record<number, EventDemographicReport>
  currentFyCode: string
  initialFyCode?: string | null
  initialEventId: number | null
  canConfirmReceived: boolean
  canExport?: boolean
  bookings: FinanceBooking[]
}

export function FinanceClient({
  events,
  eventReportsByEventId = {},
  currentFyCode,
  initialFyCode,
  initialEventId,
  canConfirmReceived,
  canExport = false,
  bookings: initialBookings,
}: FinanceClientProps) {
  const prevFyCode = useMemo(
    () => getAdjacentFinancialYear(currentFyCode, -1).code,
    [currentFyCode],
  )
  const nextFyCode = useMemo(
    () => getAdjacentFinancialYear(currentFyCode, 1).code,
    [currentFyCode],
  )
  const fyTabs = useMemo(
    () => [prevFyCode, currentFyCode, nextFyCode] as const,
    [prevFyCode, currentFyCode, nextFyCode],
  )

  const initialEventObj = initialEventId
    ? events.find((e) => e.id === initialEventId) || null
    : null
  const defaultFy =
    initialEventObj && fyTabs.includes(initialEventObj.fyCode)
      ? initialEventObj.fyCode
      : initialFyCode && fyTabs.includes(initialFyCode)
        ? initialFyCode
        : currentFyCode

  const [selectedFy, setSelectedFy] = useState<string>(defaultFy)
  const [selectedEventValue, setSelectedEventValue] = useState<string>(
    initialEventObj ? String(initialEventObj.id) : 'all',
  )
  const [bookings, setBookings] = useState<FinanceBooking[]>(initialBookings)
  const [submittingOfficer, setSubmittingOfficer] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const eventFyById = useMemo(
    () => new Map(events.map((e) => [e.id, e.fyCode])),
    [events],
  )

  const eventsInSelectedFy = useMemo(
    () => events.filter((e) => e.fyCode === selectedFy),
    [events, selectedFy],
  )

  const isEventScope = selectedEventValue !== 'all'
  const selectedFyCode = isEventScope ? null : selectedFy
  const canActOnHandover = canConfirmReceived && isEventScope

  function handleSelectFy(nextFy: string) {
    setSelectedFy(nextFy)
    setMessage(null)
    const fyEvents = events.filter((e) => e.fyCode === nextFy)
    if (fyEvents.length === 0) {
      setSelectedEventValue('all')
      return
    }
    const now = new Date()
    const sortedAsc = [...fyEvents].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
    )
    const recentOrToday = [...sortedAsc]
      .reverse()
      .find((e) => new Date(e.date).getTime() <= now.getTime())
    const upcoming = sortedAsc.find((e) => !isEventPast(e.date, e.endDate, now))
    const picked = recentOrToday ?? upcoming ?? fyEvents[0]
    setSelectedEventValue(picked ? String(picked.id) : 'all')
  }

  const scopedBookings = useMemo(
    () =>
      bookings.filter((b) => {
        if (b.status === 'pending_payment') return false
        if (!isEventScope) {
          return eventFyById.get(b.eventId) === selectedFy
        }
        return String(b.eventId) === selectedEventValue
      }),
    [bookings, isEventScope, selectedFy, selectedEventValue, eventFyById],
  )

  const doorDueTotals = useMemo(() => {
    const doorBookings = scopedBookings.filter((b) => b.status === 'pay_at_door')
    return {
      doorCount: doorBookings.length,
      doorDue: doorBookings.reduce((sum, b) => sum + b.totalAmount, 0),
    }
  }, [scopedBookings])

  const activeBookings = useMemo(
    () =>
      scopedBookings.filter(
        (b) =>
          b.status !== 'pay_at_door' &&
          b.paymentStatus !== 'pending' &&
          (b.status !== 'cancelled' || getNetBookingAmount(b) > 0),
      ),
    [scopedBookings],
  )

  const totals = useMemo(() => {
    let gross = 0
    let refunded = 0
    let activeCount = 0
    let received = 0
    let withOfficer = 0
    let withOfficerCount = 0
    let receivedCount = 0

    for (const b of scopedBookings) {
      refunded += Number(b.refundAmount) || 0
    }

    for (const b of activeBookings) {
      const amt = getNetBookingAmount(b)
      if (b.status !== 'cancelled') activeCount += 1
      gross += amt
      if (b.settlementStatus === 'received_by_treasurer') {
        received += amt
        receivedCount += 1
      } else {
        withOfficer += amt
        withOfficerCount += 1
      }
    }
    return {
      count: activeCount,
      gross,
      refunded,
      received,
      withOfficer,
      withOfficerCount,
      receivedCount,
    }
  }, [activeBookings, scopedBookings])

  const officerRows = useMemo(() => {
    const map = new Map<
      string,
      {
        officerName: string
        bookingCount: number
        razorpayAmount: number
        cashAmount: number
        upiAmount: number
        totalAmount: number
        receivedAmount: number
        withOfficerAmount: number
        pendingBookingIds: number[]
        receivedOfflineBookingIds: number[]
      }
    >()

    for (const b of activeBookings) {
      const key = b.officerName || 'Unassigned'
      const curr = map.get(key) || {
        officerName: key,
        bookingCount: 0,
        razorpayAmount: 0,
        cashAmount: 0,
        upiAmount: 0,
        totalAmount: 0,
        receivedAmount: 0,
        withOfficerAmount: 0,
        pendingBookingIds: [],
        receivedOfflineBookingIds: [],
      }
      const amt = getNetBookingAmount(b)
      if (b.status !== 'cancelled') curr.bookingCount += 1
      curr.totalAmount += amt
      if (b.paymentMode === 'RAZORPAY') curr.razorpayAmount += amt
      else if (b.paymentMode === 'CASH') curr.cashAmount += amt
      else if (b.paymentMode === 'OFFICER_UPI') curr.upiAmount += amt

      if (b.settlementStatus === 'received_by_treasurer') {
        curr.receivedAmount += amt
        if (b.paymentMode !== 'RAZORPAY') {
          curr.receivedOfflineBookingIds.push(b.id)
        }
      } else {
        curr.withOfficerAmount += amt
        curr.pendingBookingIds.push(b.id)
      }

      map.set(key, curr)
    }

    return Array.from(map.values()).sort((a, b) => {
      if (b.withOfficerAmount !== a.withOfficerAmount) {
        return b.withOfficerAmount - a.withOfficerAmount
      }
      return b.totalAmount - a.totalAmount
    })
  }, [activeBookings])

  const modeRows = useMemo(() => {
    const map = new Map<
      string,
      {
        paymentMode: string
        bookingCount: number
        totalPax: number
        totalAmount: number
        receivedAmount: number
      }
    >()
    for (const b of activeBookings) {
      if (!b.paymentMode) continue
      const curr = map.get(b.paymentMode) || {
        paymentMode: b.paymentMode,
        bookingCount: 0,
        totalPax: 0,
        totalAmount: 0,
        receivedAmount: 0,
      }
      const amt = getNetBookingAmount(b)
      if (b.status !== 'cancelled') {
        curr.bookingCount += 1
        curr.totalPax += b.totalPax
      }
      curr.totalAmount += amt
      if (b.settlementStatus === 'received_by_treasurer') {
        curr.receivedAmount += amt
      }
      map.set(b.paymentMode, curr)
    }
    return Array.from(map.values()).sort((a, b) => a.paymentMode.localeCompare(b.paymentMode))
  }, [activeBookings])

  const fyEventSummaryRows = useMemo(() => {
    if (!selectedFyCode) return []
    return eventsInSelectedFy.map((ev) => {
      const evActive = activeBookings.filter((b) => b.eventId === ev.id)
      let bookingCount = 0
      let netRevenue = 0
      let toTransfer = 0
      let received = 0
      let pendingCount = 0

      for (const b of evActive) {
        const amt = getNetBookingAmount(b)
        if (b.status !== 'cancelled') bookingCount += 1
        netRevenue += amt
        if (b.settlementStatus === 'received_by_treasurer') {
          received += amt
        } else {
          toTransfer += amt
          pendingCount += 1
        }
      }

      const upcoming = !isEventPast(ev.date, ev.endDate)
      const status: 'upcoming' | 'no_sales' | 'pending' | 'balanced' = upcoming
        ? 'upcoming'
        : evActive.length === 0
          ? 'no_sales'
          : pendingCount > 0
            ? 'pending'
            : 'balanced'

      return {
        event: ev,
        bookingCount,
        netRevenue,
        toTransfer,
        received,
        status,
      }
    })
  }, [selectedFyCode, eventsInSelectedFy, activeBookings])

  async function runOfficerReconcile(
    officerName: string,
    ids: number[],
    amount: number,
    action: 'confirm_received' | 'reset_with_officer',
  ) {
    if (ids.length === 0 || !isEventScope) return
    const eventId = Number(selectedEventValue)
    if (!Number.isInteger(eventId) || eventId <= 0) return

    setSubmittingOfficer(officerName)
    setMessage(null)
    try {
      const res = await fetch('/api/finance/handover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          eventId,
          bookingIds: ids,
          action,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setMessage(data.error || 'Reconciliation update failed')
        return
      }

      const nowIso = data.timestamp || new Date().toISOString()
      setBookings((prev) =>
        prev.map((b) => {
          if (!ids.includes(b.id)) return b
          if (action === 'confirm_received') {
            return {
              ...b,
              settlementStatus: 'received_by_treasurer',
              receivedAt: nowIso,
            }
          }
          return {
            ...b,
            settlementStatus: 'with_officer',
            receivedAt: null,
          }
        }),
      )

      setMessage(
        action === 'confirm_received'
          ? `Marked ₹${amount.toLocaleString('en-IN')} from ${officerName} as Received / Balanced.`
          : `Reverted ${officerName}'s Cash/UPI balance back to With Officer.`,
      )
    } finally {
      setSubmittingOfficer(null)
    }
  }

  const exportHref = !isEventScope
    ? `/api/finance/export?fy=${encodeURIComponent(selectedFy)}`
    : `/api/finance/export?eventId=${encodeURIComponent(selectedEventValue)}`

  async function handleExportExcel() {
    if (exporting) return
    setExporting(true)
    setMessage(null)
    try {
      const res = await fetch(exportHref, { credentials: 'include' })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        setMessage(data?.error || 'Failed to export Excel file.')
        return
      }
      const blob = await res.blob()
      const disposition = res.headers.get('Content-Disposition') || ''
      const match = disposition.match(/filename="?([^"]+)"?/i)
      const fallbackName = `aiaia-finance-${isEventScope ? `event-${selectedEventValue}` : selectedFy}.xlsx`
      const fileName = match?.[1] || fallbackName

      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch {
      setMessage('Network error while exporting Excel file.')
    } finally {
      setExporting(false)
    }
  }

  const selectedEventObj = useMemo(
    () => (isEventScope ? events.find((e) => String(e.id) === selectedEventValue) || null : null),
    [events, isEventScope, selectedEventValue],
  )

  const activePrintReport = useMemo<EventDemographicReport | null>(() => {
    if (isEventScope) {
      const evId = Number(selectedEventValue)
      return eventReportsByEventId[evId] || null
    }
    const fyReports = eventsInSelectedFy
      .map((e) => eventReportsByEventId[e.id])
      .filter((r): r is EventDemographicReport => Boolean(r))
    if (fyReports.length === 0) return null

    const ticketMap = new Map<string, EventDemographicReport['ticketTypes'][number]>()
    const phaseMap = new Map<string, EventDemographicReport['phases'][number]>()
    const agg: EventDemographicReport = {
      eventId: 0,
      venue: `${fyReports.length} ${fyReports.length === 1 ? 'event' : 'events'} in ${selectedFy}`,
      maxCapacity: null,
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

    for (const r of fyReports) {
      agg.confirmedBookings += r.confirmedBookings
      agg.payAtDoorBookings += r.payAtDoorBookings
      agg.cancelledBookings += r.cancelledBookings
      agg.complimentaryPax += r.complimentaryPax
      agg.totalPax += r.totalPax
      agg.checkedInPax += r.checkedInPax
      agg.tablesAssigned += r.tablesAssigned
      agg.tablesRevenue += r.tablesRevenue
      agg.demographics.adultMembers += r.demographics.adultMembers
      agg.demographics.youthMembers += r.demographics.youthMembers
      agg.demographics.childMembers += r.demographics.childMembers
      agg.demographics.nonMemberGuests += r.demographics.nonMemberGuests
      agg.ageBuckets.under15 += r.ageBuckets.under15
      agg.ageBuckets.age15to25 += r.ageBuckets.age15to25
      agg.ageBuckets.age26to40 += r.ageBuckets.age26to40
      agg.ageBuckets.age41to60 += r.ageBuckets.age41to60
      agg.ageBuckets.age60plus += r.ageBuckets.age60plus
      agg.ageBuckets.knownDobCount += r.ageBuckets.knownDobCount

      for (const tt of r.ticketTypes) {
        const key = `${tt.ticketTypeName}::${tt.category}`
        const cur = ticketMap.get(key)
        if (cur) {
          cur.ticketsSold += tt.ticketsSold
          cur.paxCount += tt.paxCount
          cur.checkedInPax += tt.checkedInPax
          cur.revenue += tt.revenue
        } else {
          ticketMap.set(key, { ...tt })
        }
      }
      for (const ph of r.phases) {
        const cur = phaseMap.get(ph.phaseName)
        if (cur) {
          cur.ticketsSold += ph.ticketsSold
          cur.paxCount += ph.paxCount
          cur.revenue += ph.revenue
        } else {
          phaseMap.set(ph.phaseName, { ...ph })
        }
      }
    }

    agg.ticketTypes = Array.from(ticketMap.values()).sort((a, b) => b.paxCount - a.paxCount)
    agg.phases = Array.from(phaseMap.values()).sort((a, b) => b.paxCount - a.paxCount)
    return agg
  }, [isEventScope, selectedEventValue, eventReportsByEventId, eventsInSelectedFy, selectedFy])

  return (
    <div className="space-y-5">
      {/* Print-Only Report Header */}
      <div className="hidden border-b border-neutral-300 pb-3 print:block">
        <div className="text-xs font-bold uppercase tracking-wider text-neutral-500">
          AIAIA Cochin Branch · Financial Summary
        </div>
        <h1 className="mt-0.5 text-xl font-extrabold tracking-tight text-neutral-950">
          {selectedEventObj
            ? `${selectedEventObj.code} — ${selectedEventObj.name}`
            : `${selectedFy} · All Events`}
        </h1>
        <div className="mt-0.5 text-xs font-medium text-neutral-600">
          {selectedEventObj ? `${selectedFy} · ` : 'Financial Year Records · '}
          Printed{' '}
          {new Date().toLocaleDateString('en-IN', {
            timeZone: 'Asia/Kolkata',
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </div>
      </div>

      {/* Financial Year Tabs (Previous / Current / Next) + Event Selector */}
      <div className="no-print space-y-3">
        <SegmentedTabs
          value={selectedFy}
          onChange={handleSelectFy}
          items={[
            { key: prevFyCode, label: prevFyCode },
            { key: currentFyCode, label: currentFyCode },
            { key: nextFyCode, label: nextFyCode },
          ]}
        />
        <div className='grid grid-cols-1 md:grid-cols-2 gap-3 justify-between items-end'>
          <div>
            <FieldLabel htmlFor="finance-scope">Event ({selectedFy})</FieldLabel>
            <SelectInput
              id="finance-scope"
              value={selectedEventValue}
              onChange={(e) => {
                setSelectedEventValue(e.target.value)
                setMessage(null)
              }}
            >
              {eventsInSelectedFy.map((ev) => (
                <option key={ev.id} value={String(ev.id)}>
                  {ev.code} — {ev.name}
                </option>
              ))}
              <option value="all">All {selectedFy} Events (View only)</option>
            </SelectInput>
          </div>

          {canExport && (
            <div className="no-print flex gap-3">
              <Button
                type="button"
                variant="secondary"
                onClick={() => window.print()}
                className='flex-1'
              >
                <Printer className="h-4 w-4" />
                Print / PDF
              </Button>
              <Button
                type="button"
                variant="success"
                loading={exporting}
                onClick={handleExportExcel}
                className='flex-1'
              >
                {!exporting && <Download className="h-4 w-4" />}
                {exporting ? 'Exporting…' : 'Export Excel'}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Summary Metrics */}
      <StatGrid
        items={[
          {
            label: 'Net Revenue',
            value: `₹${totals.gross.toLocaleString('en-IN')}`,
            sub: `${totals.count} paid${totals.refunded > 0 ? ` · ₹${totals.refunded.toLocaleString('en-IN')} ref` : ''
              }`,
          },
          {
            label: 'To Transfer',
            value: `₹${totals.withOfficer.toLocaleString('en-IN')}`,
            sub: `${totals.withOfficerCount} pending`,
            tone: totals.withOfficer > 0 ? 'amber' : 'default',
          },
          {
            label: 'Received',
            value: `₹${totals.received.toLocaleString('en-IN')}`,
            sub: `${totals.receivedCount} balanced`,
            tone: 'emerald',
          },
          {
            label: 'Pay at Door',
            value: `₹${doorDueTotals.doorDue.toLocaleString('en-IN')}`,
            sub:
              doorDueTotals.doorCount > 0
                ? `${doorDueTotals.doorCount} due at gate`
                : 'None pending',
            tone: doorDueTotals.doorDue > 0 ? 'amber' : 'default',
          },
        ]}
      />

      {/* FY Read-Only Banner & Per-Event Summary */}
      {!isEventScope && selectedFyCode && (
        <div className="space-y-4">
          <div className="no-print flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-semibold text-sky-950">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
            <span>
              Viewing {selectedFyCode} records (read-only). Select an event below or from the
              dropdown to mark officer handovers as received.
            </span>
          </div>

          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-neutral-950">
                {selectedFyCode} Events Summary
              </h2>
              <span className="no-print text-xs font-semibold text-neutral-600">
                Tap an event to reconcile
              </span>
            </div>

            {fyEventSummaryRows.length === 0 ? (
              <p className="mt-3 py-4 text-sm text-neutral-600">
                No events recorded in {selectedFyCode}.
              </p>
            ) : (
              <div className="mt-3.5 divide-y divide-neutral-200">
                {fyEventSummaryRows.map((row) => (
                  <button
                    key={row.event.id}
                    type="button"
                    onClick={() => {
                      setSelectedEventValue(String(row.event.id))
                      setMessage(null)
                    }}
                    className="flex w-full items-center justify-between gap-3 py-3 text-left transition hover:bg-neutral-50"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-extrabold text-neutral-950">
                          {row.event.code} — {row.event.name}
                        </span>
                        {row.status === 'upcoming' ? (
                          <StatusBadge tone="sky" className='no-print'>Upcoming</StatusBadge>
                        ) : row.status === 'no_sales' ? (
                          <StatusBadge tone="neutral" className='no-print'>No Sales</StatusBadge>
                        ) : row.status === 'balanced' ? (
                          <StatusBadge tone="emerald" className='no-print'>Balanced</StatusBadge>
                        ) : (
                          <StatusBadge tone="amber" className='no-print'>Pending</StatusBadge>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs font-medium text-neutral-600 tabular-nums">
                        {row.bookingCount} paid {row.bookingCount === 1 ? 'booking' : 'bookings'}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5 text-right tabular-nums">
                      <div>
                        <div className="text-base font-extrabold text-neutral-950">
                          ₹{row.netRevenue.toLocaleString('en-IN')}
                        </div>
                        <div className="text-xs font-bold">
                          <span className="text-emerald-700">
                            ₹{row.received.toLocaleString('en-IN')} received
                          </span>
                          {row.toTransfer > 0 && (
                            <span className="text-amber-700">
                              {' '}
                              · ₹{row.toTransfer.toLocaleString('en-IN')} pending
                            </span>
                          )}
                        </div>
                      </div>
                      <ChevronRight className="no-print h-4 w-4 shrink-0 text-neutral-400" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {message && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-950">
          <span>{message}</span>
          <button
            type="button"
            onClick={() => setMessage(null)}
            aria-label="Dismiss message"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-emerald-800 hover:bg-emerald-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Officer Reconciliation & Payment Modes */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2 md:rounded-2xl md:border md:border-neutral-200 md:bg-white">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 md:mb-0 md:p-4">
            <h2 className="text-base font-extrabold text-neutral-950">
              Officer-Wise Cash &amp; UPI Reconciliation
            </h2>
            <span className="text-xs font-semibold text-neutral-600">
              {officerRows.filter((o) => o.pendingBookingIds.length > 0).length} pending handover
            </span>
          </div>

          {/* Mobile Officer Cards */}
          <div className="space-y-3 md:hidden">
            {officerRows.length === 0 ? (
              <p className="py-4 text-sm text-neutral-600">No collections recorded yet.</p>
            ) : (
              officerRows.map((o) => {
                const isBalanced = o.pendingBookingIds.length === 0
                const isBusy = submittingOfficer === o.officerName
                return (
                  <div
                    key={o.officerName}
                    className="overflow-hidden rounded-xl border border-neutral-200 bg-white"
                  >
                    <div className="p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-base font-extrabold text-neutral-950">
                            {o.officerName}
                          </div>
                          <div className="text-xs font-semibold text-neutral-600">
                            {o.bookingCount} {o.bookingCount === 1 ? 'booking' : 'bookings'} · Total ₹
                            {o.totalAmount.toLocaleString('en-IN')}
                          </div>
                        </div>
                        {isBalanced ? (
                          <StatusBadge tone="emerald">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Balanced
                          </StatusBadge>
                        ) : (
                          <StatusBadge tone="amber">
                            <Clock className="h-3.5 w-3.5" />
                            Pending
                          </StatusBadge>
                        )}
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 border-t border-neutral-100 pt-2.5 text-xs font-semibold text-neutral-600 tabular-nums">
                        {o.razorpayAmount > 0 && (
                          <span>Razorpay: ₹{o.razorpayAmount.toLocaleString('en-IN')}</span>
                        )}
                        <span>Cash: ₹{o.cashAmount.toLocaleString('en-IN')}</span>
                        <span>UPI: ₹{o.upiAmount.toLocaleString('en-IN')}</span>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-neutral-50 p-2.5 text-sm tabular-nums">
                        <div>
                          <div className="text-[11px] font-bold uppercase text-neutral-500">
                            To Transfer
                          </div>
                          <div
                            className={`text-base font-extrabold ${o.withOfficerAmount > 0 ? 'text-amber-700' : 'text-neutral-400'
                              }`}
                          >
                            ₹{o.withOfficerAmount.toLocaleString('en-IN')}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] font-bold uppercase text-neutral-500">
                            Received
                          </div>
                          <div className="text-base font-extrabold text-emerald-700">
                            ₹{o.receivedAmount.toLocaleString('en-IN')}
                          </div>
                        </div>
                      </div>
                    </div>

                    {canActOnHandover &&
                      (!isBalanced || o.receivedOfflineBookingIds.length > 0) && (
                        <div className="no-print border-t border-neutral-200 bg-neutral-50 p-2.5">
                          {!isBalanced ? (
                            <Button
                              type="button"
                              variant="success"
                              size="sm"
                              fullWidth
                              loading={isBusy}
                              disabled={submittingOfficer !== null}
                              onClick={() =>
                                runOfficerReconcile(
                                  o.officerName,
                                  o.pendingBookingIds,
                                  o.withOfficerAmount,
                                  'confirm_received',
                                )
                              }
                            >
                              {!isBusy && <CheckCircle2 className="h-4 w-4" />}
                              Mark Received · ₹{o.withOfficerAmount.toLocaleString('en-IN')}
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              fullWidth
                              loading={isBusy}
                              disabled={submittingOfficer !== null}
                              onClick={() =>
                                runOfficerReconcile(
                                  o.officerName,
                                  o.receivedOfflineBookingIds,
                                  o.receivedAmount,
                                  'reset_with_officer',
                                )
                              }
                            >
                              {!isBusy && <RotateCcw className="h-4 w-4" />}
                              Revert to Pending
                            </Button>
                          )}
                        </div>
                      )}
                  </div>
                )
              })
            )}
          </div>

          {/* Desktop Officer Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="min-w-full divide-y divide-neutral-200 text-left text-sm">
              <thead className="bg-neutral-50 text-xs font-bold uppercase text-neutral-600">
                <tr>
                  <th className="px-3 py-3">Officer</th>
                  <th className="px-3 py-3">Collected &amp; Split</th>
                  <th className="px-3 py-3">To Transfer</th>
                  <th className="px-3 py-3">Received</th>
                  {canActOnHandover && <th className="no-print px-3 py-3">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {officerRows.map((o) => {
                  const isBalanced = o.pendingBookingIds.length === 0
                  const isBusy = submittingOfficer === o.officerName
                  return (
                    <tr key={o.officerName} className="align-middle">
                      <td className="px-3 py-3">
                        <div className="font-bold text-neutral-950">{o.officerName}</div>
                        <div className="text-xs font-medium text-neutral-600">
                          {o.bookingCount} {o.bookingCount === 1 ? 'booking' : 'bookings'}
                        </div>
                      </td>
                      <td className="px-3 py-3 tabular-nums">
                        <div className="font-extrabold text-neutral-950">
                          ₹{o.totalAmount.toLocaleString('en-IN')}
                        </div>
                        <div className="mt-0.5 space-y-0.5 text-xs font-medium text-neutral-600">
                          {o.razorpayAmount > 0 && (
                            <div>Razorpay: ₹{o.razorpayAmount.toLocaleString('en-IN')}</div>
                          )}
                          <div>Cash: ₹{o.cashAmount.toLocaleString('en-IN')}</div>
                          <div>UPI: ₹{o.upiAmount.toLocaleString('en-IN')}</div>
                        </div>
                      </td>
                      <td className="px-3 py-3 tabular-nums">
                        {isBalanced ? (
                          <StatusBadge tone="emerald">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Balanced
                          </StatusBadge>
                        ) : (
                          <div className="text-base font-extrabold text-amber-700">
                            ₹{o.withOfficerAmount.toLocaleString('en-IN')}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 font-bold text-emerald-700 tabular-nums">
                        ₹{o.receivedAmount.toLocaleString('en-IN')}
                      </td>
                      {canActOnHandover && (
                        <td className="no-print px-3 py-3">
                          {!isBalanced ? (
                            <Button
                              type="button"
                              variant="success"
                              size="sm"
                              loading={isBusy}
                              disabled={submittingOfficer !== null}
                              onClick={() =>
                                runOfficerReconcile(
                                  o.officerName,
                                  o.pendingBookingIds,
                                  o.withOfficerAmount,
                                  'confirm_received',
                                )
                              }
                            >
                              {!isBusy && <CheckCircle2 className="h-4 w-4" />}
                              Received
                            </Button>
                          ) : o.receivedOfflineBookingIds.length > 0 ? (
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              loading={isBusy}
                              disabled={submittingOfficer !== null}
                              onClick={() =>
                                runOfficerReconcile(
                                  o.officerName,
                                  o.receivedOfflineBookingIds,
                                  o.receivedAmount,
                                  'reset_with_officer',
                                )
                              }
                            >
                              {!isBusy && <RotateCcw className="h-4 w-4" />}
                              Revert
                            </Button>
                          ) : (
                            <span className="text-xs font-semibold text-neutral-400">
                              Auto-settled
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  )
                })}
                {officerRows.length === 0 && (
                  <tr>
                    <td
                      colSpan={canActOnHandover ? 5 : 4}
                      className="px-3 py-8 text-center text-sm text-neutral-600"
                    >
                      No collections recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <Card>
          <h2 className="text-base font-extrabold text-neutral-950">Payment Modes</h2>
          <div className="mt-3.5 space-y-2.5">
            {modeRows.length === 0 ? (
              <p className="py-4 text-sm text-neutral-600">No payments yet.</p>
            ) : (
              modeRows.map((m) => (
                <div
                  key={m.paymentMode}
                  className="flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-3"
                >
                  <div>
                    <div className="text-sm font-extrabold text-neutral-950">
                      {m.paymentMode}
                    </div>
                    <div className="text-xs font-medium text-neutral-600">
                      {m.bookingCount} bookings · {m.totalPax} guests
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="text-base font-extrabold text-neutral-950">
                      ₹{m.totalAmount.toLocaleString('en-IN')}
                    </div>
                    <div className="text-xs font-bold text-emerald-700">
                      ₹{m.receivedAmount.toLocaleString('en-IN')} received
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Print-Only Page 2: Event Report, Attendance & Guest Demographics */}
      {activePrintReport && (() => {
        const rep = activePrintReport
        const totalDemo =
          rep.demographics.adultMembers +
          rep.demographics.youthMembers +
          rep.demographics.childMembers +
          rep.demographics.nonMemberGuests
        const totalMembers =
          rep.demographics.adultMembers +
          rep.demographics.youthMembers +
          rep.demographics.childMembers
        const attendancePct =
          rep.totalPax > 0 ? Math.round((rep.checkedInPax / rep.totalPax) * 100) : 0
        const memberPct = totalDemo > 0 ? Math.round((totalMembers / totalDemo) * 100) : 0
        const capacityPct =
          rep.maxCapacity && rep.maxCapacity > 0
            ? Math.round((rep.totalPax / rep.maxCapacity) * 100)
            : null
        const totalTicketsSold = rep.ticketTypes.reduce((s, t) => s + t.ticketsSold, 0)
        const totalTicketRevenue = rep.ticketTypes.reduce((s, t) => s + t.revenue, 0)

        const demoSegments = [
          { label: 'Adult Members', count: rep.demographics.adultMembers, bar: 'bg-neutral-900' },
          { label: 'Youth Members', count: rep.demographics.youthMembers, bar: 'bg-sky-600' },
          { label: 'Child Members', count: rep.demographics.childMembers, bar: 'bg-emerald-600' },
          { label: 'Non-Member Guests', count: rep.demographics.nonMemberGuests, bar: 'bg-amber-500' },
        ]

        const ageSegments = [
          { label: 'Under 15', count: rep.ageBuckets.under15 },
          { label: '15 – 25 yrs', count: rep.ageBuckets.age15to25 },
          { label: '26 – 40 yrs', count: rep.ageBuckets.age26to40 },
          { label: '41 – 60 yrs', count: rep.ageBuckets.age41to60 },
          { label: '60+ yrs', count: rep.ageBuckets.age60plus },
        ]

        return (
          <section className="hidden print:block print:break-before-page space-y-5 pt-1">
            {/* Page 2 Header */}
            <div className="border-b border-neutral-300 pb-3">
              <div className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                AIAIA Cochin Branch · Event Report &amp; Demographics
              </div>
              <h2 className="mt-0.5 text-xl font-extrabold tracking-tight text-neutral-950">
                {selectedEventObj
                  ? `${selectedEventObj.code} — ${selectedEventObj.name}`
                  : `${selectedFy} · All Events`}
              </h2>
              <div className="mt-0.5 text-xs font-medium text-neutral-600">
                {selectedEventObj
                  ? `${new Date(selectedEventObj.date).toLocaleDateString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })} · ${rep.venue}`
                  : rep.venue}
              </div>
            </div>

            {/* Event KPI Grid */}
            <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-neutral-200 bg-white">
              <div className="border-b border-r border-neutral-200 p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  Total Guests
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-neutral-950 tabular-nums">
                    {rep.totalPax}
                  </span>
                  <span className="text-xs font-medium text-neutral-600">
                    {rep.confirmedBookings + rep.payAtDoorBookings} bookings
                    {capacityPct !== null ? ` · ${capacityPct}% of ${rep.maxCapacity}` : ''}
                  </span>
                </div>
              </div>
              <div className="border-b border-neutral-200 p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  Gate Attendance
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-emerald-700 tabular-nums">
                    {rep.checkedInPax} / {rep.totalPax}
                  </span>
                  <span className="text-xs font-medium text-neutral-600">
                    {attendancePct}% arrived
                  </span>
                </div>
              </div>
              <div className="border-r border-neutral-200 p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  Members vs Non-Members
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-neutral-950 tabular-nums">
                    {memberPct}%
                  </span>
                  <span className="text-xs font-medium text-neutral-600">
                    {totalMembers} members · {rep.demographics.nonMemberGuests} guests
                  </span>
                </div>
              </div>
              <div className="p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  Tables &amp; Exceptions
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-neutral-950 tabular-nums">
                    {rep.tablesAssigned}
                  </span>
                  <span className="text-xs font-medium text-neutral-600">
                    tables
                    {rep.tablesRevenue > 0
                      ? ` (₹${rep.tablesRevenue.toLocaleString('en-IN')})`
                      : ''}
                    {rep.complimentaryPax > 0 ? ` · ${rep.complimentaryPax} comp` : ''}
                    {rep.cancelledBookings > 0 ? ` · ${rep.cancelledBookings} cancelled` : ''}
                  </span>
                </div>
              </div>
            </div>

            {/* Ticket Type Breakdown Table */}
            <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
              <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3">
                <h3 className="text-sm font-extrabold text-neutral-950">
                  Ticket Type Breakdown
                </h3>
                <span className="text-xs font-semibold text-neutral-500">
                  {totalTicketsSold} {totalTicketsSold === 1 ? 'ticket' : 'tickets'} sold
                </span>
              </div>
              {rep.ticketTypes.length === 0 ? (
                <p className="px-4 py-4 text-xs text-neutral-500">No tickets sold.</p>
              ) : (
                <table className="min-w-full divide-y divide-neutral-200 text-left text-xs">
                  <thead className="bg-neutral-50 text-[10px] font-bold uppercase text-neutral-600">
                    <tr>
                      <th className="px-4 py-2.5">Ticket Type</th>
                      <th className="px-3 py-2.5">Category</th>
                      <th className="px-3 py-2.5 text-right">Tickets</th>
                      <th className="px-3 py-2.5 text-right">Guests</th>
                      <th className="px-3 py-2.5 text-right">Checked In</th>
                      <th className="px-4 py-2.5 text-right">Ticket Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 tabular-nums">
                    {rep.ticketTypes.map((tt) => (
                      <tr key={`${tt.ticketTypeName}-${tt.category}`}>
                        <td className="px-4 py-2.5 font-bold text-neutral-950">
                          {tt.ticketTypeName}
                        </td>
                        <td className="px-3 py-2.5 text-neutral-600">{tt.category}</td>
                        <td className="px-3 py-2.5 text-right font-semibold text-neutral-800">
                          {tt.ticketsSold}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold text-neutral-950">
                          {tt.paxCount}
                        </td>
                        <td className="px-3 py-2.5 text-right text-emerald-700 font-semibold">
                          {tt.checkedInPax}
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold text-neutral-950">
                          ₹{tt.revenue.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-neutral-300 bg-neutral-50 font-extrabold text-neutral-950 tabular-nums">
                    <tr>
                      <td className="px-4 py-2.5" colSpan={2}>
                        Total
                      </td>
                      <td className="px-3 py-2.5 text-right">{totalTicketsSold}</td>
                      <td className="px-3 py-2.5 text-right">{rep.totalPax}</td>
                      <td className="px-3 py-2.5 text-right text-emerald-700">
                        {rep.checkedInPax}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        ₹{totalTicketRevenue.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              )}
            </div>

            {/* Guest Demographics & Age Distribution */}
            <div className="grid grid-cols-2 gap-4">
              {/* Membership Demographics */}
              <div className="rounded-2xl border border-neutral-200 bg-white p-4">
                <h3 className="text-sm font-extrabold text-neutral-950">
                  Guest Demographics
                </h3>
                <div className="mt-3 space-y-2.5">
                  {demoSegments.map((seg) => {
                    const pct = totalDemo > 0 ? Math.round((seg.count / totalDemo) * 100) : 0
                    return (
                      <div key={seg.label}>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-neutral-800">{seg.label}</span>
                          <span className="font-bold text-neutral-950 tabular-nums">
                            {seg.count}{' '}
                            <span className="font-medium text-neutral-500">({pct}%)</span>
                          </span>
                        </div>
                        <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                          <div
                            className={`h-full rounded-full ${seg.bar}`}
                            style={{ width: `${pct}%`, printColorAdjust: 'exact' }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Age Group Distribution */}
              <div className="rounded-2xl border border-neutral-200 bg-white p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-neutral-950">
                    Age Distribution
                  </h3>
                  <span className="text-[10px] font-semibold text-neutral-500 tabular-nums">
                    {rep.ageBuckets.knownDobCount} of {rep.totalPax} with DOB
                  </span>
                </div>
                {rep.ageBuckets.knownDobCount === 0 ? (
                  <p className="mt-3 text-xs text-neutral-500">
                    No Date of Birth records available for linked attendees yet.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {ageSegments.map((seg) => {
                      const pct =
                        rep.ageBuckets.knownDobCount > 0
                          ? Math.round((seg.count / rep.ageBuckets.knownDobCount) * 100)
                          : 0
                      return (
                        <div key={seg.label}>
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-neutral-800">{seg.label}</span>
                            <span className="font-bold text-neutral-950 tabular-nums">
                              {seg.count}{' '}
                              <span className="font-medium text-neutral-500">({pct}%)</span>
                            </span>
                          </div>
                          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                            <div
                              className="h-full rounded-full bg-neutral-800"
                              style={{ width: `${pct}%`, printColorAdjust: 'exact' }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Pricing Phase Breakdown (if phases exist) */}
            {rep.phases.length > 0 && (
              <div className="rounded-2xl border border-neutral-200 bg-white p-4">
                <h3 className="text-sm font-extrabold text-neutral-950">
                  Sales by Pricing Phase
                </h3>
                <div className="mt-2.5 grid grid-cols-3 gap-2.5">
                  {rep.phases.map((ph) => (
                    <div
                      key={ph.phaseName}
                      className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2"
                    >
                      <div className="text-xs font-extrabold text-neutral-950">
                        {ph.phaseName}
                      </div>
                      <div className="mt-0.5 text-[11px] font-medium text-neutral-600 tabular-nums">
                        {ph.ticketsSold} tickets · {ph.paxCount} guests
                      </div>
                      <div className="mt-0.5 text-xs font-extrabold text-neutral-900 tabular-nums">
                        ₹{ph.revenue.toLocaleString('en-IN')}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )
      })()}
    </div>
  )
}
