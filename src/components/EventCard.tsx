import React from 'react'
import Link from 'next/link'
import { Calendar, Lock, MapPin, QrCode, Sparkles, Ticket } from 'lucide-react'
import { getEventColorTheme } from '@/lib/event-colors'
import { computeCapacityState } from '@/lib/event-capacity'
import {
  formatBookingClosesLabel,
  formatScanClosesLabel,
  formatScanLockedButtonLabel,
  formatScanOpensLabel,
  getEventScanWindowState,
  isBookingOpenForEvent,
} from '@/lib/event-date'

export interface EventListItem {
  id: number
  code: string
  name: string
  date: string
  endDate?: string | null
  venue: string
  color?: string | null
  icon?: string | null
  iconSvg?: string | null
  isPast: boolean
  isScanOpen?: boolean
  bookingCount: number
  totalPax: number
  maxCapacity?: number | null
  totalRevenue: number
}

function iconifyFallbackUrl(iconId?: string | null): string | null {
  if (!iconId) return null
  const [prefix, name] = iconId.trim().split(':')
  if (!prefix || !name) return null
  return `https://api.iconify.design/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg`
}

export function EventCard({
  event: ev,
  canBook = false,
  canScan = false,
}: {
  event: EventListItem
  canBook?: boolean
  canScan?: boolean
}) {
  const theme = getEventColorTheme(ev.color)
  const fallbackUrl = iconifyFallbackUrl(ev.icon)
  const cap = computeCapacityState(ev.maxCapacity, ev.totalPax)

  return (
    <div
      className="overflow-hidden rounded-[32px] p-[2px] shadow-sm"
      style={{ backgroundColor: theme.hex }}
    >
      {/* Top Colored Header Strip (Winter Skate Style) */}
      <div className="flex items-center justify-between gap-2 px-4 py-4 text-white">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-sm font-semibold sm:text-sm">
            <Calendar className="h-4 w-4 shrink-0 text-white/90" />
            <span>
              {new Date(ev.date).toLocaleString('en-IN', {
                timeZone: 'Asia/Kolkata',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>
          <div className="flex items-center gap-2 text-sm font-semibold sm:text-sm">
            <MapPin className="h-4 w-4 shrink-0 text-white/90" />
            <span>{ev.venue}</span>
          </div>
        </div>
        <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
          {ev.code}
        </span>
      </div>

      {/* Inner Soft Tinted White Card */}
      <div className="rounded-[30px] bg-white/95 p-5 backdrop-blur-sm">
        <div className="flex items-start justify-between gap-3">
          <Link href={`/events/${ev.id}`} className="group min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-neutral-500 tabular-nums">
              <span>
                {ev.bookingCount} bookings ·{' '}
                {cap.maxCapacity !== null ? `${ev.totalPax} / ${cap.maxCapacity}` : ev.totalPax} pax
                {' · '}₹{ev.totalRevenue.toLocaleString('en-IN')}
              </span>
              {cap.isFull && (
                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-rose-800">
                  Sold Out
                </span>
              )}
            </div>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-neutral-950 transition group-hover:opacity-80">
              {ev.name}
            </h2>
            {cap.maxCapacity !== null && (
              <div className="mt-2 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-200/80">
                  <div
                    className={`h-full rounded-full ${
                      cap.isFull
                        ? 'bg-rose-600'
                        : cap.isNearlyFull
                          ? 'bg-amber-500'
                          : 'bg-emerald-600'
                    }`}
                    style={{ width: `${cap.pctFull ?? 0}%` }}
                  />
                </div>
                <span className="shrink-0 text-xs font-bold text-neutral-600 tabular-nums">
                  {cap.isFull ? 'Full' : `${cap.remaining} left`}
                </span>
              </div>
            )}
          </Link>

          {/* Dedicated Iconify SVG Icon Display Area */}
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${theme.badgeBg} ${theme.accentText}`}
            title={ev.icon || ev.name}
          >
            {ev.iconSvg ? (
              <span
                className="inline-flex h-7 w-7 items-center justify-center [&>svg]:h-7 [&>svg]:w-7"
                dangerouslySetInnerHTML={{ __html: ev.iconSvg }}
              />
            ) : fallbackUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={fallbackUrl}
                alt={ev.icon || 'Event icon'}
                className="h-7 w-7"
              />
            ) : (
              <Sparkles className="h-6 w-6" />
            )}
          </div>
        </div>

        {/* Subtle Hairline Divider */}
        <div className="my-4 border-t border-neutral-200/80" />

        {/* Bottom Row: Action Pill Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/events/${ev.id}`}
            className="flex w-full items-center justify-center rounded-full bg-white px-4 py-4 font-bold text-neutral-700 shadow-xs ring-1 ring-neutral-200/80 transition hover:bg-neutral-50"
          >
            Dashboard
          </Link>
          {canBook &&
            (isBookingOpenForEvent(ev.date, ev.endDate) ? (
              <Link
                href={`/desk?eventId=${ev.id}`}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-full bg-white px-4 py-4 font-bold shadow-xs ring-1 ring-neutral-200/80 transition hover:bg-neutral-50 ${theme.accentText}`}
                title="New Booking"
              >
                <Ticket className="h-3.5 w-3.5" />
                Book
              </Link>
            ) : (
              <button
                type="button"
                disabled
                className="flex flex-1 cursor-not-allowed items-center justify-center gap-1.5 rounded-full bg-neutral-100 px-4 py-4 font-bold text-neutral-400 ring-1 ring-neutral-200/80"
                title={`Bookings closed at ${formatBookingClosesLabel(ev.date, ev.endDate)}`}
              >
                <Lock className="h-3.5 w-3.5" />
                Closed
              </button>
            ))}
          {canScan &&
            (ev.isScanOpen === false ? (() => {
              const winState = getEventScanWindowState(ev.date, ev.endDate)
              const lockTitle =
                winState === 'closed'
                  ? `Gate scan closed at ${formatScanClosesLabel(ev.date, ev.endDate)}`
                  : `Gate scan opens ${formatScanOpensLabel(ev.date, ev.endDate)}`
              return (
                <button
                  type="button"
                  disabled
                  className="whitespace-nowrap flex flex-1 cursor-not-allowed items-center justify-center gap-1.5 rounded-full bg-neutral-100 px-4 py-4 font-bold text-neutral-400 ring-1 ring-neutral-200/80"
                  title={lockTitle}
                >
                  <Lock className="h-3.5 w-3.5" />
                  {formatScanLockedButtonLabel(ev.date, ev.endDate)}
                </button>
              )
            })() : (
              <Link
                href={`/scan?eventId=${ev.id}`}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-4 text-white font-bold shadow-xs transition`}
                title="Gate QR Scanner"
                style={{ backgroundColor: theme.hex }}
              >
                <QrCode className="h-3.5 w-3.5" />
                Scan
              </Link>
            ))}
        </div>
      </div>
    </div>
  )
}
