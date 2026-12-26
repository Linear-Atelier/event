'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  Gift,
  Maximize2,
  Minimize2,
  Printer,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Ticket,
  Trash2,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import { getEventColorTheme } from '@/lib/event-colors'
import type {
  DrawMode,
  EventLuckyDrawPayload,
  LuckyDrawGuestEntry,
  LuckyDrawTicketEntry,
  LuckyDrawWinnerRow,
} from '@/lib/lucky-draw'
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  SegmentedTabs,
  StatusBadge,
  TextInput,
} from '@/components/ui/primitives'

type ViewTab = 'online' | 'print'
type AttendanceScope = 'checked_in' | 'all_confirmed'

type DrawEntry = (LuckyDrawTicketEntry | LuckyDrawGuestEntry) & {
  slotId?: number
  paxCount?: number
}

const PRIZE_PRESETS = ['1st Prize', '2nd Prize', '3rd Prize', 'Bumper Prize', 'Spot Prize']
const SLIPS_PER_PAGE = 24

function pickRandomIndex(length: number): number {
  if (length <= 1) return 0
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const maxRange = 0x100000000
    const limit = maxRange - (maxRange % length)
    const buf = new Uint32Array(1)
    let val = 0
    do {
      crypto.getRandomValues(buf)
      val = buf[0]
    } while (val >= limit)
    return val % length
  }
  return Math.floor(Math.random() * length)
}

function chunkIntoPages<T>(items: T[], size: number): T[][] {
  const pages: T[][] = []
  for (let i = 0; i < items.length; i += size) {
    pages.push(items.slice(i, i + size))
  }
  return pages
}

function formatTimeShort(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function LuckyDrawClient({
  initialData,
  canDraw,
}: {
  initialData: EventLuckyDrawPayload
  canDraw: boolean
}) {
  const [data, setData] = useState<EventLuckyDrawPayload>(initialData)
  const [viewTab, setViewTab] = useState<ViewTab>('online')
  const [drawMode, setDrawMode] = useState<DrawMode>('guest')
  const [attendanceScope, setAttendanceScope] = useState<AttendanceScope>('checked_in')
  const [selectedTicketTypes, setSelectedTicketTypes] = useState<string[]>(
    () => initialData.ticketTypes,
  )
  const [excludeComplimentary, setExcludeComplimentary] = useState(false)
  const [excludePreviousWinners, setExcludePreviousWinners] = useState(true)

  const [prizeTitle, setPrizeTitle] = useState('1st Prize')
  const [stageMode, setStageMode] = useState(false)
  const stageRef = useRef<HTMLDivElement | null>(null)

  // Print & Cut Slips range / filter
  const [printFromSerial, setPrintFromSerial] = useState('')
  const [printToSerial, setPrintToSerial] = useState('')
  const [printSearch, setPrintSearch] = useState('')

  const [syncing, setSyncing] = useState(false)
  const [spinning, setSpinning] = useState(false)
  const [savingWinner, setSavingWinner] = useState(false)
  const [deletingWinnerId, setDeletingWinnerId] = useState<number | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [reelEntry, setReelEntry] = useState<DrawEntry | null>(null)
  const [candidateWinner, setCandidateWinner] = useState<DrawEntry | null>(null)
  const spinTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) clearTimeout(spinTimerRef.current)
    }
  }, [])

  // Exit stage mode on Escape
  useEffect(() => {
    if (!stageMode) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStageMode(false)
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => undefined)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [stageMode])

  const eventTheme = getEventColorTheme(data.event.color)

  const wonSlotIds = useMemo(() => {
    const s = new Set<number>()
    for (const w of data.winners) {
      if (w.slotId) s.add(w.slotId)
    }
    return s
  }, [data.winners])

  const wonTicketIds = useMemo(() => {
    const s = new Set<number>()
    for (const w of data.winners) {
      if (w.drawMode === 'ticket' || !w.slotId) {
        s.add(w.bookingTicketId)
      }
    }
    return s
  }, [data.winners])

  const baseEntries: DrawEntry[] = useMemo(() => {
    return drawMode === 'ticket' ? data.ticketEntries : data.guestEntries
  }, [drawMode, data.ticketEntries, data.guestEntries])

  const ticketTypeCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const entry of baseEntries) {
      if (attendanceScope === 'checked_in' && !entry.isCheckedIn) continue
      if (excludeComplimentary && entry.isComplimentary) continue
      counts.set(entry.ticketTypeName, (counts.get(entry.ticketTypeName) || 0) + 1)
    }
    return counts
  }, [baseEntries, attendanceScope, excludeComplimentary])

  const eligibleEntries = useMemo(() => {
    const allowedTypes = new Set(selectedTicketTypes)
    return baseEntries.filter((entry) => {
      if (attendanceScope === 'checked_in' && !entry.isCheckedIn) return false
      if (excludeComplimentary && entry.isComplimentary) return false
      if (!allowedTypes.has(entry.ticketTypeName)) return false
      if (excludePreviousWinners) {
        if (drawMode === 'guest' && entry.slotId && wonSlotIds.has(entry.slotId)) return false
        if (drawMode === 'ticket' && wonTicketIds.has(entry.bookingTicketId)) return false
      }
      return true
    })
  }, [
    baseEntries,
    attendanceScope,
    excludeComplimentary,
    selectedTicketTypes,
    excludePreviousWinners,
    drawMode,
    wonSlotIds,
    wonTicketIds,
  ])

  const numberedSlips = useMemo(
    () =>
      eligibleEntries.map((entry, idx) => ({
        entry,
        serial: idx + 1,
      })),
    [eligibleEntries],
  )

  const filteredPrintSlips = useMemo(() => {
    const fromNum = printFromSerial.trim() ? Math.max(1, Math.floor(Number(printFromSerial) || 1)) : 1
    const toNum = printToSerial.trim()
      ? Math.max(fromNum, Math.floor(Number(printToSerial) || numberedSlips.length))
      : numberedSlips.length
    const q = printSearch.trim().toLowerCase()

    return numberedSlips.filter(({ entry, serial }) => {
      if (serial < fromNum || serial > toNum) return false
      if (!q) return true
      return (
        entry.entryCode.toLowerCase().includes(q) ||
        entry.bookingCode.toLowerCase().includes(q) ||
        entry.displayName.toLowerCase().includes(q)
      )
    })
  }, [numberedSlips, printFromSerial, printToSerial, printSearch])

  const printPages = useMemo(
    () => chunkIntoPages(filteredPrintSlips, SLIPS_PER_PAGE),
    [filteredPrintSlips],
  )

  const totalCheckedInForMode = useMemo(
    () => baseEntries.filter((e) => e.isCheckedIn).length,
    [baseEntries],
  )

  function toggleTicketType(typeName: string) {
    setSelectedTicketTypes((prev) =>
      prev.includes(typeName) ? prev.filter((t) => t !== typeName) : [...prev, typeName],
    )
  }

  async function handleSyncData() {
    if (syncing) return
    setSyncing(true)
    setError(null)
    try {
      const res = await fetch(`/api/events/${data.event.id}/lucky-draw`, {
        credentials: 'include',
        cache: 'no-store',
      })
      const json = await res.json()
      if (!res.ok) {
        setError(json.error || 'Failed to sync latest event data.')
        return
      }
      setData(json as EventLuckyDrawPayload)
      setSelectedTicketTypes((prev) => {
        const nextTypes: string[] = json.ticketTypes || []
        const kept = prev.filter((t) => nextTypes.includes(t))
        return kept.length > 0 ? kept : nextTypes
      })
      setToast('Synced latest bookings, gate check-ins, and winners.')
    } catch {
      setError('Network error while syncing check-ins.')
    } finally {
      setSyncing(false)
    }
  }

  function handleSpin() {
    if (spinning || eligibleEntries.length === 0) return
    setError(null)
    setToast(null)
    setCandidateWinner(null)
    setSpinning(true)

    const pool = [...eligibleEntries]
    const finalWinner = pool[pickRandomIndex(pool.length)]

    const totalTicks = 28
    let tick = 0

    const runTick = () => {
      tick += 1
      if (tick >= totalTicks) {
        setReelEntry(finalWinner)
        setCandidateWinner(finalWinner)
        setSpinning(false)
        spinTimerRef.current = null
        return
      }
      const next = pool[pickRandomIndex(pool.length)]
      setReelEntry(next)
      const progress = tick / totalTicks
      const delay = 45 + Math.round(progress * progress * 220)
      spinTimerRef.current = setTimeout(runTick, delay)
    }

    runTick()
  }

  async function handleConfirmWinner() {
    if (!candidateWinner || savingWinner || !canDraw) return
    const trimmedPrize = prizeTitle.trim() || 'Lucky Draw Prize'
    setSavingWinner(true)
    setError(null)
    try {
      const res = await fetch(`/api/events/${data.event.id}/lucky-draw`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          drawMode,
          prizeTitle: trimmedPrize,
          entryCode: candidateWinner.entryCode,
          winnerName: candidateWinner.displayName,
          ticketTypeName: candidateWinner.ticketTypeName,
          tablesSummary: candidateWinner.tablesSummary,
          bookingId: candidateWinner.bookingId,
          bookingTicketId: candidateWinner.bookingTicketId,
          slotId: drawMode === 'guest' ? candidateWinner.slotId || null : null,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        setError(json.error || 'Failed to save winner.')
        return
      }
      const saved: LuckyDrawWinnerRow = json.winner
      setData((prev) => ({
        ...prev,
        winners: [saved, ...prev.winners],
      }))
      setCandidateWinner(null)
      setToast(`Saved winner: ${saved.winnerName} (${saved.prizeTitle}).`)
      // Auto-advance preset if it was 1st/2nd Prize
      const idx = PRIZE_PRESETS.indexOf(trimmedPrize)
      if (idx === 0 || idx === 1) {
        setPrizeTitle(PRIZE_PRESETS[idx + 1])
      }
    } catch {
      setError('Network error while saving winner.')
    } finally {
      setSavingWinner(false)
    }
  }

  async function handleDeleteWinner(winnerId: number) {
    if (!canDraw || deletingWinnerId) return
    setDeletingWinnerId(winnerId)
    setError(null)
    try {
      const res = await fetch(
        `/api/events/${data.event.id}/lucky-draw?winnerId=${winnerId}`,
        {
          method: 'DELETE',
          credentials: 'include',
        },
      )
      const json = await res.json()
      if (!res.ok) {
        setError(json.error || 'Failed to remove winner.')
        return
      }
      setData((prev) => ({
        ...prev,
        winners: prev.winners.filter((w) => w.id !== winnerId),
      }))
      setToast('Winner entry removed.')
    } catch {
      setError('Network error while removing winner.')
    } finally {
      setDeletingWinnerId(null)
    }
  }

  function toggleStageMode() {
    if (!stageMode) {
      setStageMode(true)
      const el = document.documentElement
      if (el.requestFullscreen) {
        void el.requestFullscreen().catch(() => undefined)
      }
    } else {
      setStageMode(false)
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => undefined)
      }
    }
  }

  const displayedEntry = candidateWinner || reelEntry

  return (
    <>
      {/* INTERACTIVE UI (hidden when printing) */}
      <div className="space-y-5 print:hidden no-print">
        <PageHeader
          backHref={`/events/${data.event.id}`}
          backLabel={data.event.name}
          title="Lucky Draw"
          badge={
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold uppercase tracking-wide ${eventTheme.badgeBg} ${eventTheme.badgeText}`}
            >
              {data.event.code}
            </span>
          }
          subtitle={`${data.event.name} · ${eligibleEntries.length} eligible ${drawMode === 'guest' ? 'guests' : 'tickets'}`}
          actions={
            <>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={syncing}
                onClick={handleSyncData}
              >
                {!syncing && <RefreshCw className="h-4 w-4" />}
                Sync Check-Ins
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={toggleStageMode}
              >
                <Maximize2 className="h-4 w-4" />
                Stage View
              </Button>
            </>
          }
        />

        {toast && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-950">
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss message"
              className="rounded-lg p-1 text-emerald-800 hover:bg-emerald-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {error && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-900">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="rounded-lg p-1 text-rose-700 hover:bg-rose-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Filters Card */}
        <Card className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {/* Draw Unit */}
            <div className="space-y-1.5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
                Draw Unit
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDrawMode('guest')
                    setCandidateWinner(null)
                    setReelEntry(null)
                  }}
                  className={`flex min-h-12 flex-col items-start rounded-xl border px-3 py-2 text-left transition ${drawMode === 'guest'
                      ? 'border-neutral-950 bg-neutral-950 text-white'
                      : 'border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50'
                    }`}
                >
                  <span className="flex items-center gap-1.5 text-sm font-extrabold">
                    <Users className="h-4 w-4" />
                    Guest-Wise
                  </span>
                  <span
                    className={`text-[11px] font-semibold ${drawMode === 'guest' ? 'text-neutral-300' : 'text-neutral-500'
                      }`}
                  >
                    Splits Couples ({data.guestEntries.length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrawMode('ticket')
                    setCandidateWinner(null)
                    setReelEntry(null)
                  }}
                  className={`flex min-h-12 flex-col items-start rounded-xl border px-3 py-2 text-left transition ${drawMode === 'ticket'
                      ? 'border-neutral-950 bg-neutral-950 text-white'
                      : 'border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50'
                    }`}
                >
                  <span className="flex items-center gap-1.5 text-sm font-extrabold">
                    <Ticket className="h-4 w-4" />
                    Ticket-Wise
                  </span>
                  <span
                    className={`text-[11px] font-semibold ${drawMode === 'ticket' ? 'text-neutral-300' : 'text-neutral-500'
                      }`}
                  >
                    1 per ticket ({data.ticketEntries.length})
                  </span>
                </button>
              </div>
            </div>

            {/* Attendance Scope */}
            <div className="space-y-1.5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
                Eligibility Pool
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAttendanceScope('checked_in')
                    setCandidateWinner(null)
                    setReelEntry(null)
                  }}
                  className={`flex min-h-12 flex-col items-start rounded-xl border px-3 py-2 text-left transition ${attendanceScope === 'checked_in'
                      ? 'border-emerald-700 bg-emerald-700 text-white'
                      : 'border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50'
                    }`}
                >
                  <span className="flex items-center gap-1.5 text-sm font-extrabold">
                    <UserCheck className="h-4 w-4" />
                    Checked-In
                  </span>
                  <span
                    className={`text-[11px] font-semibold ${attendanceScope === 'checked_in' ? 'text-emerald-100' : 'text-neutral-500'
                      }`}
                  >
                    At gate ({totalCheckedInForMode})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAttendanceScope('all_confirmed')
                    setCandidateWinner(null)
                    setReelEntry(null)
                  }}
                  className={`flex min-h-12 flex-col items-start rounded-xl border px-3 py-2 text-left transition ${attendanceScope === 'all_confirmed'
                      ? 'border-neutral-950 bg-neutral-950 text-white'
                      : 'border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50'
                    }`}
                >
                  <span className="flex items-center gap-1.5 text-sm font-extrabold">
                    <Ticket className="h-4 w-4" />
                    All Booked
                  </span>
                  <span
                    className={`text-[11px] font-semibold ${attendanceScope === 'all_confirmed' ? 'text-neutral-300' : 'text-neutral-500'
                      }`}
                  >
                    Confirmed ({baseEntries.length})
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Ticket Type Checkboxes */}
          {data.ticketTypes.length > 0 && (
            <div className="space-y-2 border-t border-neutral-100 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
                  Include Ticket Types
                </span>
                <div className="flex gap-2 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setSelectedTicketTypes(data.ticketTypes)}
                    className="text-neutral-700 hover:text-neutral-950 underline"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedTicketTypes([])}
                    className="text-neutral-500 hover:text-neutral-900 underline"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {data.ticketTypes.map((typeName) => {
                  const active = selectedTicketTypes.includes(typeName)
                  const count = ticketTypeCounts.get(typeName) || 0
                  return (
                    <label
                      key={typeName}
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold transition ${active
                          ? 'border-neutral-900 bg-neutral-900 text-white'
                          : 'border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50'
                        }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={active}
                        onChange={() => toggleTicketType(typeName)}
                      />
                      <span>{typeName}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${active ? 'bg-white/20 text-white' : 'bg-neutral-100 text-neutral-500'
                          }`}
                      >
                        {count}
                      </span>
                    </label>
                  )
                })}
              </div>
            </div>
          )}

          {/* Extra toggles */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-neutral-100 pt-3 text-sm">
            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-neutral-800">
              <input
                type="checkbox"
                checked={excludeComplimentary}
                onChange={(e) => setExcludeComplimentary(e.target.checked)}
                className="h-4 w-4 rounded accent-neutral-950"
              />
              <span>Exclude Complimentary tickets</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-neutral-800">
              <input
                type="checkbox"
                checked={excludePreviousWinners}
                onChange={(e) => setExcludePreviousWinners(e.target.checked)}
                className="h-4 w-4 rounded accent-neutral-950"
              />
              <span>Exclude previous winners ({data.winners.length})</span>
            </label>
          </div>
        </Card>

        {/* Online Draw vs Print & Cut Slips */}
        <SegmentedTabs
          value={viewTab}
          onChange={setViewTab}
          items={[
            { key: 'online', label: 'Online Draw', icon: Sparkles },
            {
              key: 'print',
              label: `Print & Cut Slips (${eligibleEntries.length})`,
              icon: Printer,
            },
          ]}
        />

        {viewTab === 'online' ? (
          <div className="space-y-5">
            {/* Prize Selector + Spinner */}
            <Card className="space-y-4">
              <div className="space-y-2">
                <label
                  htmlFor="ld-prize-input"
                  className="text-xs font-extrabold uppercase tracking-wider text-neutral-500"
                >
                  Prize Being Drawn
                </label>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <TextInput
                    id="ld-prize-input"
                    value={prizeTitle}
                    onChange={(e) => setPrizeTitle(e.target.value)}
                    placeholder="e.g. 1st Prize, Microwave, Spot Prize…"
                    className="sm:max-w-xs"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {PRIZE_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setPrizeTitle(preset)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${prizeTitle === preset
                            ? 'border-neutral-950 bg-neutral-950 text-white'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100'
                          }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Draw Stage Box */}
              <div className="rounded-3xl border border-neutral-800 bg-neutral-950 px-5 py-10 text-center text-white shadow-lg">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
                  <Gift className="h-3.5 w-3.5" />
                  {prizeTitle.trim() || 'Lucky Draw Prize'}
                </div>

                <div className="mt-6 min-h-28 flex flex-col items-center justify-center">
                  {displayedEntry ? (
                    <>
                      <div
                        className={`font-mono text-2xl font-extrabold tracking-widest sm:text-3xl ${candidateWinner ? 'text-emerald-400' : 'text-neutral-300'
                          }`}
                      >
                        {displayedEntry.entryCode}
                      </div>
                      <div
                        className={`mt-2 text-2xl font-black tracking-tight sm:text-4xl ${candidateWinner ? 'text-white' : 'text-neutral-200'
                          }`}
                      >
                        {displayedEntry.displayName}
                      </div>
                      <div className="mt-2 text-sm font-semibold text-neutral-400">
                        {displayedEntry.ticketTypeName}
                        {displayedEntry.tablesSummary
                          ? ` · Table ${displayedEntry.tablesSummary}`
                          : ''}
                      </div>
                    </>
                  ) : (
                    <div className="text-base font-semibold text-neutral-400">
                      {eligibleEntries.length === 0
                        ? 'No eligible entries match the current filters.'
                        : `${eligibleEntries.length} ${drawMode === 'guest' ? 'guests' : 'tickets'} ready in the drum.`}
                    </div>
                  )}
                </div>

                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                  {candidateWinner ? (
                    <>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={spinning || savingWinner}
                        onClick={handleSpin}
                      >
                        <RotateCcw className="h-4 w-4" />
                        Redraw (Absent)
                      </Button>
                      {canDraw && (
                        <Button
                          type="button"
                          variant="success"
                          loading={savingWinner}
                          onClick={handleConfirmWinner}
                        >
                          <Check className="h-4 w-4" />
                          Confirm &amp; Save Winner
                        </Button>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={spinning || eligibleEntries.length === 0}
                      onClick={handleSpin}
                      className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-8 text-base font-black text-neutral-950 transition hover:bg-emerald-400 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Sparkles className={`h-5 w-5 ${spinning ? 'animate-spin' : ''}`} />
                      {spinning ? 'Drawing…' : 'Spin Lucky Draw'}
                    </button>
                  )}
                </div>
              </div>
            </Card>

            {/* Winners Log */}
            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-extrabold text-neutral-950">
                  <Trophy className="h-5 w-5 text-amber-600" />
                  Confirmed Winners ({data.winners.length})
                </h2>
              </div>

              {data.winners.length === 0 ? (
                <EmptyState
                  title="No winners saved yet"
                  description="Spin the draw above and click Confirm & Save Winner to log official results."
                />
              ) : (
                <div className="divide-y divide-neutral-200 rounded-xl border border-neutral-200">
                  {data.winners.map((w) => (
                    <div
                      key={w.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge tone="amber">{w.prizeTitle}</StatusBadge>
                          <span className="font-mono text-xs font-extrabold text-neutral-700">
                            {w.entryCode}
                          </span>
                          <span className="text-[11px] font-semibold uppercase text-neutral-400">
                            {w.drawMode === 'guest' ? 'Guest' : 'Ticket'}
                          </span>
                        </div>
                        <div className="font-extrabold text-neutral-950">{w.winnerName}</div>
                        <div className="text-xs text-neutral-600">
                          {w.ticketTypeName}
                          {w.tablesSummary ? ` · Table ${w.tablesSummary}` : ''}
                          {w.holderPhone ? ` · ${w.holderPhone}` : ''}
                          {w.drawnAt ? ` · ${formatTimeShort(w.drawnAt)}` : ''}
                        </div>
                      </div>
                      {canDraw && (
                        <button
                          type="button"
                          disabled={deletingWinnerId === w.id}
                          onClick={() => handleDeleteWinner(w.id)}
                          aria-label={`Remove winner ${w.winnerName}`}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-neutral-400 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        ) : (
          /* PRINT & CUT SLIPS PREVIEW TOOLBAR */
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-neutral-950">
                  Printable A4 Cut-Slip Grid
                </h2>
                <p className="text-sm text-neutral-600">
                  <strong>{filteredPrintSlips.length}</strong>{' '}
                  {filteredPrintSlips.length !== eligibleEntries.length
                    ? `of ${eligibleEntries.length} `
                    : ''}
                  {drawMode === 'guest' ? 'individual guest' : 'ticket'} slips across{' '}
                  <strong>{printPages.length}</strong> A4{' '}
                  {printPages.length === 1 ? 'page' : 'pages'} (24 uniform slips per page · 3 × 8
                  cut lines).
                </p>
              </div>
              <Button
                type="button"
                variant="primary"
                disabled={filteredPrintSlips.length === 0}
                onClick={() => window.print()}
              >
                <Printer className="h-4 w-4" />
                Print / Save PDF ({filteredPrintSlips.length})
              </Button>
            </div>

            {/* Print Range / Booking Filter */}
            <div className="grid gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3 sm:grid-cols-12 sm:items-end">
              <div className="sm:col-span-3">
                <label
                  htmlFor="ld-print-from"
                  className="mb-1 block text-xs font-bold text-neutral-700"
                >
                  From Serial #
                </label>
                <TextInput
                  id="ld-print-from"
                  type="number"
                  min={1}
                  max={Math.max(1, eligibleEntries.length)}
                  value={printFromSerial}
                  onChange={(e) => setPrintFromSerial(e.target.value)}
                  placeholder="1"
                />
              </div>
              <div className="sm:col-span-3">
                <label
                  htmlFor="ld-print-to"
                  className="mb-1 block text-xs font-bold text-neutral-700"
                >
                  To Serial #
                </label>
                <TextInput
                  id="ld-print-to"
                  type="number"
                  min={1}
                  max={Math.max(1, eligibleEntries.length)}
                  value={printToSerial}
                  onChange={(e) => setPrintToSerial(e.target.value)}
                  placeholder={String(eligibleEntries.length || 1)}
                />
              </div>
              <div className="sm:col-span-4">
                <label
                  htmlFor="ld-print-search"
                  className="mb-1 block text-xs font-bold text-neutral-700"
                >
                  Filter Booking / Guest (Optional)
                </label>
                <TextInput
                  id="ld-print-search"
                  value={printSearch}
                  onChange={(e) => setPrintSearch(e.target.value)}
                  placeholder="e.g. B061 or guest name…"
                />
              </div>
              <div className="sm:col-span-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  fullWidth
                  disabled={!printFromSerial && !printToSerial && !printSearch}
                  onClick={() => {
                    setPrintFromSerial('')
                    setPrintToSerial('')
                    setPrintSearch('')
                  }}
                >
                  Reset
                </Button>
              </div>
            </div>

            {filteredPrintSlips.length === 0 ? (
              <EmptyState
                title="No slips to print"
                description="Adjust the serial range, search filter, or attendance scope to generate printable slips."
              />
            ) : (
              <div className="rounded-xl border border-neutral-200 bg-neutral-100 p-3">
                <div className="mb-2 text-xs font-bold text-neutral-500">
                  Preview (Page 1 of {printPages.length}) — use Print / Save PDF for full A4 output
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {printPages[0].map(({ entry, serial }) => (
                    <div
                      key={entry.key}
                      className="flex min-h-20 flex-col justify-between rounded border border-dashed border-neutral-500 bg-white p-2 text-neutral-950"
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px] font-bold">
                        <span className="font-mono">{entry.entryCode}</span>
                        {entry.tablesSummary && (
                          <span className="truncate text-neutral-600">{entry.tablesSummary}</span>
                        )}
                      </div>
                      <div className="my-1 line-clamp-2 text-xs font-extrabold leading-tight">
                        {entry.displayName}
                      </div>
                      <div className="flex items-center justify-between gap-1 text-[9px] font-semibold text-neutral-500">
                        <span className="truncate">{entry.ticketTypeName}</span>
                        <span className="font-mono">#{String(serial).padStart(3, '0')}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>
        )}
      </div>

      {/* FULL-SCREEN STAGE / PROJECTOR MODE */}
      {stageMode && (
        <div
          ref={stageRef}
          className="fixed inset-0 z-[70] flex flex-col justify-between bg-neutral-950 p-6 text-white sm:p-10 print:hidden no-print"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-neutral-400">
                {data.event.name} · {drawMode === 'guest' ? 'Guest-Wise Draw' : 'Ticket-Wise Draw'}
              </div>
              <div className="mt-1 inline-flex items-center gap-2 text-2xl font-black text-amber-400 sm:text-3xl">
                <Gift className="h-7 w-7" />
                {prizeTitle.trim() || 'Lucky Draw Prize'}
              </div>
            </div>
            <button
              type="button"
              onClick={toggleStageMode}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-neutral-700 bg-neutral-900 px-4 text-sm font-bold text-neutral-200 hover:bg-neutral-800"
            >
              <Minimize2 className="h-4 w-4" />
              Exit Stage
            </button>
          </div>

          <div className="flex flex-1 flex-col items-center justify-center text-center">
            {displayedEntry ? (
              <>
                <div
                  className={`font-mono text-3xl font-extrabold tracking-[0.2em] sm:text-5xl ${candidateWinner ? 'text-emerald-400' : 'text-neutral-400'
                    }`}
                >
                  {displayedEntry.entryCode}
                </div>
                <div
                  className={`mt-4 max-w-4xl text-4xl font-black leading-tight tracking-tight sm:text-7xl ${candidateWinner ? 'text-white' : 'text-neutral-200'
                    }`}
                >
                  {displayedEntry.displayName}
                </div>
                <div className="mt-4 text-lg font-bold text-neutral-400 sm:text-2xl">
                  {displayedEntry.ticketTypeName}
                  {displayedEntry.tablesSummary ? ` · Table ${displayedEntry.tablesSummary}` : ''}
                </div>
              </>
            ) : (
              <div className="text-2xl font-bold text-neutral-500 sm:text-4xl">
                {eligibleEntries.length === 0
                  ? 'No eligible entries in pool'
                  : `${eligibleEntries.length} ${drawMode === 'guest' ? 'guests' : 'tickets'} ready`}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4">
            {candidateWinner ? (
              <>
                <button
                  type="button"
                  disabled={spinning || savingWinner}
                  onClick={handleSpin}
                  className="inline-flex min-h-14 items-center gap-2 rounded-2xl border border-neutral-700 bg-neutral-900 px-6 text-base font-extrabold text-white hover:bg-neutral-800 disabled:opacity-40"
                >
                  <RotateCcw className="h-5 w-5" />
                  Redraw (Absent)
                </button>
                {canDraw && (
                  <button
                    type="button"
                    disabled={savingWinner}
                    onClick={handleConfirmWinner}
                    className="inline-flex min-h-14 items-center gap-2 rounded-2xl bg-emerald-500 px-8 text-base font-black text-neutral-950 hover:bg-emerald-400 disabled:opacity-40"
                  >
                    <Check className="h-5 w-5" />
                    {savingWinner ? 'Saving…' : 'Confirm Winner'}
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                disabled={spinning || eligibleEntries.length === 0}
                onClick={handleSpin}
                className="inline-flex min-h-16 items-center gap-3 rounded-2xl bg-emerald-500 px-10 text-xl font-black text-neutral-950 transition hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-40"
              >
                <Sparkles className={`h-6 w-6 ${spinning ? 'animate-spin' : ''}`} />
                {spinning ? 'Drawing…' : 'Spin Lucky Draw'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* DEDICATED PRINT-ONLY A4 CUT-SLIP SHEETS (24 slips / page, 3 x 8) */}
      <div className="hidden print:block lucky-draw-print-root">
        {printPages.map((pageSlips, pageIdx) => (
          <section key={pageIdx} className="lucky-draw-print-sheet">
            {pageSlips.map(({ entry, serial }) => (
              <div key={entry.key} className="lucky-draw-slip">
                <div className="flex items-center justify-between gap-1 border-b border-neutral-300 pb-1">
                  <span className="font-mono text-[11px] font-black text-neutral-950">
                    {entry.entryCode}
                  </span>
                  {entry.tablesSummary ? (
                    <span className="rounded border border-neutral-800 px-1 py-0.2 text-[9px] font-extrabold text-neutral-950">
                      {entry.tablesSummary}
                    </span>
                  ) : (
                    <span className="text-[8px] font-bold uppercase text-neutral-500">
                      {data.event.code}
                    </span>
                  )}
                </div>
                <div className="flex flex-1 items-center justify-center py-1 text-center">
                  <span className="text-[13px] font-black leading-tight text-neutral-950">
                    {entry.displayName}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1 border-t border-neutral-200 pt-1 text-[8.5px] font-bold text-neutral-600">
                  <span className="truncate">{entry.ticketTypeName}</span>
                  <span className="font-mono">
                    {data.event.code} · #{String(serial).padStart(3, '0')}
                  </span>
                </div>
              </div>
            ))}
          </section>
        ))}
      </div>
    </>
  )
}
