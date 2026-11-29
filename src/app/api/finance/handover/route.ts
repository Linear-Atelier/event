import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { getRequestUser, userHasRole } from '@/lib/auth'

type HandoverAction = 'confirm_received' | 'reset_with_officer'

export async function POST(request: Request) {
  try {
    const user = await getRequestUser(request)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const isTreasurer = userHasRole(user, ['treasurer', 'super_admin'])
    if (!isTreasurer) {
      return NextResponse.json(
        { error: 'Forbidden: Only Treasurer or Super Admin can update receipt status.' },
        { status: 403 },
      )
    }

    const body = await request.json()
    const action = body.action as HandoverAction
    if (action !== 'confirm_received' && action !== 'reset_with_officer') {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }

    const eventId = Number(body.eventId)
    if (!Number.isInteger(eventId) || eventId <= 0) {
      return NextResponse.json(
        { error: 'A valid eventId is required. Reconciliation must be performed per event.' },
        { status: 400 },
      )
    }

    const bookingIds: number[] = Array.isArray(body.bookingIds)
      ? body.bookingIds.map(Number).filter((n: number) => !Number.isNaN(n))
      : body.bookingId
        ? [Number(body.bookingId)]
        : []

    if (bookingIds.length === 0) {
      return NextResponse.json({ error: 'No booking IDs provided' }, { status: 400 })
    }

    const payload = await getPayload({ config })
    const uniqueBookingIds = Array.from(new Set(bookingIds))
    const checkRes = await payload.find({
      collection: 'bookings',
      user,
      overrideAccess: false,
      depth: 0,
      where: { id: { in: uniqueBookingIds } },
      limit: uniqueBookingIds.length,
    })

    const hasMismatch =
      checkRes.docs.length !== uniqueBookingIds.length ||
      checkRes.docs.some((b) => {
        const bEventId = typeof b.event === 'object' && b.event !== null ? b.event.id : b.event
        return Number(bEventId) !== eventId
      })

    if (hasMismatch) {
      return NextResponse.json(
        { error: 'All bookings must belong to the selected event.' },
        { status: 400 },
      )
    }

    const nowIso = new Date().toISOString()
    const updatedIds: number[] = []

    for (const id of uniqueBookingIds) {
      if (action === 'confirm_received') {
        await payload.update({
          collection: 'bookings',
          id,
          user,
          overrideAccess: false,
          data: {
            settlementStatus: 'received_by_treasurer',
            treasurerVerified: true,
            treasurerVerifiedAt: nowIso,
            treasurerVerifiedBy: user.id,
          },
        })
        updatedIds.push(id)
      } else {
        await payload.update({
          collection: 'bookings',
          id,
          user,
          overrideAccess: false,
          data: {
            settlementStatus: 'with_officer',
            transferredAt: null,
            transferredBy: null,
            treasurerVerified: false,
            treasurerVerifiedAt: null,
            treasurerVerifiedBy: null,
          },
        })
        updatedIds.push(id)
      }
    }

    return NextResponse.json({
      success: true,
      action,
      updatedIds,
      timestamp: nowIso,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Receipt update failed'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
