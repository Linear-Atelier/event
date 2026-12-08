import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { canCreateChildMember, canManageMembers } from '@/access/roles'
import { getRequestUser } from '@/lib/auth'
import { normalizeMemberTitle, recomputeMemberSubsStatus } from '@/lib/member-subscriptions'

export async function POST(request: Request) {
  try {
    const user = await getRequestUser(request)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await request.json()
    const id = body.id ? Number(body.id) : null
    const isChildMember = Boolean(body.isChildMember)
    const isCreatingChild = !id && isChildMember

    if (isCreatingChild) {
      if (!canCreateChildMember(user)) {
        return NextResponse.json(
          { error: 'Forbidden: Booking Officer, Member Manager, or Super Admin role required' },
          { status: 403 },
        )
      }
    } else if (!canManageMembers(user)) {
      return NextResponse.json(
        { error: 'Forbidden: Member Manager or Super Admin role required' },
        { status: 403 },
      )
    }

    const firstName = String(body.firstName || '').trim()
    const surname = String(body.surname || '').trim()
    const nickname = body.nickname ? String(body.nickname).trim() : null
    const fullName =
      [firstName, surname].filter(Boolean).join(' ') || String(body.fullName || '').trim()

    if (!fullName) {
      return NextResponse.json({ error: 'Member Name is required.' }, { status: 400 })
    }

    const title = normalizeMemberTitle(body.title)
    const refNo = body.refNo ? String(body.refNo).trim() : null
    const memberCodeInput = body.memberCode ? String(body.memberCode).trim() : null
    const phone = body.phone ? String(body.phone).trim() : null
    const email = body.email ? String(body.email).trim() : null
    const dob = body.dob ? String(body.dob).trim() : null
    const address = body.address ? String(body.address).trim() : null
    const isArchived = Boolean(body.isArchived)

    const parentOneId = body.parentOneId ? Number(body.parentOneId) : null
    const parentTwoId = body.parentTwoId ? Number(body.parentTwoId) : null

    const payload = await getPayload({ config })

    let resolvedHandlerId = body.handlerId ? Number(body.handlerId) : null
    let resolvedParentOne: {
      id: number
      fullName: string
      handler?: unknown
      subsStatus?: string
      isArchived?: boolean | null
    } | null = null
    let resolvedParentTwo: {
      id: number
      fullName: string
      subsStatus?: string
      isArchived?: boolean | null
    } | null = null

    if (isChildMember) {
      if (!dob) {
        return NextResponse.json(
          { error: 'Date of Birth is required for a Child Member.' },
          { status: 400 },
        )
      }
      if (!parentOneId || !Number.isInteger(parentOneId) || parentOneId <= 0) {
        return NextResponse.json(
          { error: 'Parent Member 1 is required for a Child Member.' },
          { status: 400 },
        )
      }
      if (id && parentOneId === id) {
        return NextResponse.json(
          { error: 'A member cannot be linked as their own parent.' },
          { status: 400 },
        )
      }
      if (parentTwoId) {
        if (parentTwoId === parentOneId) {
          return NextResponse.json(
            { error: 'Parent Member 1 and Parent Member 2 must be different.' },
            { status: 400 },
          )
        }
        if (id && parentTwoId === id) {
          return NextResponse.json(
            { error: 'A member cannot be linked as their own parent.' },
            { status: 400 },
          )
        }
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
      resolvedParentOne = p1

      if (!resolvedHandlerId && p1.handler) {
        resolvedHandlerId =
          typeof p1.handler === 'object' && p1.handler !== null
            ? Number(p1.handler.id)
            : Number(p1.handler)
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
        resolvedParentTwo = p2
      }
    }

    const subscriptionAmount = isChildMember ? 0 : Math.max(0, Number(body.subscriptionAmount) || 0)
    const youth = isChildMember ? false : Boolean(body.youth)
    const spouseOfMember = isChildMember ? false : Boolean(body.spouseOfMember)
    const childOfMember = isChildMember ? false : Boolean(body.childOfMember)
    const joinedFy = isChildMember ? null : body.joinedFy ? String(body.joinedFy).trim() : null

    let doc
    if (id && Number.isInteger(id) && id > 0) {
      doc = await payload.update({
        collection: 'members',
        id,
        user,
        overrideAccess: false,
        data: {
          memberCode: memberCodeInput,
          refNo,
          title,
          firstName: firstName || fullName,
          surname: surname || null,
          nickname,
          fullName,
          subscriptionAmount,
          handler: resolvedHandlerId,
          phone,
          email,
          dob,
          address,
          youth,
          spouseOfMember,
          childOfMember,
          isChildMember,
          parentOne: isChildMember ? parentOneId : body.keepParents ? parentOneId : null,
          parentTwo: isChildMember ? parentTwoId : body.keepParents ? parentTwoId : null,
          isArchived,
          joinedFy,
        },
      })
    } else {
      let nextCode = memberCodeInput
      if (!nextCode) {
        const latest = await payload.find({
          collection: 'members',
          overrideAccess: true,
          sort: '-id',
          limit: 1,
          depth: 0,
        })
        const nextNum = (latest.docs[0]?.id ? Number(latest.docs[0].id) : 0) + 1
        nextCode = `${isChildMember ? 'CHD' : 'MEM'}-${String(nextNum).padStart(3, '0')}`
      }

      doc = await payload.create({
        collection: 'members',
        user,
        overrideAccess: false,
        data: {
          memberCode: nextCode,
          refNo,
          title,
          firstName: firstName || fullName,
          surname: surname || null,
          nickname,
          fullName,
          subscriptionAmount,
          handler: resolvedHandlerId,
          phone,
          email,
          dob,
          address,
          youth,
          spouseOfMember,
          childOfMember,
          isChildMember,
          parentOne: isChildMember ? parentOneId : null,
          parentTwo: isChildMember ? parentTwoId : null,
          isArchived,
          joinedFy,
          subsStatus: isArchived ? 'inactive' : 'arrears',
        },
      })
    }

    const synced = await recomputeMemberSubsStatus(payload, Number(doc.id))
    return NextResponse.json({
      member: {
        ...doc,
        subsStatus: synced.subsStatus,
        subsPaidUntil: synced.subsPaidUntil,
        parentOneName: resolvedParentOne?.fullName || null,
        parentTwoName: resolvedParentTwo?.fullName || null,
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save member'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
