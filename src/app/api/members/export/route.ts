import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import ExcelJS from 'exceljs'
import config from '@payload-config'
import { canManageMembers } from '@/access/roles'
import { getRequestUser } from '@/lib/auth'
import { getAdjacentFinancialYear, getFinancialYearForDate } from '@/lib/financial-year'
import { fetchMembersPage, type MemberStatusFilter } from '@/lib/members-query'

const VALID_STATUSES = new Set<MemberStatusFilter>([
  'all',
  'active',
  'due',
  'inactive',
  'archived',
  'youth',
  'child',
])

function slugifyPart(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
}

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

    const { searchParams } = new URL(request.url)
    const handlerFilter = searchParams.get('handler') || 'all'
    const rawStatus = (searchParams.get('status') || 'all') as MemberStatusFilter
    const statusFilter: MemberStatusFilter = VALID_STATUSES.has(rawStatus) ? rawStatus : 'all'
    const search = (searchParams.get('q') || '').trim()

    const currentFy = getFinancialYearForDate(new Date())
    const fyList = [
      getAdjacentFinancialYear(currentFy.code, -2).code,
      getAdjacentFinancialYear(currentFy.code, -1).code,
      currentFy.code,
    ]

    const payload = await getPayload({ config })
    const result = await fetchMembersPage({
      payload,
      user,
      currentFyCode: currentFy.code,
      all: true,
      handlerFilter,
      statusFilter,
      search,
    })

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

    for (const m of result.members) {
      const parentNames = [m.parentOneName, m.parentTwoName].filter(Boolean).join(' & ')
      const subByFy = new Map(m.subscriptions.map((s) => [s.financialYear, s]))
      const rowData: Record<string, string | number> = {
        memberCode: m.memberCode || '',
        refNo: m.refNo || '',
        title: m.title || '',
        firstName: m.firstName || m.fullName,
        surname: m.surname || '',
        subs: m.isChildMember ? 0 : Number(m.subscriptionAmount) || 0,
        handler: m.handlerName || '',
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
        const rec = subByFy.get(fy)
        rowData[`fy_${fy}`] = rec ? rec.amountPaid : ''
        rowData[`rt_${fy}`] = rec?.receiptNo || ''
      }
      sheet.addRow(rowData)
    }

    sheet.getRow(1).font = { bold: true }

    const nameParts = ['aiaia-members']
    if (handlerFilter === 'unassigned') {
      nameParts.push('unassigned')
    } else if (handlerFilter !== 'all') {
      const handlerName = result.members.find((m) => m.handlerName)?.handlerName
      nameParts.push(handlerName ? slugifyPart(handlerName) : `handler-${slugifyPart(handlerFilter)}`)
    }
    if (statusFilter !== 'all') {
      nameParts.push(statusFilter)
    }
    if (search) {
      nameParts.push('filtered')
    }
    if (nameParts.length === 1) {
      nameParts.push('register')
    }
    nameParts.push(new Date().toISOString().slice(0, 10))

    const buffer = await workbook.xlsx.writeBuffer()
    const fileName = `${nameParts.join('-')}.xlsx`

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
