import type { Payload } from 'payload'
import type { Booking, User } from '@/payload-types'

export type DrawMode = 'ticket' | 'guest'

export interface LuckyDrawTicketEntry {
  key: string
  bookingTicketId: number
  bookingId: number
  bookingCode: string
  entryCode: string
  displayName: string
  ticketTypeName: string
  paxCount: number
  checkedInPax: number
  tablesSummary: string
  holderName: string
  holderPhone: string
  bookingStatus: 'confirmed' | 'pay_at_door'
  isComplimentary: boolean
  isCheckedIn: boolean
}

export interface LuckyDrawGuestEntry {
  key: string
  slotId: number
  bookingTicketId: number
  bookingId: number
  bookingCode: string
  entryCode: string
  displayName: string
  ticketTypeName: string
  tablesSummary: string
  holderName: string
  holderPhone: string
  bookingStatus: 'confirmed' | 'pay_at_door'
  isComplimentary: boolean
  isCheckedIn: boolean
}

export interface LuckyDrawWinnerRow {
  id: number
  drawMode: DrawMode
  prizeTitle: string
  entryCode: string
  winnerName: string
  ticketTypeName: string
  tablesSummary: string
  holderPhone: string
  bookingId: number
  bookingTicketId: number
  slotId: number | null
  drawnByName: string
  drawnAt: string
}

export interface EventLuckyDrawPayload {
  event: {
    id: number
    code: string
    name: string
    date: string
    endDate: string | null
    venue: string
    color: string | null
  }
  ticketEntries: LuckyDrawTicketEntry[]
  guestEntries: LuckyDrawGuestEntry[]
  ticketTypes: string[]
  winners: LuckyDrawWinnerRow[]
  syncedAt: string
}

export async function fetchEventLuckyDrawData(params: {
  payload: Payload
  user: User
  eventId: number
}): Promise<EventLuckyDrawPayload | null> {
  const { payload, user, eventId } = params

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
    return null
  }

  if (!event) return null

  const bookingsRes = await payload.find({
    collection: 'bookings',
    user,
    overrideAccess: false,
    where: {
      and: [
        { event: { equals: eventId } },
        { status: { in: ['confirmed', 'pay_at_door'] } },
      ],
    },
    sort: 'bookingCode',
    limit: 3000,
    depth: 0,
  })

  const bookingMap = new Map<number, Booking>()
  const bookingIds: number[] = []
  for (const b of bookingsRes.docs) {
    const bId = Number(b.id)
    bookingMap.set(bId, b)
    bookingIds.push(bId)
  }

  const [ticketsRes, bookingTablesRes, slotsRes, winnersRes] = await Promise.all([
    bookingIds.length > 0
      ? payload.find({
          collection: 'booking-tickets',
          user,
          overrideAccess: false,
          where: { booking: { in: bookingIds } },
          sort: 'ticketCode',
          limit: 10000,
          depth: 0,
        })
      : Promise.resolve({ docs: [] }),
    bookingIds.length > 0
      ? payload.find({
          collection: 'booking-tables',
          user,
          overrideAccess: false,
          where: { booking: { in: bookingIds } },
          sort: 'tableLabel',
          limit: 10000,
          depth: 0,
        })
      : Promise.resolve({ docs: [] }),
    bookingIds.length > 0
      ? payload.find({
          collection: 'ticket-checkin-slots',
          user,
          overrideAccess: false,
          where: { booking: { in: bookingIds } },
          sort: 'slotIndex',
          limit: 20000,
          depth: 0,
        })
      : Promise.resolve({ docs: [] }),
    payload.find({
      collection: 'lucky-draw-winners',
      user,
      overrideAccess: false,
      where: { event: { equals: eventId } },
      sort: '-drawnAt',
      limit: 500,
      depth: 1,
    }),
  ])

  const tablesByBooking = new Map<number, string[]>()
  for (const bt of bookingTablesRes.docs) {
    const bId = typeof bt.booking === 'object' && bt.booking !== null ? Number(bt.booking.id) : Number(bt.booking)
    const list = tablesByBooking.get(bId) || []
    if (bt.tableLabel && !list.includes(bt.tableLabel)) {
      list.push(bt.tableLabel)
    }
    tablesByBooking.set(bId, list)
  }

  const slotsByTicket = new Map<number, typeof slotsRes.docs>()
  for (const s of slotsRes.docs) {
    const tId =
      typeof s.bookingTicket === 'object' && s.bookingTicket !== null
        ? Number(s.bookingTicket.id)
        : Number(s.bookingTicket)
    const list = slotsByTicket.get(tId) || []
    list.push(s)
    slotsByTicket.set(tId, list)
  }
  for (const list of slotsByTicket.values()) {
    list.sort((a, b) => Number(a.slotIndex || 0) - Number(b.slotIndex || 0))
  }

  const ticketTypeSet = new Set<string>()
  const ticketEntries: LuckyDrawTicketEntry[] = []
  const guestEntries: LuckyDrawGuestEntry[] = []

  for (const ticket of ticketsRes.docs) {
    const bId =
      typeof ticket.booking === 'object' && ticket.booking !== null
        ? Number(ticket.booking.id)
        : Number(ticket.booking)
    const booking = bookingMap.get(bId)
    if (!booking) continue

    const ticketId = Number(ticket.id)
    const ticketTypeName = (ticket.ticketTypeName || 'Ticket').trim()
    ticketTypeSet.add(ticketTypeName)

    const tbls = tablesByBooking.get(bId) || []
    const tablesSummary = tbls.length > 0 ? tbls.join(', ') : ''
    const isComplimentary = booking.paymentMode === 'COMPLIMENTARY'
    const bookingStatus: 'confirmed' | 'pay_at_door' =
      booking.status === 'pay_at_door' ? 'pay_at_door' : 'confirmed'

    const ticketSlots = slotsByTicket.get(ticketId) || []
    const checkedInPax = ticketSlots.filter((s) => Boolean(s.checkedInAt)).length

    const slotNames = ticketSlots
      .map((s) => (s.attendeeName || s.label.split(' — ')[0] || '').trim())
      .filter(Boolean)

    const fallbackTicketNames = (ticket.attendeeNames || '')
      .split(',')
      .map((n) => n.trim())
      .filter(Boolean)

    const combinedNames =
      slotNames.length > 0
        ? slotNames.join(' & ')
        : fallbackTicketNames.length > 0
          ? fallbackTicketNames.join(' & ')
          : booking.holderName

    ticketEntries.push({
      key: `ticket-${ticketId}`,
      bookingTicketId: ticketId,
      bookingId: bId,
      bookingCode: booking.bookingCode,
      entryCode: ticket.ticketCode,
      displayName: combinedNames,
      ticketTypeName,
      paxCount: Number(ticket.paxCount) || Math.max(1, ticketSlots.length),
      checkedInPax,
      tablesSummary,
      holderName: booking.holderName,
      holderPhone: booking.phone || '',
      bookingStatus,
      isComplimentary,
      isCheckedIn: checkedInPax > 0,
    })

    if (ticketSlots.length > 0) {
      const isMulti = ticketSlots.length > 1 || (Number(ticket.paxCount) || 1) > 1
      for (const slot of ticketSlots) {
        const slotId = Number(slot.id)
        const guestName =
          (slot.attendeeName || slot.label.split(' — ')[0] || '').trim() || booking.holderName
        const entryCode = isMulti
          ? `${ticket.ticketCode}-${slot.slotIndex}`
          : ticket.ticketCode

        guestEntries.push({
          key: `slot-${slotId}`,
          slotId,
          bookingTicketId: ticketId,
          bookingId: bId,
          bookingCode: booking.bookingCode,
          entryCode,
          displayName: guestName,
          ticketTypeName,
          tablesSummary,
          holderName: booking.holderName,
          holderPhone: booking.phone || '',
          bookingStatus,
          isComplimentary,
          isCheckedIn: Boolean(slot.checkedInAt),
        })
      }
    }
  }

  const winners: LuckyDrawWinnerRow[] = winnersRes.docs.map((w) => {
    const bookingRef = w.booking as Booking | number
    const bId = typeof bookingRef === 'object' && bookingRef !== null ? Number(bookingRef.id) : Number(bookingRef)
    const bookingObj = bookingMap.get(bId) || (typeof bookingRef === 'object' && bookingRef !== null ? bookingRef : null)

    const ticketRef = w.bookingTicket as { id: number } | number
    const tId = typeof ticketRef === 'object' && ticketRef !== null ? Number(ticketRef.id) : Number(ticketRef)

    const slotRef = w.checkinSlot as { id: number } | number | null | undefined
    const sId =
      slotRef === null || slotRef === undefined
        ? null
        : typeof slotRef === 'object'
          ? Number(slotRef.id)
          : Number(slotRef)

    const drawnByObj = w.drawnBy as User | null | undefined

    return {
      id: Number(w.id),
      drawMode: w.drawMode === 'guest' ? 'guest' : 'ticket',
      prizeTitle: w.prizeTitle,
      entryCode: w.entryCode,
      winnerName: w.winnerName,
      ticketTypeName: w.ticketTypeName || '',
      tablesSummary: w.tablesSummary || '',
      holderPhone: bookingObj?.phone || '',
      bookingId: bId,
      bookingTicketId: tId,
      slotId: sId,
      drawnByName: typeof drawnByObj === 'object' && drawnByObj !== null ? drawnByObj.name : 'Officer',
      drawnAt: w.drawnAt,
    }
  })

  return {
    event: {
      id: Number(event.id),
      code: event.code,
      name: event.name,
      date: event.date,
      endDate: event.endDate || null,
      venue: event.venue,
      color: event.color || 'sky',
    },
    ticketEntries,
    guestEntries,
    ticketTypes: Array.from(ticketTypeSet).sort((a, b) => a.localeCompare(b)),
    winners,
    syncedAt: new Date().toISOString(),
  }
}
