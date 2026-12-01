import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { canManageMembers } from '@/access/roles'
import { getRequestUser } from '@/lib/auth'
import { normalizeMemberTitle, recomputeMemberSubsStatus } from '@/lib/member-subscriptions'

export async function POST(request: Request) {
  try {
    const user = await getRequestUser(request)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (!canManageMembers(user)) {
      return NextResponse.json(
        { error: 'Forbidden: Member Manager or Super Admin role required' },
        { status: 403 },
      )
    }

    const body = await request.json()
    const id = body.id ? Number(body.id) : null
    const firstName = String(body.firstName || '').trim()
    const surname = String(body.surname || '').trim()
    const nickname = body.nickname ? String(body.nickname).trim() : null
    const fullName = [firstName, surname].filter(Boolean).join(' ') || String(body.fullName || '').trim()

    if (!fullName) {
      return NextResponse.json({ error: 'Member Name is required.' }, { status: 400 })
    }

    const title = normalizeMemberTitle(body.title)
    const refNo = body.refNo ? String(body.refNo).trim() : null
    const memberCodeInput = body.memberCode ? String(body.memberCode).trim() : null
    const subscriptionAmount = Math.max(0, Number(body.subscriptionAmount) || 0)
    const handlerId = body.handlerId ? Number(body.handlerId) : null
    const phone = body.phone ? String(body.phone).trim() : null
    const email = body.email ? String(body.email).trim() : null
    const dob = body.dob ? String(body.dob).trim() : null
    const address = body.address ? String(body.address).trim() : null
    const youth = Boolean(body.youth)
    const spouseOfMember = Boolean(body.spouseOfMember)
    const childOfMember = Boolean(body.childOfMember)
    const isArchived = Boolean(body.isArchived)
    const joinedFy = body.joinedFy ? String(body.joinedFy).trim() : null

    const payload = await getPayload({ config })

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
          handler: handlerId,
          phone,
          email,
          dob,
          address,
          youth,
          spouseOfMember,
          childOfMember,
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
        nextCode = `MEM-${String(nextNum).padStart(3, '0')}`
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
          handler: handlerId,
          phone,
          email,
          dob,
          address,
          youth,
          spouseOfMember,
          childOfMember,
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
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save member'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
