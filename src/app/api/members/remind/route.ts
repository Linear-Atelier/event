import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { canManageMembers } from '@/access/roles'
import { getRequestUser } from '@/lib/auth'
import { formatFinancialYearRange, getFinancialYearForDate } from '@/lib/financial-year'
import { sendWhatsAppTemplate } from '@/lib/notifications'
import { buildMemberSubscriptionLedger } from '@/lib/subscription-ledger'
import type { User } from '@/payload-types'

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
    const memberIds: number[] = Array.isArray(body.memberIds)
      ? body.memberIds.map(Number).filter((n: number) => Number.isInteger(n) && n > 0)
      : body.memberId
        ? [Number(body.memberId)].filter((n) => Number.isInteger(n) && n > 0)
        : []

    if (memberIds.length === 0) {
      return NextResponse.json({ error: 'No member IDs provided' }, { status: 400 })
    }

    const channel = (body.channel || 'email') as 'email' | 'whatsapp' | 'both' | 'wa_manual'

    const payload = await getPayload({ config })
    const portalSettings = await payload.findGlobal({
      slug: 'portal-settings',
      overrideAccess: true,
    })
    const whatsappEnabled = Boolean(portalSettings?.enableWhatsappSubsReminders)
    const waTemplateName =
      portalSettings?.whatsappSubsTemplateName?.trim() || 'aiaia_subs_reminder'

    if ((channel === 'whatsapp' || channel === 'wa_manual') && !whatsappEnabled) {
      return NextResponse.json(
        {
          error:
            'WhatsApp subscription reminders are currently disabled. A Super Admin can enable them in /admin → Portal Settings.',
        },
        { status: 403 },
      )
    }

    const currentFy = getFinancialYearForDate(new Date())
    const [membersRes, subsRes] = await Promise.all([
      payload.find({
        collection: 'members',
        overrideAccess: true,
        where: { id: { in: memberIds } },
        limit: memberIds.length,
        depth: 1,
      }),
      payload.find({
        collection: 'member-subscriptions',
        overrideAccess: true,
        where: { member: { in: memberIds } },
        limit: 5000,
        depth: 0,
      }),
    ])

    const subsByMember = new Map<
      number,
      Array<{
        id: number
        financialYear: string
        amountPaid: number
        receiptNo: string | null
        paidAt: string | null
        paymentMode: string
        notes: string | null
      }>
    >()
    for (const s of subsRes.docs) {
      const mId =
        typeof s.member === 'object' && s.member !== null
          ? Number(s.member.id)
          : Number(s.member)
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

    let sentEmail = 0
    let sentWhatsApp = 0
    let loggedManualWa = 0
    let skippedNoContact = 0
    let skippedNoDue = 0
    const errors: string[] = []
    const nowIso = new Date().toISOString()

    for (const m of membersRes.docs) {
      if (m.isChildMember) {
        skippedNoDue += 1
        continue
      }
      const mId = Number(m.id)
      const subs = subsByMember.get(mId) || []
      const annualRate = Number(m.subscriptionAmount) || 0
      const ledger = buildMemberSubscriptionLedger({
        joinedFy: m.joinedFy || null,
        subscriptionAmount: annualRate,
        subscriptions: subs,
        currentFyCode: currentFy.code,
        isArchived: Boolean(m.isArchived),
        isChildMember: Boolean(m.isChildMember),
      })

      if (ledger.unpaidYears.length === 0) {
        skippedNoDue += 1
        continue
      }

      const displayName = `${m.title ? `${m.title} ` : ''}${m.fullName}`
      const handlerObj =
        typeof m.handler === 'object' && m.handler !== null ? (m.handler as User) : null
      const contactUser = handlerObj || user

      const senderName = contactUser.name?.trim() || null
      const senderPhone = contactUser.phone?.trim() || null
      const senderEmail = contactUser.email?.trim() || null

      const contactLine = senderName
        ? [senderName, senderPhone, senderEmail].filter(Boolean).join(' · ')
        : 'your Committee Member handler or the AIAIA Cochin Committee'

      const escapeHtml = (val: string) =>
        val
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')

      // Manual wa.me click logging
      if (channel === 'wa_manual') {
        await payload.update({
          collection: 'members',
          id: mId,
          overrideAccess: true,
          data: {
            lastReminderSentAt: nowIso,
            lastReminderChannel: 'whatsapp',
          },
          context: { skipMemberSubsRecompute: true },
        })
        loggedManualWa += 1
        continue
      }

      const wantsEmail = channel === 'email' || channel === 'both'
      const wantsWa = (channel === 'whatsapp' || channel === 'both') && whatsappEnabled

      const memberSentChannels: string[] = []

      if (wantsEmail && m.email) {
        try {
          const rowsHtml = ledger.unpaidYears
            .map(
              (fy) =>
                `<tr>
                  <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; font-weight: 600;">${formatFinancialYearRange(fy)}</td>
                  <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: 700;">₹${annualRate.toLocaleString('en-IN')}</td>
                </tr>`,
            )
            .join('')

          const html = `
            <div style="font-family: 'Nunito Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 28px 24px; background: #ffffff; color: #0f172a;">
              <p style="margin: 0 0 14px; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #64748b; font-weight: 700;">
                AIAIA Cochin Branch · Annual Subscription Reminder
              </p>
              <p style="margin: 0 0 12px; font-size: 15px; line-height: 1.6;">
                Dear <strong>${displayName}</strong>,
              </p>
              <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.6; color: #334155;">
                Warm greetings from AIAIA Cochin Branch. Our records show the following annual subscription ${ledger.unpaidYears.length === 1 ? 'year is' : 'years are'} currently pending:
              </p>

              <table style="width: 100%; border-collapse: collapse; background: #f8fafc; border-radius: 12px; overflow: hidden; font-size: 13px; margin-bottom: 16px;">
                <thead>
                  <tr style="background: #f1f5f9; color: #475569; text-align: left;">
                    <th style="padding: 8px 10px;">Financial Year (Apr – Mar)</th>
                    <th style="padding: 8px 10px; text-align: right;">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  ${rowsHtml}
                  <tr style="background: #fffbeb; color: #92400e;">
                    <td style="padding: 10px; font-weight: 800;">Total Due (${ledger.unpaidYears.length} ${ledger.unpaidYears.length === 1 ? 'year' : 'years'})</td>
                    <td style="padding: 10px; text-align: right; font-weight: 800; font-size: 15px;">₹${ledger.totalArrearsAmount.toLocaleString('en-IN')}</td>
                  </tr>
                </tbody>
              </table>

              <p style="margin: 0 0 12px; font-size: 14px; line-height: 1.6; color: #334155;">
                Kindly contact ${senderName ? `<strong>${escapeHtml(senderName)}</strong>` : `<strong>${escapeHtml(contactLine)}</strong>`} to settle your subscription and keep your branch membership active.
              </p>

              ${senderName || senderPhone || senderEmail
              ? `<div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; margin: 0 0 16px; font-size: 13px; line-height: 1.6; color: #334155;">
                      <div style="font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: #64748b; font-weight: 700; margin-bottom: 4px;">
                        Committee Contact
                      </div>
                      ${senderName ? `<div style="font-weight: 700; color: #0f172a;">${escapeHtml(senderName)}</div>` : ''}
                      ${senderPhone ? `<div>Phone: <a href="tel:${escapeHtml(senderPhone.replace(/[^\d+]/g, ''))}" style="color: #0f172a; font-weight: 600; text-decoration: none;">${escapeHtml(senderPhone)}</a></div>` : ''}
                      ${senderEmail ? `<div>Email: <a href="mailto:${escapeHtml(senderEmail)}" style="color: #0f172a; font-weight: 600; text-decoration: none;">${escapeHtml(senderEmail)}</a></div>` : ''}
                    </div>`
              : ''
            }

              <div style="border-top: 1px dashed #e2e8f0; margin: 20px 0 12px;"></div>
              <p style="font-size: 11px; color: #94a3b8; text-align: center; margin: 0;">
                AIAIA Cochin Branch · Linear Atelier · Digital Partner
              </p>
            </div>
          `

          await payload.sendEmail({
            to: m.email,
            subject: `AIAIA Cochin Subscription Reminder · ₹${ledger.totalArrearsAmount.toLocaleString('en-IN')} Due`,
            html,
          })
          sentEmail += 1
          memberSentChannels.push('email')
        } catch (err) {
          errors.push(
            `${displayName} (Email): ${err instanceof Error ? err.message : 'Failed'}`,
          )
        }
      }

      if (wantsWa && m.phone) {
        const waRes = await sendWhatsAppTemplate({
          toPhone: m.phone,
          templateName: waTemplateName,
          bodyParams: [
            displayName,
            ledger.unpaidYears.map((fy) => formatFinancialYearRange(fy)).join(', '),
            `₹${ledger.totalArrearsAmount.toLocaleString('en-IN')}`,
            contactLine,
          ],
        })
        if (waRes.ok) {
          sentWhatsApp += 1
          memberSentChannels.push('whatsapp')
        } else {
          errors.push(`${displayName} (WhatsApp): ${waRes.error || 'Failed'}`)
        }
      }

      if (memberSentChannels.length > 0) {
        await payload.update({
          collection: 'members',
          id: mId,
          overrideAccess: true,
          data: {
            lastReminderSentAt: nowIso,
            lastReminderChannel: memberSentChannels.join('+'),
          },
          context: { skipMemberSubsRecompute: true },
        })
      } else if ((!wantsEmail || !m.email) && (!wantsWa || !m.phone)) {
        skippedNoContact += 1
      }
    }

    return NextResponse.json({
      success: true,
      sentEmail,
      sentWhatsApp,
      loggedManualWa,
      skippedNoContact,
      skippedNoDue,
      errors,
      timestamp: nowIso,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to send reminders'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
