import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { isSuperAdminUser } from '@/access/roles'
import { getRequestUser } from '@/lib/auth'
import { normalizeMemberTitle, recomputeMemberSubsStatus } from '@/lib/member-subscriptions'

export async function POST(request: Request) {
  try {
    const user = await getRequestUser(request)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (!isSuperAdminUser(user)) {
      return NextResponse.json({ error: 'Forbidden: Super Admin role required' }, { status: 403 })
    }

    const body = await request.json()
    const slotId = Number(body.slotId)
    const action = String(body.action || 'approve')

    if (!Number.isInteger(slotId) || slotId <= 0) {
      return NextResponse.json({ error: 'Valid slotId is required.' }, { status: 400 })
    }

    const payload = await getPayload({ config })

    const slot = await payload
      .findByID({
        collection: 'ticket-checkin-slots',
        id: slotId,
        user,
        overrideAccess: false,
        depth: 0,
      })
      .catch(() => null)

    if (!slot) {
      return NextResponse.json({ error: 'Booking check-in slot not found.' }, { status: 404 })
    }

    if (action === 'dismiss') {
      await payload.update({
        collection: 'ticket-checkin-slots',
        id: slotId,
        user,
        overrideAccess: false,
        data: {
          childMemberDismissed: true,
        },
      })
      return NextResponse.json({ ok: true, action: 'dismiss', slotId })
    }

    if (action === 'link_existing') {
      const existingChildMemberId = Number(body.existingChildMemberId)
      if (!Number.isInteger(existingChildMemberId) || existingChildMemberId <= 0) {
        return NextResponse.json(
          { error: 'Select an existing Child Member to link.' },
          { status: 400 },
        )
      }

      const childDoc = await payload
        .findByID({
          collection: 'members',
          id: existingChildMemberId,
          user,
          overrideAccess: false,
          depth: 0,
        })
        .catch(() => null)

      if (!childDoc || !childDoc.isChildMember) {
        return NextResponse.json(
          { error: 'Selected member is not an active Child Member.' },
          { status: 400 },
        )
      }

      await payload.update({
        collection: 'ticket-checkin-slots',
        id: slotId,
        user,
        overrideAccess: false,
        data: {
          member: Number(childDoc.id),
          childMemberDismissed: false,
        },
      })

      return NextResponse.json({
        ok: true,
        action: 'link_existing',
        slotId,
        member: {
          id: Number(childDoc.id),
          memberCode: childDoc.memberCode || null,
          fullName: childDoc.fullName,
        },
      })
    }

    if (action !== 'approve') {
      return NextResponse.json({ error: 'Invalid action.' }, { status: 400 })
    }

    const firstName = String(body.firstName || '').trim()
    const surname = String(body.surname || '').trim()
    const fullName = [firstName, surname].filter(Boolean).join(' ')
    if (!fullName) {
      return NextResponse.json({ error: 'Child Name is required.' }, { status: 400 })
    }

    const parentOneId = body.parentOneId ? Number(body.parentOneId) : null
    const parentTwoId = body.parentTwoId ? Number(body.parentTwoId) : null

    if (!parentOneId || !Number.isInteger(parentOneId) || parentOneId <= 0) {
      return NextResponse.json(
        { error: 'Parent Member 1 is required to approve a Child Member.' },
        { status: 400 },
      )
    }
    if (parentTwoId && parentTwoId === parentOneId) {
      return NextResponse.json(
        { error: 'Parent Member 1 and Parent Member 2 must be different.' },
        { status: 400 },
      )
    }

    const p1 = await payload
      .findByID({
        collection: 'members',
        id: parentOneId,
        user,
        overrideAccess: false,
        depth: 0,
      })
      .catch(() => null)

    if (!p1) {
      return NextResponse.json({ error: 'Parent Member 1 was not found.' }, { status: 404 })
    }
    if (p1.isChildMember) {
      return NextResponse.json(
        { error: 'Parent Member 1 must be a regular adult member.' },
        { status: 400 },
      )
    }

    if (parentTwoId) {
      const p2 = await payload
        .findByID({
          collection: 'members',
          id: parentTwoId,
          user,
          overrideAccess: false,
          depth: 0,
        })
        .catch(() => null)
      if (!p2) {
        return NextResponse.json({ error: 'Parent Member 2 was not found.' }, { status: 404 })
      }
      if (p2.isChildMember) {
        return NextResponse.json(
          { error: 'Parent Member 2 must be a regular adult member.' },
          { status: 400 },
        )
      }
    }

    let resolvedHandlerId = body.handlerId ? Number(body.handlerId) : null
    if (!resolvedHandlerId && p1.handler) {
      resolvedHandlerId =
        typeof p1.handler === 'object' && p1.handler !== null
          ? Number(p1.handler.id)
          : Number(p1.handler)
    }

    const title = normalizeMemberTitle(body.title)
    const dob = body.dob ? String(body.dob).trim() : null
    const nickname = body.nickname ? String(body.nickname).trim() : null
    const phone = body.phone ? String(body.phone).trim() : null

    const latest = await payload.find({
      collection: 'members',
      overrideAccess: true,
      sort: '-id',
      limit: 1,
      depth: 0,
    })
    const nextNum = (latest.docs[0]?.id ? Number(latest.docs[0].id) : 0) + 1
    const memberCode = `CHD-${String(nextNum).padStart(3, '0')}`

    const createdChild = await payload.create({
      collection: 'members',
      user,
      overrideAccess: false,
      data: {
        memberCode,
        title,
        firstName: firstName || fullName,
        surname: surname || null,
        nickname,
        fullName,
        subscriptionAmount: 0,
        handler: resolvedHandlerId,
        phone,
        dob,
        youth: false,
        spouseOfMember: false,
        childOfMember: false,
        isChildMember: true,
        parentOne: parentOneId,
        parentTwo: parentTwoId || null,
        isArchived: false,
        subsStatus: 'arrears',
      },
    })

    const synced = await recomputeMemberSubsStatus(payload, Number(createdChild.id))

    await payload.update({
      collection: 'ticket-checkin-slots',
      id: slotId,
      user,
      overrideAccess: false,
      data: {
        member: Number(createdChild.id),
        attendeeName: createdChild.fullName,
        childMemberDismissed: false,
      },
    })

    return NextResponse.json({
      ok: true,
      action: 'approve',
      slotId,
      member: {
        ...createdChild,
        subsStatus: synced.subsStatus,
        subsPaidUntil: synced.subsPaidUntil,
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to process child member approval'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
