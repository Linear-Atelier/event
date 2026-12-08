import { NextResponse } from 'next/server'
import { getPayload, type Where } from 'payload'
import config from '@payload-config'
import { canManageMembers, hasAnyRole } from '@/access/roles'
import { getRequestUser } from '@/lib/auth'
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
    const mode = body.mode as 'ids' | 'from_handler'
    if (mode !== 'ids' && mode !== 'from_handler') {
      return NextResponse.json({ error: 'Invalid reassignment mode.' }, { status: 400 })
    }

    const rawTarget = body.targetHandlerId
    const targetHandlerId =
      rawTarget === null || rawTarget === undefined || rawTarget === '' || rawTarget === 'unassigned'
        ? null
        : Number(rawTarget)

    if (targetHandlerId !== null && (!Number.isInteger(targetHandlerId) || targetHandlerId <= 0)) {
      return NextResponse.json({ error: 'Invalid target handler.' }, { status: 400 })
    }

    const payload = await getPayload({ config })

    let targetHandlerName = 'Unassigned'
    if (targetHandlerId !== null) {
      const targetUser = await payload
        .findByID({
          collection: 'users',
          id: targetHandlerId,
          user,
          overrideAccess: false,
          depth: 0,
        })
        .catch(() => null)

      if (!targetUser) {
        return NextResponse.json({ error: 'Target handler user not found.' }, { status: 404 })
      }
      if (!hasAnyRole(targetUser, ['member_manager'])) {
        return NextResponse.json(
          { error: 'Target user must have the Member Manager role.' },
          { status: 400 },
        )
      }
      targetHandlerName = targetUser.name
    }

    let where: Where

    if (mode === 'ids') {
      const memberIds: number[] = Array.isArray(body.memberIds)
        ? Array.from(
            new Set<number>(
              body.memberIds.map(Number).filter((n: number) => Number.isInteger(n) && n > 0),
            ),
          )
        : []

      if (memberIds.length === 0) {
        return NextResponse.json({ error: 'No members selected.' }, { status: 400 })
      }
      where = { id: { in: memberIds } }
    } else {
      const rawFrom = body.fromHandlerId
      const isFromUnassigned = rawFrom === 'unassigned'
      const fromHandlerId = isFromUnassigned ? null : Number(rawFrom)

      if (!isFromUnassigned && (!Number.isInteger(fromHandlerId) || (fromHandlerId as number) <= 0)) {
        return NextResponse.json({ error: 'Invalid source handler.' }, { status: 400 })
      }

      if (
        (isFromUnassigned && targetHandlerId === null) ||
        (!isFromUnassigned && fromHandlerId === targetHandlerId)
      ) {
        return NextResponse.json(
          { error: 'Source and target handlers must be different.' },
          { status: 400 },
        )
      }

      const includeArchived = body.includeArchived !== false
      const handlerClause: Where = isFromUnassigned
        ? { handler: { exists: false } }
        : { handler: { equals: fromHandlerId } }

      where = includeArchived
        ? handlerClause
        : {
            and: [
              handlerClause,
              {
                or: [{ isArchived: { equals: false } }, { isArchived: { exists: false } }],
              },
            ],
          }
    }

    const updated = await payload.update({
      collection: 'members',
      where,
      data: { handler: targetHandlerId },
      user,
      overrideAccess: false,
      depth: 0,
      select: { handler: true },
      context: { skipMemberSubsRecompute: true },
    })

    const directory = await fetchHandlerDirectory({ payload, user })

    return NextResponse.json({
      updatedCount: updated.docs.length,
      targetHandlerName,
      handlers: directory.handlers,
      unassignedCounts: directory.unassignedCounts,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to reassign handler'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
