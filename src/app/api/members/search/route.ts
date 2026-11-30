import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import { sql } from '@payloadcms/db-postgres/drizzle'
import config from '@payload-config'
import { getRequestUser, userHasRole } from '@/lib/auth'

export async function GET(request: Request) {
  try {
    const user = await getRequestUser(request)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (!userHasRole(user, ['booking_officer', 'member_manager', 'super_admin'])) {
      return NextResponse.json(
        { error: 'Forbidden: Booking Officer, Member Manager, or Super Admin role required' },
        { status: 403 },
      )
    }

    const { searchParams } = new URL(request.url)
    const q = (searchParams.get('q') || '').trim()

    const payload = await getPayload({ config })
    const db = payload.db.drizzle

    const pattern = `%${q}%`
    const res = q
      ? await db.execute(sql`
          SELECT
            id,
            member_code AS "memberCode",
            ref_no AS "refNo",
            title,
            full_name AS "fullName",
            nickname,
            phone,
            email,
            subs_status AS "subsStatus",
            subs_paid_until AS "subsPaidUntil"
          FROM members
          WHERE
            full_name ILIKE ${pattern}
            OR COALESCE(first_name, '') ILIKE ${pattern}
            OR COALESCE(surname, '') ILIKE ${pattern}
            OR COALESCE(nickname, '') ILIKE ${pattern}
            OR COALESCE(phone, '') ILIKE ${pattern}
            OR COALESCE(member_code, '') ILIKE ${pattern}
            OR COALESCE(ref_no, '') ILIKE ${pattern}
          ORDER BY
            CASE WHEN ref_no = ${q} THEN 0 ELSE 1 END,
            full_name ASC
          LIMIT 20
        `)
      : await db.execute(sql`
          SELECT
            id,
            member_code AS "memberCode",
            ref_no AS "refNo",
            title,
            full_name AS "fullName",
            nickname,
            phone,
            email,
            subs_status AS "subsStatus",
            subs_paid_until AS "subsPaidUntil"
          FROM members
          ORDER BY full_name ASC
          LIMIT 20
        `)

    return NextResponse.json({ members: res.rows })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Member search failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
