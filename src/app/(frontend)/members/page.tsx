import React from 'react'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@payload-config'
import {
  canManageMembers,
  canViewMembers,
  getDefaultRouteForUser,
  hasAnyRole,
  isSuperAdminUser,
} from '@/access/roles'
import { getServerUser } from '@/lib/auth'
import { getFinancialYearForDate } from '@/lib/financial-year'
import { fetchHandlerDirectory, fetchMembersPage, MEMBERS_PAGE_SIZE } from '@/lib/members-query'
import { countPendingChildApprovals } from '@/lib/pending-child-approvals'
import { MembersClient } from '@/components/MembersClient'

export const dynamic = 'force-dynamic'

export default async function MembersPage() {
  const user = await getServerUser()
  if (!user) redirect('/login')
  if (!canViewMembers(user)) redirect(getDefaultRouteForUser(user))

  const payload = await getPayload({ config })
  const currentFy = getFinancialYearForDate(new Date())
  const scopeToOwnHandler = hasAnyRole(user, ['member_manager'])
  const isSuperAdmin = isSuperAdminUser(user)

  const [initialPage, totalCountRes, handlerDirectory, portalSettings, initialPendingChildCount] =
    await Promise.all([
      fetchMembersPage({
        payload,
        user,
        currentFyCode: currentFy.code,
        page: 1,
        limit: MEMBERS_PAGE_SIZE,
        handlerFilter: scopeToOwnHandler ? String(user.id) : 'all',
      }),
      scopeToOwnHandler
        ? payload.count({
            collection: 'members',
            user,
            overrideAccess: false,
          })
        : Promise.resolve(null),
      fetchHandlerDirectory({ payload, user }),
      payload
        .findGlobal({
          slug: 'portal-settings',
          overrideAccess: true,
        })
        .catch(() => null),
      isSuperAdmin ? countPendingChildApprovals(payload).catch(() => 0) : Promise.resolve(0),
    ])

  const totalMembersCount = totalCountRes ? totalCountRes.totalDocs : initialPage.stats.total

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6 lg:max-w-5xl pb-24">
      <MembersClient
        initialPage={initialPage}
        handlers={handlerDirectory.handlers}
        initialUnassignedCounts={handlerDirectory.unassignedCounts}
        currentFyCode={currentFy.code}
        canManage={canManageMembers(user)}
        isSuperAdmin={isSuperAdmin}
        initialPendingChildCount={initialPendingChildCount}
        whatsappRemindersEnabled={Boolean(portalSettings?.enableWhatsappSubsReminders)}
        initialScopedToOwn={scopeToOwnHandler}
        totalMembersCount={totalMembersCount}
        currentUser={{
          id: Number(user.id),
          name: user.name,
          phone: user.phone || null,
          email: user.email || null,
        }}
      />
    </main>
  )
}
