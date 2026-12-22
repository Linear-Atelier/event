import type { CollectionConfig } from 'payload'
import {
  isAuthenticated,
  isBookingOfficerOrAdmin,
  isSuperAdmin,
} from '../access/roles'

export const LuckyDrawWinners: CollectionConfig = {
  slug: 'lucky-draw-winners',
  admin: {
    useAsTitle: 'prizeTitle',
    defaultColumns: [
      'prizeTitle',
      'entryCode',
      'winnerName',
      'drawMode',
      'ticketTypeName',
      'event',
      'drawnAt',
    ],
  },
  access: {
    read: isAuthenticated,
    create: isBookingOfficerOrAdmin,
    update: isSuperAdmin,
    delete: isBookingOfficerOrAdmin,
  },
  versions: false,
  fields: [
    {
      name: 'event',
      type: 'relationship',
      relationTo: 'events',
      required: true,
      index: true,
    },
    {
      name: 'drawMode',
      type: 'select',
      required: true,
      defaultValue: 'ticket',
      options: [
        { label: 'Ticket-Wise', value: 'ticket' },
        { label: 'Guest-Wise', value: 'guest' },
      ],
    },
    {
      name: 'prizeTitle',
      type: 'text',
      required: true,
    },
    {
      name: 'entryCode',
      type: 'text',
      required: true,
    },
    {
      name: 'winnerName',
      type: 'text',
      required: true,
    },
    {
      name: 'ticketTypeName',
      type: 'text',
    },
    {
      name: 'tablesSummary',
      type: 'text',
    },
    {
      name: 'booking',
      type: 'relationship',
      relationTo: 'bookings',
      required: true,
      index: true,
    },
    {
      name: 'bookingTicket',
      type: 'relationship',
      relationTo: 'booking-tickets',
      required: true,
      index: true,
    },
    {
      name: 'checkinSlot',
      type: 'relationship',
      relationTo: 'ticket-checkin-slots',
      index: true,
    },
    {
      name: 'drawnBy',
      type: 'relationship',
      relationTo: 'users',
    },
    {
      name: 'drawnAt',
      type: 'date',
      required: true,
    },
  ],
}
