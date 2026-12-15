import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { isSuperAdminUser } from '@/access/roles'
import { getRequestUser } from '@/lib/auth'
import { fetchPendingChildApprovals } from '@/lib/pending-child-approvals'

export async function GET(request: Request) {
  try {
    const user = await getRequestUser(request)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (!isSuperAdminUser(user)) {
      return NextResponse.json({ error: 'Forbidden: Super Admin role required' }, { status: 403 })
    }

    const payload = await getPayload({ config })
    const items = await fetchPendingChildApprovals(payload)
    return NextResponse.json({ items, count: items.length })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load pending child approvals'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
