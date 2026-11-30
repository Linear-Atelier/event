import React from 'react'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@payload-config'
import {
  canManageMembers,
  canViewMembers,
  getDefaultRouteForUser,
} from '@/access/roles'
import { getServerUser } from '@/lib/auth'
import { compareFinancialYearCodesDesc, getFinancialYearForDate } from '@/lib/financial-year'
import {
  MembersClient,
  type MemberRow,
  type MemberSubRow,
} from '@/components/MembersClient'
import type { User } from '@/payload-types'

export const dynamic = 'force-dynamic'

export default async function MembersPage() {
  const user = await getServerUser()
  if (!user) redirect('/login')
  if (!canViewMembers(user)) redirect(getDefaultRouteForUser(user))

  const payload = await getPayload({ config })
  const currentFy = getFinancialYearForDate(new Date())

  const [membersRes, subsRes, usersRes] = await Promise.all([
    payload.find({
      collection: 'members',
      user,
      overrideAccess: false,
      sort: 'surname',
      limit: 3000,
      depth: 1,
    }),
    payload.find({
      collection: 'member-subscriptions',
      user,
      overrideAccess: false,
      limit: 20000,
      depth: 0,
    }),
    payload.find({
      collection: 'users',
      user,
      overrideAccess: false,
      sort: 'name',
      limit: 200,
      depth: 0,
    }),
  ])

  const subsByMember = new Map<number, MemberSubRow[]>()
  for (const s of subsRes.docs) {
    const mId =
      typeof s.member === 'object' && s.member !== null
        ? Number(s.member.id)
        : Number(s.member)
    if (!mId) continue
    const list = subsByMember.get(mId) || []
    list.push({
      id: Number(s.id),
      financialYear: s.financialYear,
      amountPaid: Number(s.amountPaid) || 0,
      receiptNo: s.receiptNo || null,
      paidAt: s.paidAt || null,
      paymentMode: s.paymentMode || 'CASH',
      notes: s.notes || null,
    })
    subsByMember.set(mId, list)
  }

  for (const list of subsByMember.values()) {
    list.sort((a, b) => compareFinancialYearCodesDesc(a.financialYear, b.financialYear))
  }

  const memberRows: MemberRow[] = membersRes.docs.map((m) => {
    const handlerObj =
      typeof m.handler === 'object' && m.handler !== null ? (m.handler as User) : null
    return {
      id: Number(m.id),
      memberCode: m.memberCode || null,
      refNo: m.refNo || null,
      title: m.title || null,
      firstName: m.firstName || m.fullName,
      surname: m.surname || null,
      fullName: m.fullName,
      subscriptionAmount: Number(m.subscriptionAmount) || 0,
      handlerId: handlerObj ? Number(handlerObj.id) : m.handler ? Number(m.handler) : null,
      handlerName: handlerObj?.name || null,
      phone: m.phone || null,
      email: m.email || null,
      dob: m.dob ? String(m.dob).slice(0, 10) : null,
      address: m.address || null,
      youth: Boolean(m.youth),
      isInactive: Boolean(m.isInactive),
      subsStatus: m.subsStatus,
      subsPaidUntil: m.subsPaidUntil || null,
      subscriptions: subsByMember.get(Number(m.id)) || [],
    }
  })

  const handlerOptions = usersRes.docs.map((u) => ({
    id: Number(u.id),
    name: u.name,
  }))

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6 lg:max-w-5xl pb-20">
      <MembersClient
        initialMembers={memberRows}
        handlers={handlerOptions}
        currentFyCode={currentFy.code}
        canManage={canManageMembers(user)}
      />
    </main>
  )
}
