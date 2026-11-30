import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { canManageMembers } from '@/access/roles'
import { getRequestUser } from '@/lib/auth'
import { parseFinancialYearCode } from '@/lib/financial-year'
import { recomputeMemberSubsStatus } from '@/lib/member-subscriptions'

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getRequestUser(request)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (!canManageMembers(user)) {
      return NextResponse.json(
        { error: 'Forbidden: Member Manager or Super Admin role required' },
        { status: 403 },
      )
    }

    const { id } = await context.params
    const memberId = Number(id)
    if (!Number.isInteger(memberId) || memberId <= 0) {
      return NextResponse.json({ error: 'Invalid member ID' }, { status: 400 })
    }

    const body = await request.json()
    const parsedFy = parseFinancialYearCode(String(body.financialYear || ''))
    if (!parsedFy) {
      return NextResponse.json(
        { error: 'Invalid Financial Year. Use format FY26-27 or 2026-2027.' },
        { status: 400 },
      )
    }

    const paymentMode =
      body.paymentMode === 'UPI' ||
      body.paymentMode === 'BANK_TRANSFER' ||
      body.paymentMode === 'LEGACY' ||
      body.paymentMode === 'WAIVED'
        ? body.paymentMode
        : 'CASH'
    const amountPaid = paymentMode === 'WAIVED' ? 0 : Math.max(0, Number(body.amountPaid) || 0)
    const receiptNo = body.receiptNo ? String(body.receiptNo).trim() : null
    const paidAt = body.paidAt ? String(body.paidAt).trim() : new Date().toISOString()
    const notes = body.notes ? String(body.notes).trim() : null

    const payload = await getPayload({ config })

    const existing = await payload.find({
      collection: 'member-subscriptions',
      user,
      overrideAccess: false,
      where: {
        and: [
          { member: { equals: memberId } },
          { financialYear: { equals: parsedFy.code } },
        ],
      },
      limit: 1,
      depth: 0,
    })

    let subDoc
    if (existing.docs.length > 0) {
      subDoc = await payload.update({
        collection: 'member-subscriptions',
        id: existing.docs[0].id,
        user,
        overrideAccess: false,
        data: {
          amountPaid,
          receiptNo,
          paidAt,
          paymentMode,
          notes,
          recordedBy: user.id,
        },
      })
    } else {
      subDoc = await payload.create({
        collection: 'member-subscriptions',
        user,
        overrideAccess: false,
        data: {
          member: memberId,
          financialYear: parsedFy.code,
          amountPaid,
          receiptNo,
          paidAt,
          paymentMode,
          notes,
          recordedBy: user.id,
        },
      })
    }

    const synced = await recomputeMemberSubsStatus(payload, memberId)
    return NextResponse.json({
      subscription: subDoc,
      subsStatus: synced.subsStatus,
      subsPaidUntil: synced.subsPaidUntil,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to record subscription'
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
    if (!canManageMembers(user)) {
      return NextResponse.json(
        { error: 'Forbidden: Member Manager or Super Admin role required' },
        { status: 403 },
      )
    }

    const { id } = await context.params
    const memberId = Number(id)
    const { searchParams } = new URL(request.url)
    const subId = Number(searchParams.get('subId'))

    if (!Number.isInteger(memberId) || !Number.isInteger(subId) || subId <= 0) {
      return NextResponse.json({ error: 'Invalid memberId or subId' }, { status: 400 })
    }

    const payload = await getPayload({ config })
    await payload.delete({
      collection: 'member-subscriptions',
      id: subId,
      user,
      overrideAccess: false,
    })

    const synced = await recomputeMemberSubsStatus(payload, memberId)
    return NextResponse.json({
      deletedId: subId,
      subsStatus: synced.subsStatus,
      subsPaidUntil: synced.subsPaidUntil,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete subscription'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
