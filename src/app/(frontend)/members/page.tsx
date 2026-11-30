import React from 'react'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@payload-config'
import {
  canManageMembers,
  canViewMembers,
  getDefaultRouteForUser,
  hasAnyRole,
} from '@/access/roles'
import { getServerUser } from '@/lib/auth'
import { getFinancialYearForDate } from '@/lib/financial-year'
import { fetchMembersPage, MEMBERS_PAGE_SIZE } from '@/lib/members-query'
import { MembersClient } from '@/components/MembersClient'

export const dynamic = 'force-dynamic'

export default async function MembersPage() {
  const user = await getServerUser()
  if (!user) redirect('/login')
  if (!canViewMembers(user)) redirect(getDefaultRouteForUser(user))

  const payload = await getPayload({ config })
  const currentFy = getFinancialYearForDate(new Date())
  const scopeToOwnHandler = hasAnyRole(user, ['member_manager'])

  const [initialPage, totalCountRes, usersRes, portalSettings] = await Promise.all([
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
    payload.find({
      collection: 'users',
      user,
      overrideAccess: false,
      sort: 'name',
      limit: 200,
      depth: 0,
    }),
    payload
      .findGlobal({
        slug: 'portal-settings',
        overrideAccess: true,
      })
      .catch(() => null),
  ])

  const handlerOptions = usersRes.docs
    .filter((u) => hasAnyRole(u, ['member_manager']))
    .map((u) => ({
      id: Number(u.id),
      name: u.name,
      phone: u.phone || null,
      email: u.email || null,
    }))

  const totalMembersCount = totalCountRes ? totalCountRes.totalDocs : initialPage.stats.total

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6 lg:max-w-5xl pb-24">
      <MembersClient
        initialPage={initialPage}
        handlers={handlerOptions}
        currentFyCode={currentFy.code}
        canManage={canManageMembers(user)}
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
