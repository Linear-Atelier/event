import type { CollectionConfig } from 'payload'
import { isAuthenticated, isMemberManagerOrAdmin } from '../access/roles'
import { parseFinancialYearCode } from '../lib/financial-year'
import { recomputeMemberSubsStatus } from '../lib/member-subscriptions'

export const MemberSubscriptions: CollectionConfig = {
  slug: 'member-subscriptions',
  admin: {
    useAsTitle: 'financialYear',
    defaultColumns: ['member', 'financialYear', 'amountPaid', 'receiptNo', 'paymentMode', 'paidAt'],
  },
  access: {
    read: isAuthenticated,
    create: isMemberManagerOrAdmin,
    update: isMemberManagerOrAdmin,
    delete: isMemberManagerOrAdmin,
  },
  versions: false,
  hooks: {
    beforeValidate: [
      async ({ data, operation, originalDoc, req }) => {
        if (!data) return data
        if (typeof data.financialYear === 'string') {
          const parsed = parseFinancialYearCode(data.financialYear)
          if (!parsed) {
            throw new Error(
              `Invalid Financial Year "${data.financialYear}". Use format FY26-27 or 2026-2027.`,
            )
          }
          data.financialYear = parsed.code
        }
        if (typeof data.receiptNo === 'string') {
          data.receiptNo = data.receiptNo.trim() || null
        }
        if (typeof data.notes === 'string') {
          data.notes = data.notes.trim() || null
        }

        const memberRef = data.member ?? originalDoc?.member
        const memberId =
          typeof memberRef === 'object' && memberRef !== null ? memberRef.id : memberRef
        const fy = data.financialYear ?? originalDoc?.financialYear

        if (memberId && fy) {
          const existing = await req.payload.find({
            collection: 'member-subscriptions',
            overrideAccess: true,
            where: {
              and: [
                { member: { equals: memberId } },
                { financialYear: { equals: fy } },
              ],
            },
            limit: 2,
            depth: 0,
            req,
          })
          const conflict = existing.docs.find(
            (d) => operation === 'create' || Number(d.id) !== Number(originalDoc?.id),
          )
          if (conflict) {
            throw new Error(
              `A subscription record for ${fy} already exists for this member.`,
            )
          }
        }

        return data
      },
    ],
    afterChange: [
      async ({ doc, req, context }) => {
        if (context?.skipMemberSubsRecompute) return doc
        const memberId =
          typeof doc.member === 'object' && doc.member !== null ? doc.member.id : doc.member
        if (memberId) {
          await recomputeMemberSubsStatus(req.payload, Number(memberId), req)
        }
        return doc
      },
    ],
    afterDelete: [
      async ({ doc, req, context }) => {
        if (context?.skipMemberSubsRecompute) return doc
        const memberId =
          typeof doc.member === 'object' && doc.member !== null ? doc.member.id : doc.member
        if (memberId) {
          await recomputeMemberSubsStatus(req.payload, Number(memberId), req)
        }
        return doc
      },
    ],
  },
  fields: [
    {
      name: 'member',
      type: 'relationship',
      relationTo: 'members',
      required: true,
      index: true,
    },
    {
      name: 'financialYear',
      type: 'text',
      label: 'Financial Year',
      required: true,
      index: true,
      admin: {
        description: 'Normalized FY code (e.g. FY26-27).',
      },
    },
    {
      name: 'amountPaid',
      type: 'number',
      label: 'Amount Paid (₹)',
      required: true,
      min: 0,
      defaultValue: 0,
    },
    {
      name: 'receiptNo',
      type: 'text',
      label: 'Receipt No',
      index: true,
    },
    {
      name: 'paidAt',
      type: 'date',
      label: 'Paid Date',
      admin: {
        date: {
          pickerAppearance: 'dayOnly',
        },
      },
    },
    {
      name: 'paymentMode',
      type: 'select',
      label: 'Payment Mode',
      defaultValue: 'CASH',
      options: [
        { label: 'Cash', value: 'CASH' },
        { label: 'UPI', value: 'UPI' },
        { label: 'Bank Transfer', value: 'BANK_TRANSFER' },
        { label: 'Legacy Sheet', value: 'LEGACY' },
        { label: 'Waived / Exempt', value: 'WAIVED' },
      ],
    },
    {
      name: 'notes',
      type: 'text',
      label: 'Notes',
    },
    {
      name: 'recordedBy',
      type: 'relationship',
      relationTo: 'users',
      label: 'Recorded By',
    },
  ],
}
