import type { CollectionConfig } from 'payload'
import { fieldNeverReadable, isAuthenticated, isSuperAdmin } from '../access/roles'
import { generateEventKeyPair } from '../lib/crypto'
import { EVENT_COLOR_OPTIONS } from '../lib/event-colors'

async function fetchIconifySvg(iconId: string): Promise<string | null> {
  const clean = iconId.trim()
  if (!/^[a-z0-9-]+:[a-z0-9-]+$/i.test(clean)) return null
  const [prefix, name] = clean.split(':')
  try {
    const res = await fetch(
      `https://api.iconify.design/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg?width=28&height=28`,
    )
    if (!res.ok) return null
    const raw = (await res.text()).trim()
    if (!raw.startsWith('<svg')) return null
    return raw.replace(/<script[\s\S]*?<\/script>/gi, '')
  } catch {
    return null
  }
}

export const Events: CollectionConfig = {
  slug: 'events',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['code', 'name', 'date', 'venue', 'maxCapacity'],
  },
  access: {
    read: isAuthenticated,
    create: isSuperAdmin,
    update: isSuperAdmin,
    delete: isSuperAdmin,
  },
  versions: false,
  hooks: {
    beforeChange: [
      async ({ data, operation, originalDoc }) => {
        if (operation === 'create' && (!data.publicKey || !data.privateKeyEnc)) {
          const { publicKeyHex, privateKeyEnc } = await generateEventKeyPair()
          data.publicKey = publicKeyHex
          data.privateKeyEnc = privateKeyEnc
        }

        if (typeof data.icon === 'string') {
          const nextIcon = data.icon.trim()
          const prevIcon = (originalDoc?.icon as string | undefined)?.trim() || ''
          if (!nextIcon) {
            data.iconSvg = ''
          } else if (nextIcon !== prevIcon || !originalDoc?.iconSvg) {
            const svg = await fetchIconifySvg(nextIcon)
            if (svg) {
              data.iconSvg = svg
            }
          }
        }

        return data
      },
    ],
  },
  fields: [
    {
      name: 'code',
      type: 'text',
      required: true,
      unique: true,
      index: true,
    },
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'date',
      type: 'date',
      label: 'Start Date & Time',
      required: true,
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
        },
      },
    },
    {
      name: 'endDate',
      type: 'date',
      label: 'End Date & Time',
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
        },
        description:
          'Optional end time. Gate scanning & check-in stay open from 2 hours before start until 2 hours after end (fallback cutoff: 6 hours after start if left blank).',
      },
      validate: (value: unknown, { siblingData }: { siblingData?: Record<string, unknown> }) => {
        if (!value || !siblingData?.date) return true
        const start = new Date(String(siblingData.date)).getTime()
        const end = new Date(String(value)).getTime()
        if (!Number.isNaN(start) && !Number.isNaN(end) && end < start) {
          return 'End Date & Time must be after Start Date & Time.'
        }
        return true
      },
    },
    {
      name: 'venue',
      type: 'text',
      required: true,
    },
    {
      name: 'maxCapacity',
      type: 'number',
      label: 'Max Capacity (Guests)',
      min: 1,
      admin: {
        description:
          'Maximum total guests (pax) across all active bookings. Leave blank for unlimited. Couple = 2 guests.',
      },
    },
    {
      name: 'phases',
      type: 'array',
      label: 'Ticket Phases & Pricing',
      admin: {
        description:
          'Define each pricing phase (e.g. Early-Bird, Phase 1, Final Phase) with optional auto-start/end dates, and select reusable Ticket Types from the dropdown.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'phaseName',
              type: 'text',
              required: true,
              admin: {
                placeholder: 'e.g. Early-Bird, Phase 1, Final Phase / Event Day',
              },
            },
            {
              name: 'overrideStatus',
              type: 'select',
              required: true,
              defaultValue: 'auto',
              options: [
                { label: 'Auto (by Start/End Dates)', value: 'auto' },
                { label: 'Force Active', value: 'force_active' },
                { label: 'Force Inactive', value: 'force_inactive' },
              ],
            },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'startsAt',
              type: 'date',
              admin: {
                date: {
                  pickerAppearance: 'dayAndTime',
                },
                description: 'Optional auto-start date/time',
              },
            },
            {
              name: 'endsAt',
              type: 'date',
              admin: {
                date: {
                  pickerAppearance: 'dayAndTime',
                },
                description: 'Optional auto-end date/time',
              },
            },
          ],
        },
        {
          name: 'tickets',
          type: 'array',
          label: 'Tickets Offered in this Phase',
          required: true,
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'ticketType',
                  type: 'relationship',
                  relationTo: 'ticket-types',
                  required: true,
                },
                {
                  name: 'price',
                  type: 'number',
                  required: true,
                  min: 0,
                },
                {
                  name: 'maxQty',
                  type: 'number',
                  min: 1,
                },
              ],
            },
          ],
        },
      ],
    },
    {
      name: 'tables',
      type: 'array',
      label: 'Event Tables (By Table Type & Quantity)',
      admin: {
        description:
          'Select reusable Table Types and specify how many tables of each type exist for this event. Individual non-sharing table numbers (e.g. T-01 to T-30) are generated automatically.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'tableType',
              type: 'relationship',
              relationTo: 'table-types',
              required: true,
            },
            {
              name: 'quantity',
              type: 'number',
              required: true,
              defaultValue: 10,
              min: 1,
              admin: {
                description: 'Number of tables of this type',
              },
            },
            {
              name: 'prefixOverride',
              type: 'text',
              admin: {
                placeholder: 'Optional prefix (e.g. VIP, T)',
              },
            },
            {
              name: 'price',
              type: 'number',
              defaultValue: 0,
              min: 0,
              admin: {
                description: 'Optional reservation price per table (₹0 = free)',
              },
            },
          ],
        },
      ],
    },
    {
      name: 'color',
      type: 'select',
      label: 'Event Theme Color',
      defaultValue: 'sky',
      options: EVENT_COLOR_OPTIONS,
      admin: {
        position: 'sidebar',
        description: 'Pick an accent color for this event card and badges across the portal.',
      },
    },
    {
      name: 'icon',
      type: 'text',
      label: 'Event Icon (Iconify)',
      admin: {
        position: 'sidebar',
        components: {
          Field: '/components/admin/IconifyPickerField#IconifyPickerField',
        },
      },
    },
    {
      name: 'iconSvg',
      type: 'text',
      admin: {
        position: 'sidebar',
        hidden: true,
      },
    },
    {
      name: 'publicKey',
      type: 'text',
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Auto-generated Ed25519 public key (hex) for offline QR verification.',
      },
    },
    {
      name: 'privateKeyEnc',
      type: 'text',
      access: {
        read: fieldNeverReadable,
      },
      admin: {
        position: 'sidebar',
        hidden: true,
      },
    },
  ],
}
