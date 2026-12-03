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
  currentFyCode: string
  initialFyCode?: string | null
  initialEventId: number | null
  canConfirmReceived: boolean
  canExport?: boolean
  bookings: FinanceBooking[]
}

export function FinanceClient({
  events,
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
    </div>
  )
}
