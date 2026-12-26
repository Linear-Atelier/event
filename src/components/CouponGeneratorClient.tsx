'use client'

import React, { useMemo, useState } from 'react'
import { Printer, Scissors, Utensils } from 'lucide-react'
import { getEventColorTheme } from '@/lib/event-colors'
import {
  Button,
  Card,
  FieldLabel,
  PageHeader,
  TextInput,
} from '@/components/ui/primitives'

export interface CouponGuestItem {
  name: string
  bookingCode: string
  ticketCode: string
  ticketTypeName: string
  tablesSummary: string
}

interface CouponEventInfo {
  id: number
  code: string
  name: string
  date: string
  venue: string
  maxCapacity: number | null
  color: string | null
  bookedPax: number
}

type GridDensity = '24' | '18' | '10'

const COUPON_PRESETS = [
  {
    key: 'dinner',
    label: 'Dinner',
    title: 'DINNER COUPON',
    subtitle: 'Admit One · Buffet Counter',
    prefix: 'D-',
  },
  {
    key: 'drinks',
    label: 'Drinks',
    title: 'DRINKS COUPON',
    subtitle: 'Valid for 1 Beverage',
    prefix: 'B-',
  },
  {
    key: 'hightea',
    label: 'High Tea',
    title: 'HIGH TEA COUPON',
    subtitle: 'Snacks & Tea / Coffee',
    prefix: 'T-',
  },
  {
    key: 'kids',
    label: 'Kids Meal',
    title: 'KIDS MEAL COUPON',
    subtitle: 'Valid for 1 Child Meal',
    prefix: 'K-',
  },
  {
    key: 'parking',
    label: 'Parking',
    title: 'PARKING PASS',
    subtitle: 'Event Vehicle Entry',
    prefix: 'P-',
  },
] as const

const PAPER_SWATCHES = [
  { key: 'white', label: 'White', bg: 'bg-white' },
  { key: 'pink', label: 'Pink', bg: 'bg-pink-100' },
  { key: 'yellow', label: 'Yellow', bg: 'bg-amber-100' },
  { key: 'blue', label: 'Sky Blue', bg: 'bg-sky-100' },
  { key: 'green', label: 'Mint Green', bg: 'bg-emerald-100' },
  { key: 'peach', label: 'Peach', bg: 'bg-orange-100' },
] as const

const GRID_OPTIONS: Array<{
  value: GridDensity
  label: string
  sub: string
  perPage: number
  colsClass: string
  sheetClass: string
}> = [
    {
      value: '24',
      label: '24 / Page (3 × 8)',
      sub: 'Compact · 64 × 33 mm',
      perPage: 24,
      colsClass: 'grid-cols-2 sm:grid-cols-3',
      sheetClass: 'coupon-print-sheet--24',
    },
    {
      value: '18',
      label: '18 / Page (3 × 6)',
      sub: 'Standard · 64 × 44 mm',
      perPage: 18,
      colsClass: 'grid-cols-2 sm:grid-cols-3',
      sheetClass: 'coupon-print-sheet--18',
    },
    {
      value: '10',
      label: '10 / Page (2 × 5)',
      sub: 'Large · 96 × 53 mm',
      perPage: 10,
      colsClass: 'grid-cols-1 sm:grid-cols-2',
      sheetClass: 'coupon-print-sheet--10',
    },
  ]

function chunkArray<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size))
  }
  return out
}

export function CouponGeneratorClient({
  event,
  guests = [],
}: {
  event: CouponEventInfo
  guests?: CouponGuestItem[]
}) {
  const eventTheme = getEventColorTheme(event.color)

  const defaultQty = useMemo(() => {
    if (event.bookedPax > 0) return Math.min(1500, event.bookedPax)
    if (event.maxCapacity && event.maxCapacity > 0) return Math.min(1500, event.maxCapacity)
    return 100
  }, [event.bookedPax, event.maxCapacity])

  const [activePreset, setActivePreset] = useState<string>('dinner')
  const [title, setTitle] = useState('DINNER COUPON')
  const [subtitle, setSubtitle] = useState('Admit One · Buffet Counter')
  const [quantityInput, setQuantityInput] = useState(String(defaultQty))
  const [startSerialInput, setStartSerialInput] = useState('1')
  const [serialPrefix, setSerialPrefix] = useState(`${event.code}-D-`)
  const [showSerial, setShowSerial] = useState(true)
  const [includeGuestNames, setIncludeGuestNames] = useState(true)
  const [showStub, setShowStub] = useState(true)
  const [showEventMeta, setShowEventMeta] = useState(true)
  const [showOrgHeader, setShowOrgHeader] = useState(true)
  const [density, setDensity] = useState<GridDensity>('24')
  const [paperSwatch, setPaperSwatch] = useState<(typeof PAPER_SWATCHES)[number]['key']>('pink')

  const gridConfig = useMemo(
    () => GRID_OPTIONS.find((g) => g.value === density) || GRID_OPTIONS[0],
    [density],
  )

  const quantity = useMemo(() => {
    const parsed = Math.floor(Number(quantityInput) || 0)
    return Math.max(0, Math.min(1500, parsed))
  }, [quantityInput])

  const startSerial = useMemo(() => {
    const parsed = Math.floor(Number(startSerialInput) || 1)
    return Math.max(1, parsed)
  }, [startSerialInput])

  const formattedEventDate = useMemo(() => {
    const d = new Date(event.date)
    if (Number.isNaN(d.getTime())) return ''
    return d.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  }, [event.date])

  const coupons = useMemo(() => {
    const padWidth = Math.max(3, String(startSerial + quantity).length)
    return Array.from({ length: quantity }, (_, i) => {
      const num = startSerial + i
      const serialCode = `${serialPrefix}${String(num).padStart(padWidth, '0')}`
      const guest = includeGuestNames && i < guests.length ? guests[i] : null
      return {
        idx: i + 1,
        num,
        serialCode,
        guestName: guest ? guest.name : '',
        bookingCode: guest ? guest.bookingCode : '',
        ticketCode: guest ? guest.ticketCode : '',
      }
    })
  }, [quantity, startSerial, serialPrefix, includeGuestNames, guests])

  const pages = useMemo(
    () => chunkArray(coupons, gridConfig.perPage),
    [coupons, gridConfig.perPage],
  )

  const previewBgClass =
    PAPER_SWATCHES.find((s) => s.key === paperSwatch)?.bg || 'bg-white'

  function applyPreset(presetKey: string) {
    const found = COUPON_PRESETS.find((p) => p.key === presetKey)
    if (!found) return
    setActivePreset(found.key)
    setTitle(found.title)
    setSubtitle(found.subtitle)
    setSerialPrefix(`${event.code}-${found.prefix}`)
  }

  return (
    <>
      {/* INTERACTIVE BUILDER UI (hidden when printing) */}
      <div className="space-y-5 print:hidden no-print">
        <PageHeader
          backHref={`/events/${event.id}`}
          backLabel={event.name}
          title="Coupon PDF Generator"
          badge={
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold uppercase tracking-wide ${eventTheme.badgeBg} ${eventTheme.badgeText}`}
            >
              {event.code}
            </span>
          }
          subtitle="Monochrome black-ink A4 cut-sheets designed for printing on colored paper."
          actions={
            <Button
              type="button"
              variant="primary"
              disabled={quantity === 0}
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4" />
              Print / Save A4 PDF
            </Button>
          }
        />

        <Card className="space-y-5">
          {/* Quick Presets */}
          <div className="space-y-2">
            <div className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
              Coupon Type Preset
            </div>
            <div className="flex flex-wrap gap-2">
              {COUPON_PRESETS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => applyPreset(p.key)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${activePreset === p.key
                    ? 'border-neutral-950 bg-neutral-950 text-white'
                    : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100'
                    }`}
                >
                  <Utensils className="h-3.5 w-3.5" />
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Text Fields */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="cp-title">Coupon Title</FieldLabel>
              <TextInput
                id="cp-title"
                value={title}
                onChange={(e) => {
                  setActivePreset('custom')
                  setTitle(e.target.value)
                }}
                placeholder="e.g. DINNER COUPON"
              />
            </div>
            <div>
              <FieldLabel htmlFor="cp-sub">Subtitle / Counter Note</FieldLabel>
              <TextInput
                id="cp-sub"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="e.g. Admit One · Buffet Counter"
              />
            </div>
          </div>

          {/* Quantity & Serials */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <FieldLabel htmlFor="cp-qty">Quantity (max 1,500)</FieldLabel>
              <TextInput
                id="cp-qty"
                type="number"
                min={1}
                max={1500}
                value={quantityInput}
                onChange={(e) => setQuantityInput(e.target.value)}
              />
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {event.bookedPax > 0 && (
                  <button
                    type="button"
                    onClick={() => setQuantityInput(String(event.bookedPax))}
                    className="rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-bold text-neutral-700 hover:bg-neutral-200"
                  >
                    Booked ({event.bookedPax})
                  </button>
                )}
                {event.maxCapacity && (
                  <button
                    type="button"
                    onClick={() => setQuantityInput(String(event.maxCapacity))}
                    className="rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-bold text-neutral-700 hover:bg-neutral-200"
                  >
                    Capacity ({event.maxCapacity})
                  </button>
                )}
                {[50, 100, 200, 300].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuantityInput(String(q))}
                    className="rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-bold text-neutral-700 hover:bg-neutral-200"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="cp-start">Start Serial #</FieldLabel>
              <TextInput
                id="cp-start"
                type="number"
                min={1}
                value={startSerialInput}
                onChange={(e) => setStartSerialInput(e.target.value)}
                disabled={!showSerial}
              />
            </div>

            <div>
              <FieldLabel htmlFor="cp-prefix">Serial Prefix</FieldLabel>
              <TextInput
                id="cp-prefix"
                value={serialPrefix}
                onChange={(e) => setSerialPrefix(e.target.value)}
                placeholder="e.g. XMAS26-D-"
                disabled={!showSerial}
              />
            </div>
          </div>

          {/* A4 Layout Density */}
          <div className="space-y-2 border-t border-neutral-100 pt-4">
            <div className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
              A4 Cut-Grid Layout
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {GRID_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDensity(opt.value)}
                  className={`flex flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition ${density === opt.value
                    ? 'border-neutral-950 bg-neutral-950 text-white'
                    : 'border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50'
                    }`}
                >
                  <span className="text-sm font-extrabold">{opt.label}</span>
                  <span
                    className={`text-[11px] font-semibold ${density === opt.value ? 'text-neutral-300' : 'text-neutral-500'
                      }`}
                  >
                    {opt.sub}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Print Options */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-neutral-100 pt-4 text-sm">
            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-neutral-800">
              <input
                type="checkbox"
                checked={includeGuestNames}
                onChange={(e) => setIncludeGuestNames(e.target.checked)}
                className="h-4 w-4 rounded accent-neutral-950"
              />
              <span>Include guest names ({guests.length})</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-neutral-800">
              <input
                type="checkbox"
                checked={showSerial}
                onChange={(e) => setShowSerial(e.target.checked)}
                className="h-4 w-4 rounded accent-neutral-950"
              />
              <span>Show serial numbers</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-neutral-800">
              <input
                type="checkbox"
                checked={showStub}
                onChange={(e) => setShowStub(e.target.checked)}
                className="h-4 w-4 rounded accent-neutral-950"
              />
              <span>Include counter tear-off stub</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-neutral-800">
              <input
                type="checkbox"
                checked={showOrgHeader}
                onChange={(e) => setShowOrgHeader(e.target.checked)}
                className="h-4 w-4 rounded accent-neutral-950"
              />
              <span>AIAIA Cochin header</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-neutral-800">
              <input
                type="checkbox"
                checked={showEventMeta}
                onChange={(e) => setShowEventMeta(e.target.checked)}
                className="h-4 w-4 rounded accent-neutral-950"
              />
              <span>Event name &amp; date</span>
            </label>
          </div>
        </Card>

        {/* Screen Preview */}
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-extrabold text-neutral-950">
                <Scissors className="h-4 w-4 text-neutral-700" />
                A4 Colored-Paper Preview
              </h2>
              <p className="text-sm text-neutral-600">
                <strong>{quantity}</strong> coupons across <strong>{pages.length}</strong> A4{' '}
                {pages.length === 1 ? 'page' : 'pages'} ({gridConfig.perPage} per page · black ink
                only, transparent background).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-bold text-neutral-500">Paper preview:</span>
              {PAPER_SWATCHES.map((sw) => (
                <button
                  key={sw.key}
                  type="button"
                  title={`${sw.label} paper preview`}
                  onClick={() => setPaperSwatch(sw.key)}
                  className={`h-6 w-6 rounded-full border transition ${sw.bg} ${paperSwatch === sw.key
                    ? 'border-neutral-950 ring-2 ring-neutral-950 ring-offset-1'
                    : 'border-neutral-300'
                    }`}
                />
              ))}
            </div>
          </div>

          {pages.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 py-10 text-center text-sm font-semibold text-neutral-500">
              Enter a quantity of at least 1 coupon to preview.
            </div>
          ) : (
            <div className={`rounded-xl border border-neutral-300 p-3 transition-colors ${previewBgClass}`}>
              <div className="mb-2 text-xs font-bold text-neutral-700">
                Page 1 of {pages.length} — black ink only (background color is previewed for colored
                A4 paper)
              </div>
              <div className={`grid gap-1.5 ${gridConfig.colsClass}`}>
                {pages[0].map((c) => (
                  <div
                    key={c.idx}
                    className="flex min-h-24 items-stretch border border-dashed border-neutral-900 bg-transparent text-neutral-950"
                  >
                    {showStub && (
                      <div className="flex w-10 shrink-0 flex-col items-center justify-between border-r border-dashed border-neutral-800 px-1 py-2 text-center">
                        <span className="text-[8px] font-black uppercase tracking-wider text-neutral-800">
                          STUB
                        </span>
                        <span className="font-mono text-[9px] font-black leading-tight break-all">
                          {showSerial ? c.serialCode : event.code}
                        </span>
                        <span className="text-[7px] font-bold uppercase text-neutral-700">
                          {c.ticketCode || event.code}
                        </span>
                      </div>
                    )}
                    <div className="flex min-w-0 flex-1 flex-col justify-between p-2 text-center">
                      <div className="flex items-center justify-between gap-1 text-[8.5px] font-extrabold uppercase tracking-wider text-neutral-900">
                        <span className="inline-flex min-w-0 items-center gap-1">
                          {showOrgHeader && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src="/AIAIA%20Logo.png"
                              alt="AIAIA"
                              className="h-5 w-5 shrink-0 object-contain grayscale contrast-125"
                            />
                          )}
                          <span className="truncate">
                            {showOrgHeader ? 'AIAIA Cochin Branch' : event.code}
                          </span>
                        </span>
                        {showSerial && (
                          <span className="font-mono text-[9px] font-black">{c.serialCode}</span>
                        )}
                      </div>
                      <div className="my-1">
                        <div className="text-sm font-black uppercase tracking-wide leading-tight">
                          {title.trim() || 'COUPON'}
                        </div>
                        {subtitle.trim() && (
                          <div className="mt-0.5 text-[10px] font-bold text-neutral-800">
                            {subtitle.trim()}
                          </div>
                        )}
                        {includeGuestNames && (
                          <div className="mt-1 flex min-h-4 items-center justify-center gap-1.5 truncate text-xs font-extrabold text-neutral-950">
                            {c.ticketCode && (
                              <span className="rounded border border-neutral-900 px-1 py-0.2 font-mono text-[9.5px] font-black">
                                {c.ticketCode}
                              </span>
                            )}
                            <span className="truncate">{c.guestName}</span>
                          </div>
                        )}
                      </div>
                      <div className="truncate border-t border-neutral-800/40 pt-1 text-[8.5px] font-bold text-neutral-800">
                        {showEventMeta
                          ? `${event.name}${formattedEventDate ? ` · ${formattedEventDate}` : ''}`
                          : 'Valid for Event Day Only'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* DEDICATED PRINT-ONLY A4 SHEETS (Monochrome black ink, transparent fill for colored paper) */}
      <div className="hidden print:block coupon-print-root">
        {pages.map((pageCoupons, pageIdx) => (
          <section key={pageIdx} className={`coupon-print-sheet ${gridConfig.sheetClass}`}>
            {pageCoupons.map((c) => (
              <div key={c.idx} className="coupon-slip">
                {showStub && (
                  <div className="coupon-slip-stub">
                    <span className="text-[7px] font-black uppercase tracking-widest">STUB</span>
                    <span className="font-mono text-[8.5px] font-black leading-tight break-all text-center">
                      {showSerial ? c.serialCode : event.code}
                    </span>
                    <span className="text-[7px] font-bold uppercase">
                      {c.ticketCode || event.code}
                    </span>
                  </div>
                )}
                <div className="coupon-slip-body">
                  <div className="flex items-center justify-between gap-1 text-[7.5px] font-black uppercase tracking-wider">
                    <span className="inline-flex min-w-0 items-center gap-1">
                      {showOrgHeader && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src="/AIAIA%20Logo.png"
                          alt="AIAIA"
                          className="h-5 w-5 shrink-0 object-contain grayscale contrast-125"
                        />
                      )}
                      <span className="truncate">
                        {showOrgHeader ? 'AIAIA Cochin Branch' : event.code}
                      </span>
                    </span>
                    {showSerial && (
                      <span className="font-mono text-[8.5px] font-black">{c.serialCode}</span>
                    )}
                  </div>

                  <div className="my-auto py-0.5 text-center">
                    <div
                      className={`font-black uppercase tracking-wide leading-tight ${density === '10'
                        ? 'text-[16px]'
                        : density === '18'
                          ? 'text-[13px]'
                          : 'text-[11.5px]'
                        }`}
                    >
                      {title.trim() || 'COUPON'}
                    </div>
                    {subtitle.trim() && (
                      <div
                        className={`mt-0.5 font-bold ${density === '10' ? 'text-[10.5px]' : 'text-[8.5px]'
                          }`}
                      >
                        {subtitle.trim()}
                      </div>
                    )}
                    {includeGuestNames && (
                      <div
                        className={`mt-0.5 flex items-center justify-center gap-1 truncate font-extrabold ${density === '10'
                          ? 'min-h-[15px] text-[12px]'
                          : 'min-h-[12px] text-[9.5px]'
                          }`}
                      >
                        {c.ticketCode && (
                          <span
                            className={`rounded border border-black px-1 font-mono font-black ${density === '10' ? 'text-[9.5px]' : 'text-[7.5px]'
                              }`}
                          >
                            {c.ticketCode}
                          </span>
                        )}
                        <span className="truncate">{c.guestName}</span>
                      </div>
                    )}
                  </div>

                  <div className="truncate border-t border-black pt-0.5 text-center text-[7.5px] font-bold">
                    {showEventMeta
                      ? `${event.name}${formattedEventDate ? ` · ${formattedEventDate}` : ''}`
                      : 'Valid for Event Day Only'}
                  </div>
                </div>
              </div>
            ))}
          </section>
        ))}
      </div>
    </>
  )
}
