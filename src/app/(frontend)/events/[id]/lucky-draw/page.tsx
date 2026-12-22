import React from 'react'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@payload-config'
import { canBookTickets, canViewEvents, getDefaultRouteForUser } from '@/access/roles'
import { getServerUser } from '@/lib/auth'
import { fetchEventLuckyDrawData } from '@/lib/lucky-draw'
import { LuckyDrawClient } from '@/components/LuckyDrawClient'

export const dynamic = 'force-dynamic'

export default async function EventLuckyDrawPage(props: {
  params: Promise<{ id: string }>
}) {
  const user = await getServerUser()
  if (!user) redirect('/login')
  if (!canViewEvents(user)) redirect(getDefaultRouteForUser(user))

  const { id } = await props.params
  const eventId = Number(id)
  if (!eventId || Number.isNaN(eventId)) notFound()

  const payload = await getPayload({ config })
  const data = await fetchEventLuckyDrawData({ payload, user, eventId })
  if (!data) notFound()

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6 lg:max-w-5xl pb-24 print:max-w-none print:p-0">
      <LuckyDrawClient initialData={data} canDraw={canBookTickets(user)} />
    </main>
  )
}
