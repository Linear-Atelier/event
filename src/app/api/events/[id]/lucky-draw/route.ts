import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { canBookTickets, canViewEvents } from '@/access/roles'
import { getRequestUser } from '@/lib/auth'
import { fetchEventLuckyDrawData } from '@/lib/lucky-draw'
import type { User } from '@/payload-types'

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getRequestUser(request)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (!canViewEvents(user)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { id } = await context.params
    const eventId = Number(id)
    if (!Number.isInteger(eventId) || eventId <= 0) {
      return NextResponse.json({ error: 'Invalid event ID' }, { status: 400 })
    }

    const payload = await getPayload({ config })
    const data = await fetchEventLuckyDrawData({ payload, user, eventId })
    if (!data) {
      return NextResponse.json({ error: 'Event not found' }, { status: 404 })
    }

    return NextResponse.json(data)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load lucky draw data'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getRequestUser(request)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (!canBookTickets(user)) {
      return NextResponse.json(
        { error: 'Forbidden: Booking Officer or Super Admin role required' },
        { status: 403 },
      )
    }

    const { id } = await context.params
    const eventId = Number(id)
    if (!Number.isInteger(eventId) || eventId <= 0) {
      return NextResponse.json({ error: 'Invalid event ID' }, { status: 400 })
    }

    const body = await request.json()
    const drawMode = body.drawMode === 'guest' ? 'guest' : 'ticket'
    const prizeTitle = String(body.prizeTitle || '').trim() || 'Lucky Draw Prize'
    const entryCode = String(body.entryCode || '').trim()
    const winnerName = String(body.winnerName || '').trim()
    const ticketTypeName = String(body.ticketTypeName || '').trim()
    const tablesSummary = String(body.tablesSummary || '').trim()
    const bookingId = Number(body.bookingId)
    const bookingTicketId = Number(body.bookingTicketId)
    const slotId = body.slotId ? Number(body.slotId) : null

    if (!entryCode || !winnerName || !Number.isInteger(bookingId) || !Number.isInteger(bookingTicketId)) {
      return NextResponse.json(
        { error: 'Missing required winner details.' },
        { status: 400 },
      )
    }

    const payload = await getPayload({ config })
    const created = await payload.create({
      collection: 'lucky-draw-winners',
      user,
      overrideAccess: false,
      data: {
        event: eventId,
        drawMode,
        prizeTitle,
        entryCode,
        winnerName,
        ticketTypeName: ticketTypeName || null,
        tablesSummary: tablesSummary || null,
        booking: bookingId,
        bookingTicket: bookingTicketId,
        checkinSlot: slotId && Number.isInteger(slotId) ? slotId : null,
        drawnBy: Number(user.id),
        drawnAt: new Date().toISOString(),
      },
      depth: 1,
    })

    const drawnByObj = created.drawnBy as User | null | undefined
    const bookingObj = created.booking as { phone?: string | null } | number

    return NextResponse.json({
      winner: {
        id: Number(created.id),
        drawMode: created.drawMode === 'guest' ? 'guest' : 'ticket',
        prizeTitle: created.prizeTitle,
        entryCode: created.entryCode,
        winnerName: created.winnerName,
        ticketTypeName: created.ticketTypeName || '',
        tablesSummary: created.tablesSummary || '',
        holderPhone: typeof bookingObj === 'object' && bookingObj !== null ? bookingObj.phone || '' : '',
        bookingId,
        bookingTicketId,
        slotId: slotId && Number.isInteger(slotId) ? slotId : null,
        drawnByName:
          typeof drawnByObj === 'object' && drawnByObj !== null ? drawnByObj.name : user.name || 'Officer',
        drawnAt: created.drawnAt,
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save winner'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getRequestUser(request)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (!canBookTickets(user)) {
      return NextResponse.json(
        { error: 'Forbidden: Booking Officer or Super Admin role required' },
        { status: 403 },
      )
    }

    const { id } = await context.params
    const eventId = Number(id)
    const { searchParams } = new URL(request.url)
    const winnerId = Number(searchParams.get('winnerId'))

    if (!Number.isInteger(eventId) || !Number.isInteger(winnerId) || winnerId <= 0) {
      return NextResponse.json({ error: 'Invalid eventId or winnerId' }, { status: 400 })
    }

    const payload = await getPayload({ config })
    const existing = await payload
      .findByID({
        collection: 'lucky-draw-winners',
        id: winnerId,
        user,
        overrideAccess: false,
        depth: 0,
      })
      .catch(() => null)

    if (!existing) {
      return NextResponse.json({ error: 'Winner not found' }, { status: 404 })
    }

    const existingEventId =
      typeof existing.event === 'object' && existing.event !== null
        ? Number(existing.event.id)
        : Number(existing.event)
    if (existingEventId !== eventId) {
      return NextResponse.json({ error: 'Winner does not belong to this event' }, { status: 400 })
    }

    await payload.delete({
      collection: 'lucky-draw-winners',
      id: winnerId,
      user,
      overrideAccess: false,
    })

    return NextResponse.json({ ok: true, winnerId })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to remove winner'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
