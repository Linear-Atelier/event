import type { CollectionConfig, Where } from 'payload'
import {
  canCreateMemberRecord,
  isAuthenticated,
  isMemberManagerOrAdmin,
  isSuperAdmin,
} from '../access/roles'
import { recomputeMemberSubsStatus } from '../lib/member-subscriptions'

export const Members: CollectionConfig = {
  slug: 'members',
  admin: {
    useAsTitle: 'fullName',
    defaultColumns: [
      'memberCode',
      'title',
      'fullName',
      'subscriptionAmount',
      'handler',
      'subsStatus',
      'refNo',
    ],
  },
  access: {
    read: isAuthenticated,
    create: canCreateMemberRecord,
    update: isMemberManagerOrAdmin,
    delete: isSuperAdmin,
  },
  versions: false,
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (!data) return data
        const first = typeof data.firstName === 'string' ? data.firstName.trim() : ''
        const last = typeof data.surname === 'string' ? data.surname.trim() : ''
        if (first || last) {
          data.firstName = first
          data.surname = last
          data.fullName = [first, last].filter(Boolean).join(' ')
        } else if (typeof data.fullName === 'string' && data.fullName.trim()) {
          data.fullName = data.fullName.trim()
        }
        if (typeof data.memberCode === 'string') {
          data.memberCode = data.memberCode.trim() || null
        }
        if (typeof data.refNo === 'string') {
          data.refNo = data.refNo.trim() || null
        }
        if (typeof data.phone === 'string') {
          data.phone = data.phone.trim() || null
        }
        if (typeof data.nickname === 'string') {
          data.nickname = data.nickname.trim() || null
        }
        if (data.isChildMember) {
          data.subscriptionAmount = 0
          data.youth = false
          data.spouseOfMember = false
          data.childOfMember = false
          data.joinedFy = null
        }
        if (data.isArchived) {
          data.subsStatus = 'inactive'
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, req, context }) => {
        if (context?.skipMemberSubsRecompute) return doc
        if (
          previousDoc &&
          (Boolean(doc.isArchived) !== Boolean(previousDoc.isArchived) ||
            (doc.joinedFy || null) !== (previousDoc.joinedFy || null))
        ) {
          await recomputeMemberSubsStatus(req.payload, Number(doc.id), req)
        }
        return doc
      },
    ],
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'memberCode',
          type: 'text',
          label: 'Member Code',
          unique: true,
          index: true,
          admin: {
            width: '50%',
            description: 'Unique branch member code (e.g. MEM-001).',
          },
        },
        {
          name: 'refNo',
          type: 'text',
          label: 'REF NO',
          index: true,
          admin: {
            width: '50%',
            description: 'Legacy SOAM sheet reference number (non-unique).',
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'title',
          type: 'select',
          label: 'Title',
          options: [
            { label: 'Mr.', value: 'Mr.' },
            { label: 'Mrs.', value: 'Mrs.' },
            { label: 'Ms.', value: 'Ms.' },
            { label: 'Miss', value: 'Miss' },
          ],
          admin: {
            width: '20%',
          },
        },
        {
          name: 'firstName',
          type: 'text',
          label: 'Name',
          index: true,
          admin: {
            width: '40%',
          },
        },
        {
          name: 'surname',
          type: 'text',
          label: 'Surname',
          index: true,
          admin: {
            width: '40%',
          },
        },
      ],
    },
    {
      name: 'nickname',
      type: 'text',
      label: 'Nickname',
      index: true,
      admin: {
        description: 'Optional pet name / commonly known name.',
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'fullName',
          type: 'text',
          label: 'Full Name',
          required: true,
          index: true,
          admin: {
            width: '80%',
            description: 'Auto-populated from Name + Surname.',
          },
        },
        {
          name: 'youth',
          type: 'checkbox',
          defaultValue: false,
          admin: {
            width: '20%',
            style: {
              alignSelf: 'flex-end',
            },
          },
        },
      ],
    },
    {
      name: 'spouseOfMember',
      type: 'checkbox',
      label: 'Spouse of a Member',
      defaultValue: false,
    },
    {
      name: 'childOfMember',
      type: 'checkbox',
      label: 'Child of a Member',
      defaultValue: false,
    },
    {
      name: 'isChildMember',
      type: 'checkbox',
      label: 'Child Member (No Subscription)',
      defaultValue: false,
      index: true,
    },
    {
      name: 'parentOne',
      type: 'relationship',
      relationTo: 'members',
      label: 'Parent Member 1',
      index: true,
      filterOptions: ({ id }) => {
        const clauses: Where[] = [{ isChildMember: { not_equals: true } }]
        if (id) clauses.push({ id: { not_equals: id } })
        return { and: clauses }
      },
    },
    {
      name: 'parentTwo',
      type: 'relationship',
      relationTo: 'members',
      label: 'Parent Member 2 (Optional)',
      index: true,
      filterOptions: ({ id }) => {
        const clauses: Where[] = [{ isChildMember: { not_equals: true } }]
        if (id) clauses.push({ id: { not_equals: id } })
        return { and: clauses }
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'subscriptionAmount',
          type: 'number',
          label: 'Annual Subscription (₹)',
          defaultValue: 240,
          min: 0,
          admin: {
            width: '50%',
          },
        },
        {
          name: 'handler',
          type: 'relationship',
          relationTo: 'users',
          label: 'C/Member (Handler)',
          index: true,
          filterOptions: {
            roles: {
              in: ['member_manager'],
            },
          },
          admin: {
            width: '50%',
            description: 'Committee Member point of contact for this member.',
          },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'phone',
          type: 'text',
          index: true,
          admin: {
            width: '35%',
          },
        },
        {
          name: 'email',
          type: 'email',
          admin: {
            width: '35%',
          },
        },
        {
          name: 'dob',
          type: 'date',
          label: 'Date of Birth',
          admin: {
            width: '30%',
            date: {
              pickerAppearance: 'dayOnly',
            },
          },
        },
      ],
    },
    {
      name: 'address',
      type: 'textarea',
      label: 'Address',
    },
    {
      name: 'joinedFy',
      type: 'text',
      label: 'Member Since (FY)',
      admin: {
        position: 'sidebar',
        description:
          'Optional April–March FY code (e.g. FY20-21). Defaults to earliest paid subscription if blank.',
      },
    },
    {
      name: 'isArchived',
      type: 'checkbox',
      label: 'Archive Member',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description:
          'Member resigned, deceased, or left branch — locks profile fields and excludes from arrears & reminders.',
      },
    },
    {
      name: 'subsStatus',
      type: 'select',
      required: true,
      defaultValue: 'arrears',
      options: [
        { label: 'Active', value: 'active' },
        { label: 'Arrears', value: 'arrears' },
        { label: 'Inactive', value: 'inactive' },
      ],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'subsPaidUntil',
      type: 'date',
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'lastReminderSentAt',
      type: 'date',
      label: 'Last Reminder Sent',
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'lastReminderChannel',
      type: 'text',
      label: 'Last Reminder Channel',
      admin: {
        position: 'sidebar',
      },
    },
  ],
}
