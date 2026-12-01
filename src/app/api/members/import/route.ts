import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { canManageMembers } from '@/access/roles'
import { getRequestUser } from '@/lib/auth'
import { recomputeMemberSubsStatus } from '@/lib/member-subscriptions'
import { parseSoamCsv } from '@/lib/soam-csv'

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
    const csvText = String(body.csvText || '')
    if (!csvText.trim()) {
      return NextResponse.json({ error: 'CSV content is empty.' }, { status: 400 })
    }

    const parsed = parseSoamCsv(csvText)
    if (parsed.length === 0) {
      return NextResponse.json(
        { error: 'No member rows found. Ensure headers include REF NO and Name.' },
        { status: 400 },
      )
    }

    const payload = await getPayload({ config })
    const [usersRes, existingMembersRes] = await Promise.all([
      payload.find({ collection: 'users', overrideAccess: true, limit: 200, depth: 0 }),
      payload.find({ collection: 'members', overrideAccess: true, limit: 2000, depth: 0 }),
    ])

    const userByFirstName = new Map<string, number>()
    for (const u of usersRes.docs) {
      const first = (u.name || '').trim().split(/\s+/)[0]?.toLowerCase()
      if (first) userByFirstName.set(first, Number(u.id))
    }

    // Match existing members by (refNo + normalized fullName) so duplicate REF NOs don't overwrite each other
    const existingByKey = new Map<string, number>()
    let maxId = 0
    for (const m of existingMembersRes.docs) {
      const mId = Number(m.id)
      if (mId > maxId) maxId = mId
      const key = `${(m.refNo || '').trim().toLowerCase()}::${m.fullName.trim().toLowerCase()}`
      existingByKey.set(key, mId)
    }

    let createdMembers = 0
    let updatedMembers = 0
    let upsertedSubs = 0

    for (const row of parsed) {
      const key = `${(row.refNo || '').trim().toLowerCase()}::${row.fullName.trim().toLowerCase()}`
      const existingId = existingByKey.get(key)
      const handlerId = row.handlerHint
        ? userByFirstName.get(row.handlerHint.trim().toLowerCase()) ?? undefined
        : undefined

      let memberId: number
      if (existingId) {
        await payload.update({
          collection: 'members',
          id: existingId,
          user,
          overrideAccess: false,
          data: {
            refNo: row.refNo,
            title: row.title,
            firstName: row.firstName,
            surname: row.surname || null,
            fullName: row.fullName,
            subscriptionAmount: row.subscriptionAmount,
            ...(handlerId ? { handler: handlerId } : {}),
          },
          context: { skipMemberSubsRecompute: true },
        })
        memberId = existingId
        updatedMembers += 1
      } else {
        maxId += 1
        const memberCode = `MEM-${String(maxId).padStart(3, '0')}`
        const created = await payload.create({
          collection: 'members',
          user,
          overrideAccess: false,
          data: {
            memberCode,
            refNo: row.refNo,
            title: row.title,
            firstName: row.firstName,
            surname: row.surname || null,
            fullName: row.fullName,
            subscriptionAmount: row.subscriptionAmount,
            handler: handlerId ?? null,
            youth: false,
            isArchived: false,
            subsStatus: 'arrears',
          },
          context: { skipMemberSubsRecompute: true },
        })
        memberId = Number(created.id)
        existingByKey.set(key, memberId)
        createdMembers += 1
      }

      for (const s of row.subscriptions) {
        const existingSub = await payload.find({
          collection: 'member-subscriptions',
          overrideAccess: true,
          where: {
            and: [
              { member: { equals: memberId } },
              { financialYear: { equals: s.financialYear } },
            ],
          },
          limit: 1,
          depth: 0,
        })
        if (existingSub.docs.length > 0) {
          await payload.update({
            collection: 'member-subscriptions',
            id: existingSub.docs[0].id,
            user,
            overrideAccess: false,
            data: {
              amountPaid: s.amountPaid,
              receiptNo: s.receiptNo,
              notes: s.notes,
              paymentMode: 'LEGACY',
            },
            context: { skipMemberSubsRecompute: true },
          })
        } else {
          await payload.create({
            collection: 'member-subscriptions',
            user,
            overrideAccess: false,
            data: {
              member: memberId,
              financialYear: s.financialYear,
              amountPaid: s.amountPaid,
              receiptNo: s.receiptNo,
              notes: s.notes,
              paymentMode: 'LEGACY',
              recordedBy: user.id,
            },
            context: { skipMemberSubsRecompute: true },
          })
        }
        upsertedSubs += 1
      }

      await recomputeMemberSubsStatus(payload, memberId)
    }

    return NextResponse.json({
      success: true,
      createdMembers,
      updatedMembers,
      upsertedSubs,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'CSV import failed'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
