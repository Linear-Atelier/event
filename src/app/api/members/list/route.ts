import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { canViewMembers } from '@/access/roles'
import { getRequestUser } from '@/lib/auth'
import { getFinancialYearForDate } from '@/lib/financial-year'
import {
  fetchMembersPage,
  MEMBERS_PAGE_SIZE,
  type MemberStatusFilter,
} from '@/lib/members-query'

const VALID_STATUSES = new Set<MemberStatusFilter>([
  'all',
  'active',
  'due',
  'inactive',
  'archived',
  'youth',
  'child',
])

export async function GET(request: Request) {
  try {
    const user = await getRequestUser(request)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (!canViewMembers(user)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const page = Number(searchParams.get('page') || 1) || 1
    const limit = Number(searchParams.get('limit') || MEMBERS_PAGE_SIZE) || MEMBERS_PAGE_SIZE
    const handlerFilter = searchParams.get('handler') || 'all'
    const rawStatus = (searchParams.get('status') || 'all') as MemberStatusFilter
    const statusFilter: MemberStatusFilter = VALID_STATUSES.has(rawStatus) ? rawStatus : 'all'
    const search = searchParams.get('q') || ''

    const payload = await getPayload({ config })
    const currentFy = getFinancialYearForDate(new Date())

    const result = await fetchMembersPage({
      payload,
      user,
      currentFyCode: currentFy.code,
      page,
      limit,
      handlerFilter,
      statusFilter,
      search,
    })

    return NextResponse.json(result)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load members'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
