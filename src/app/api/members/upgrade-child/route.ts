import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { canManageMembers } from '@/access/roles'
import { getRequestUser } from '@/lib/auth'
import { getFinancialYearForDate } from '@/lib/financial-year'
import { recomputeMemberSubsStatus } from '@/lib/member-subscriptions'
import { fetchHandlerDirectory } from '@/lib/members-query'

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
    const memberId = Number(body.memberId)
    if (!Number.isInteger(memberId) || memberId <= 0) {
      return NextResponse.json({ error: 'Valid memberId is required.' }, { status: 400 })
    }

    const payload = await getPayload({ config })
    const member = await payload
      .findByID({
        collection: 'members',
        id: memberId,
        user,
        overrideAccess: false,
        depth: 1,
      })
      .catch(() => null)

    if (!member) {
      return NextResponse.json({ error: 'Child Member not found.' }, { status: 404 })
    }
    if (!member.isChildMember) {
      return NextResponse.json(
        { error: 'This member is already a regular member.' },
        { status: 400 },
      )
    }
    if (member.isArchived) {
      return NextResponse.json(
        { error: 'Unarchive this member before upgrading to regular membership.' },
        { status: 400 },
      )
    }

    const currentFy = getFinancialYearForDate(new Date())
    const subscriptionAmount = Math.max(
      0,
      body.subscriptionAmount !== undefined ? Number(body.subscriptionAmount) || 0 : 240,
    )
    const joinedFy =
      typeof body.joinedFy === 'string' && body.joinedFy.trim()
        ? body.joinedFy.trim()
        : currentFy.code
    const youth = body.youth !== undefined ? Boolean(body.youth) : true
    const refNo = body.refNo ? String(body.refNo).trim() : member.refNo || null

    const parentOneObj =
      typeof member.parentOne === 'object' && member.parentOne !== null ? member.parentOne : null
    const parentOneHandlerId = parentOneObj?.handler
      ? typeof parentOneObj.handler === 'object'
        ? Number(parentOneObj.handler.id)
        : Number(parentOneObj.handler)
      : null
    const existingHandlerId = member.handler
      ? typeof member.handler === 'object'
        ? Number(member.handler.id)
        : Number(member.handler)
      : null

    const handlerId =
      body.handlerId !== undefined
        ? body.handlerId
          ? Number(body.handlerId)
          : null
        : parentOneHandlerId ?? existingHandlerId

    let nextMemberCode =
      typeof body.memberCode === 'string' && body.memberCode.trim()
        ? body.memberCode.trim()
        : member.memberCode || null

    if (!nextMemberCode || /^CHD-/i.test(nextMemberCode)) {
      nextMemberCode = `MEM-${String(memberId).padStart(3, '0')}`
    }

    const updated = await payload.update({
      collection: 'members',
      id: memberId,
      user,
      overrideAccess: false,
      data: {
        isChildMember: false,
        youth,
        childOfMember: false,
        spouseOfMember: false,
        subscriptionAmount,
        joinedFy,
        handler: handlerId,
        refNo,
        memberCode: nextMemberCode,
      },
      context: { skipMemberSubsRecompute: true },
    })

    const synced = await recomputeMemberSubsStatus(payload, Number(updated.id))
    const directory = await fetchHandlerDirectory({ payload, user })

    return NextResponse.json({
      member: {
        ...updated,
        subsStatus: synced.subsStatus,
        subsPaidUntil: synced.subsPaidUntil,
      },
      handlers: directory.handlers,
      unassignedCounts: directory.unassignedCounts,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to upgrade Child Member'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
