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
    const excludeChildren = searchParams.get('excludeChildren') === '1'

    const payload = await getPayload({ config })
    const db = payload.db.drizzle

    const childClause = excludeChildren
      ? sql`AND COALESCE(m.is_child_member, false) = false`
      : sql``

    const pattern = `%${q}%`
    const res = q
      ? await db.execute(sql`
          SELECT
            m.id,
            m.member_code AS "memberCode",
            m.ref_no AS "refNo",
            m.title,
            m.full_name AS "fullName",
            m.surname,
            m.nickname,
            COALESCE(NULLIF(m.phone, ''), NULLIF(p1.phone, ''), p2.phone) AS "phone",
            COALESCE(NULLIF(m.email, ''), NULLIF(p1.email, ''), p2.email) AS "email",
            m.dob,
            COALESCE(m.is_child_member, false) AS "isChildMember",
            COALESCE(m.is_archived, false) AS "isArchived",
            m.handler_id AS "handlerId",
            m.parent_one_id AS "parentOneId",
            p1.full_name AS "parentOneName",
            m.parent_two_id AS "parentTwoId",
            p2.full_name AS "parentTwoName",
            CASE
              WHEN COALESCE(m.is_child_member, false) = true THEN
                CASE
                  WHEN COALESCE(m.is_archived, false) = true THEN 'inactive'
                  WHEN (p1.id IS NOT NULL AND COALESCE(p1.is_archived, false) = false AND p1.subs_status = 'active')
                    OR (p2.id IS NOT NULL AND COALESCE(p2.is_archived, false) = false AND p2.subs_status = 'active')
                    THEN 'active'
                  WHEN (p1.id IS NOT NULL AND COALESCE(p1.is_archived, false) = false AND p1.subs_status = 'arrears')
                    OR (p2.id IS NOT NULL AND COALESCE(p2.is_archived, false) = false AND p2.subs_status = 'arrears')
                    THEN 'arrears'
                  ELSE 'inactive'
                END
              ELSE m.subs_status::text
            END AS "subsStatus",
            m.subs_paid_until AS "subsPaidUntil"
          FROM members m
          LEFT JOIN members p1 ON p1.id = m.parent_one_id
          LEFT JOIN members p2 ON p2.id = m.parent_two_id
          WHERE (
            m.full_name ILIKE ${pattern}
            OR COALESCE(m.first_name, '') ILIKE ${pattern}
            OR COALESCE(m.surname, '') ILIKE ${pattern}
            OR COALESCE(m.nickname, '') ILIKE ${pattern}
            OR COALESCE(m.phone, '') ILIKE ${pattern}
            OR COALESCE(m.member_code, '') ILIKE ${pattern}
            OR COALESCE(m.ref_no, '') ILIKE ${pattern}
            OR COALESCE(p1.full_name, '') ILIKE ${pattern}
            OR COALESCE(p2.full_name, '') ILIKE ${pattern}
            OR COALESCE(p1.phone, '') ILIKE ${pattern}
            OR COALESCE(p2.phone, '') ILIKE ${pattern}
          )
          ${childClause}
          ORDER BY
            CASE WHEN m.ref_no = ${q} THEN 0 ELSE 1 END,
            COALESCE(m.is_child_member, false) ASC,
            m.full_name ASC
          LIMIT 25
        `)
      : await db.execute(sql`
          SELECT
            m.id,
            m.member_code AS "memberCode",
            m.ref_no AS "refNo",
            m.title,
            m.full_name AS "fullName",
            m.surname,
            m.nickname,
            COALESCE(NULLIF(m.phone, ''), NULLIF(p1.phone, ''), p2.phone) AS "phone",
            COALESCE(NULLIF(m.email, ''), NULLIF(p1.email, ''), p2.email) AS "email",
            m.dob,
            COALESCE(m.is_child_member, false) AS "isChildMember",
            COALESCE(m.is_archived, false) AS "isArchived",
            m.handler_id AS "handlerId",
            m.parent_one_id AS "parentOneId",
            p1.full_name AS "parentOneName",
            m.parent_two_id AS "parentTwoId",
            p2.full_name AS "parentTwoName",
            CASE
              WHEN COALESCE(m.is_child_member, false) = true THEN
                CASE
                  WHEN COALESCE(m.is_archived, false) = true THEN 'inactive'
                  WHEN (p1.id IS NOT NULL AND COALESCE(p1.is_archived, false) = false AND p1.subs_status = 'active')
                    OR (p2.id IS NOT NULL AND COALESCE(p2.is_archived, false) = false AND p2.subs_status = 'active')
                    THEN 'active'
                  WHEN (p1.id IS NOT NULL AND COALESCE(p1.is_archived, false) = false AND p1.subs_status = 'arrears')
                    OR (p2.id IS NOT NULL AND COALESCE(p2.is_archived, false) = false AND p2.subs_status = 'arrears')
                    THEN 'arrears'
                  ELSE 'inactive'
                END
              ELSE m.subs_status::text
            END AS "subsStatus",
            m.subs_paid_until AS "subsPaidUntil"
          FROM members m
          LEFT JOIN members p1 ON p1.id = m.parent_one_id
          LEFT JOIN members p2 ON p2.id = m.parent_two_id
          WHERE 1 = 1
          ${childClause}
          ORDER BY COALESCE(m.is_child_member, false) ASC, m.full_name ASC
          LIMIT 25
        `)

    return NextResponse.json({ members: res.rows })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Member search failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
