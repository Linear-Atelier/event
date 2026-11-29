export const SCAN_WINDOW_BEFORE_MS = 2 * 60 * 60 * 1000 // 2 hours before event start
export const SCAN_WINDOW_AFTER_MS = 2 * 60 * 60 * 1000 // 2 hours after event end
export const DEFAULT_CHECKIN_CUTOFF_AFTER_START_MS = 6 * 60 * 60 * 1000 // fallback cutoff if endDate not set

export type ScanWindowState = 'before' | 'open' | 'closed'

export function getISTDateKey(dateInput: Date | string): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput
  if (Number.isNaN(d.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d)
  const year = parts.find((p) => p.type === 'year')?.value || ''
  const month = parts.find((p) => p.type === 'month')?.value || ''
  const day = parts.find((p) => p.type === 'day')?.value || ''
  return `${year}-${month}-${day}`
}

/**
 * Computes the exact gate scanning window:
 *   opensAt  = start - 2 hours
 *   closesAt = endDate ? endDate + 2 hours : start + 6 hours
 */
export function getEventScanWindow(
  eventDate: string,
  eventEndDate?: string | null,
): { start: Date; end: Date; opensAt: Date; closesAt: Date } | null {
  const start = new Date(eventDate)
  if (Number.isNaN(start.getTime())) return null

  const parsedEnd = eventEndDate ? new Date(eventEndDate) : null
  const hasValidEnd =
    Boolean(parsedEnd) &&
    !Number.isNaN(parsedEnd!.getTime()) &&
    parsedEnd!.getTime() >= start.getTime()

  const end = hasValidEnd
    ? parsedEnd!
    : new Date(start.getTime() + DEFAULT_CHECKIN_CUTOFF_AFTER_START_MS)

  return {
    start,
    end,
    opensAt: new Date(start.getTime() - SCAN_WINDOW_BEFORE_MS),
    closesAt: hasValidEnd
      ? new Date(end.getTime() + SCAN_WINDOW_AFTER_MS)
      : new Date(start.getTime() + DEFAULT_CHECKIN_CUTOFF_AFTER_START_MS),
  }
}

export function getEventScanWindowState(
  eventDate: string,
  eventEndDate?: string | null,
  now: Date = new Date(),
): ScanWindowState {
  const win = getEventScanWindow(eventDate, eventEndDate)
  if (!win) return 'closed'
  const nowMs = now.getTime()
  if (nowMs < win.opensAt.getTime()) return 'before'
  if (nowMs > win.closesAt.getTime()) return 'closed'
  return 'open'
}

/**
 * Returns true if the event's calendar date (using endDate if set, else start date)
 * in IST / Asia/Kolkata is strictly before today.
 */
export function isEventPast(
  eventDate: string,
  eventEndDate?: string | null,
  now: Date = new Date(),
): boolean {
  const refDate = eventEndDate || eventDate
  const eventKey = getISTDateKey(refDate)
  const todayKey = getISTDateKey(now)
  if (!eventKey || !todayKey) return false
  return eventKey < todayKey
}

/**
 * Returns true when `now` is on or before the event's end time
 * (endDate if set, otherwise fallback start + 6 hours).
 */
export function isBookingOpenForEvent(
  eventDate: string,
  eventEndDate?: string | null,
  now: Date = new Date(),
): boolean {
  const win = getEventScanWindow(eventDate, eventEndDate)
  if (!win) return false
  return now.getTime() <= win.end.getTime()
}

export function formatBookingClosesLabel(
  eventDate: string,
  eventEndDate?: string | null,
): string {
  const win = getEventScanWindow(eventDate, eventEndDate)
  if (!win) return formatEventDayLabel(eventDate)
  return formatEventDateTimeIST(win.end)
}

/**
 * Returns true when `now` is within [start - 2 hours, (end || start + 4h) + 2 hours].
 */
export function isScanAllowedForEventDate(
  eventDate: string,
  eventEndDate?: string | null,
  now: Date = new Date(),
): boolean {
  return getEventScanWindowState(eventDate, eventEndDate, now) === 'open'
}

export function formatEventDayLabel(eventDate: string): string {
  const d = new Date(eventDate)
  if (Number.isNaN(d.getTime())) return 'event day'
  return d.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatEventDateTimeIST(dateInput: Date | string): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

export function formatTimeIST(dateInput: Date | string): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

/**
 * Returns a concise human-readable label for when scanning opens or closed.
 */
export function formatScanOpensLabel(
  eventDate: string,
  eventEndDate?: string | null,
  now: Date = new Date(),
): string {
  const win = getEventScanWindow(eventDate, eventEndDate)
  if (!win) return formatEventDayLabel(eventDate)
  if (getISTDateKey(win.opensAt) === getISTDateKey(now)) {
    return `Today, ${formatTimeIST(win.opensAt)}`
  }
  return formatEventDateTimeIST(win.opensAt)
}

export function formatScanClosesLabel(
  eventDate: string,
  eventEndDate?: string | null,
): string {
  const win = getEventScanWindow(eventDate, eventEndDate)
  if (!win) return formatEventDayLabel(eventDate)
  return formatEventDateTimeIST(win.closesAt)
}

/**
 * Returns a short button label when Gate Scan is locked on EventCard / Dashboard:
 * - Closed -> "Closed"
 * - Opens today -> "Opens 5:00 pm"
 * - Future day -> "In N days"
 */
export function formatScanLockedButtonLabel(
  eventDate: string,
  eventEndDate?: string | null,
  now: Date = new Date(),
): string {
  const state = getEventScanWindowState(eventDate, eventEndDate, now)
  if (state === 'closed') return 'Closed'

  const win = getEventScanWindow(eventDate, eventEndDate)
  if (win && getISTDateKey(win.opensAt) === getISTDateKey(now)) {
    return `Opens ${formatTimeIST(win.opensAt)}`
  }

  return formatDaysUntilEvent(eventDate, now)
}

/**
 * Returns a short IST calendar-day countdown label until the event date
 * (e.g. "In 1 day", "In 12 days").
 */
export function formatDaysUntilEvent(
  eventDate: string,
  now: Date = new Date(),
): string {
  const eventKey = getISTDateKey(eventDate)
  const todayKey = getISTDateKey(now)
  if (!eventKey || !todayKey) return formatEventDayLabel(eventDate)

  const [ey, em, ed] = eventKey.split('-').map(Number)
  const [ty, tm, td] = todayKey.split('-').map(Number)
  const diffDays = Math.round(
    (Date.UTC(ey, em - 1, ed) - Date.UTC(ty, tm - 1, td)) / 86_400_000,
  )

  if (diffDays <= 0) return 'Today'
  if (diffDays === 1) return 'In 1 day'
  return `In ${diffDays} days`
}
