import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import ExcelJS from 'exceljs'
import config from '@payload-config'
import { canManageMembers } from '@/access/roles'
import { getRequestUser } from '@/lib/auth'
import { getAdjacentFinancialYear, getFinancialYearForDate } from '@/lib/financial-year'
import type { Member, User } from '@/payload-types'

export async function GET(request: Request) {
  try {
    const user = await getRequestUser(request)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (!canManageMembers(user)) {
      return NextResponse.json(
        { error: 'Forbidden: Member Manager or Super Admin role required' },
        { status: 403 },
      )
    }

    const currentFy = getFinancialYearForDate(new Date())
    const fyList = [
      getAdjacentFinancialYear(currentFy.code, -2).code,
      getAdjacentFinancialYear(currentFy.code, -1).code,
      currentFy.code,
    ]

    const payload = await getPayload({ config })
    const [membersRes, subsRes] = await Promise.all([
      payload.find({
        collection: 'members',
        user,
        overrideAccess: false,
        sort: 'surname',
        limit: 3000,
        depth: 1,
      }),
      payload.find({
        collection: 'member-subscriptions',
        user,
        overrideAccess: false,
        where: { financialYear: { in: fyList } },
        limit: 20000,
        depth: 0,
      }),
    ])

    const subsByMember = new Map<number, Map<string, { amount: number; receiptNo: string }>>()

    for (const s of subsRes.docs) {
      const mId = typeof s.member === 'object' && s.member !== null ? Number(s.member.id) : Number(s.member)
      if (!mId) continue
      let byFy = subsByMember.get(mId)
      if (!byFy) {
        byFy = new Map()
        subsByMember.set(mId, byFy)
      }
      byFy.set(s.financialYear, {
        amount: Number(s.amountPaid) || 0,
        receiptNo: s.receiptNo || '',
      })
    }

    const workbook = new ExcelJS.Workbook()
    workbook.creator = 'AIAIA Cochin Branch · Linear Atelier'
    workbook.created = new Date()

    const sheet = workbook.addWorksheet('Members & Subscriptions')
    sheet.columns = [
      { header: 'Member Code', key: 'memberCode', width: 14 },
      { header: 'REF NO', key: 'refNo', width: 10 },
      { header: 'Title', key: 'title', width: 8 },
      { header: 'Name', key: 'firstName', width: 22 },
      { header: 'Surname', key: 'surname', width: 18 },
      { header: 'Subs (INR)', key: 'subs', width: 12 },
      { header: 'C/Member', key: 'handler', width: 18 },
      { header: 'Member Type', key: 'memberType', width: 14 },
      { header: 'Parents', key: 'parents', width: 28 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Youth', key: 'youth', width: 8 },
      { header: 'Phone', key: 'phone', width: 15 },
      { header: 'Email', key: 'email', width: 24 },
      { header: 'DOB', key: 'dob', width: 13 },
      { header: 'Address', key: 'address', width: 32 },
      ...fyList.flatMap((fy) => [
        { header: fy, key: `fy_${fy}`, width: 11 },
        { header: `${fy} Rt No`, key: `rt_${fy}`, width: 13 },
      ]),
    ]

    for (const m of membersRes.docs) {
      const handlerName =
        typeof m.handler === 'object' && m.handler !== null
          ? (m.handler as User).name
          : ''
      const mSubs = subsByMember.get(Number(m.id))
      const parentNames = [m.parentOne, m.parentTwo]
        .map((p) => (typeof p === 'object' && p !== null ? (p as Member).fullName : ''))
        .filter(Boolean)
        .join(' & ')
      const rowData: Record<string, string | number> = {
        memberCode: m.memberCode || '',
        refNo: m.refNo || '',
        title: m.title || '',
        firstName: m.firstName || m.fullName,
        surname: m.surname || '',
        subs: m.isChildMember ? 0 : Number(m.subscriptionAmount) || 0,
        handler: handlerName,
        memberType: m.isChildMember ? 'Child Member' : 'Member',
        parents: parentNames,
        status: m.isArchived ? 'archived' : m.subsStatus,
        youth: m.youth ? 'Yes' : 'No',
        phone: m.phone || '',
        email: m.email || '',
        dob: m.dob ? String(m.dob).slice(0, 10) : '',
        address: m.address || '',
      }
      for (const fy of fyList) {
        const rec = mSubs?.get(fy)
        rowData[`fy_${fy}`] = rec ? rec.amount : ''
        rowData[`rt_${fy}`] = rec ? rec.receiptNo : ''
      }
      sheet.addRow(rowData)
    }

    sheet.getRow(1).font = { bold: true }

    const buffer = await workbook.xlsx.writeBuffer()
    const fileName = `aiaia-members-register-${new Date().toISOString().slice(0, 10)}.xlsx`

    return new NextResponse(Buffer.from(buffer), {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${fileName}"`,
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Member export failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
