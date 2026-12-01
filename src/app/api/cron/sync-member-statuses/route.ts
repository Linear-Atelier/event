import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { isSuperAdminUser } from '@/access/roles'
import { getRequestUser } from '@/lib/auth'
import { syncAllMemberSubsStatuses } from '@/lib/member-subscriptions'

export const dynamic = 'force-dynamic'

/**
 * Automated monthly Vercel Cron (runs 1st of every month at 00:00 IST / 18:30 UTC,
 * catching April 1 FY rollovers) + on-demand Super Admin trigger.
 *
 * Auth:
 * - Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` automatically when
 *   `CRON_SECRET` is configured in Vercel Project Settings -> Environment Variables.
 * - Alternatively, an authenticated `super_admin` can invoke this endpoint directly.
 */
export async function GET(request: Request) {
  try {
    const cronSecret = process.env.CRON_SECRET?.trim()
    const authHeader = request.headers.get('authorization') || ''
    const hasValidCronSecret = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`)

    if (!hasValidCronSecret) {
      const user = await getRequestUser(request)
      if (!user || !isSuperAdminUser(user)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      }
    }

    const payload = await getPayload({ config })
    const summary = await syncAllMemberSubsStatuses(payload)

    return NextResponse.json({
      ok: true,
      ...summary,
      ranAt: new Date().toISOString(),
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Member status sync failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
