import type { CollectionConfig } from 'payload'
import {
  isAuthenticated,
  isBookingOfficerOrAdmin,
  isBookingOrGateOrAdmin,
  isSuperAdmin,
} from '../access/roles'

export const BookingTickets: CollectionConfig = {
  slug: 'booking-tickets',
  admin: {
    useAsTitle: 'ticketCode',
    defaultColumns: [
      'ticketCode',
      'booking',
      'ticketTypeName',
      'attendeeNames',
      'paxCount',
      'unitPrice',
    ],
  },
  access: {
    read: isAuthenticated,
    create: isBookingOfficerOrAdmin,
    update: isBookingOfficerOrAdmin,
    delete: isSuperAdmin,
  },
  versions: false,
  hooks: {
    beforeDelete: [
      async ({ id, req }) => {
        await req.payload.delete({
          collection: 'ticket-checkin-slots',
          where: { bookingTicket: { equals: id } },
          overrideAccess: true,
          req,
        })
      },
    ],
  },
  fields: [
    {
      name: 'booking',
      type: 'relationship',
      relationTo: 'bookings',
      required: true,
      index: true,
    },
    {
      name: 'ticketCode',
      type: 'text',
      required: true,
      unique: true,
      index: true,
    },
    {
      name: 'ticketTypeName',
      type: 'text',
      required: true,
      defaultValue: 'Ticket',
    },
    {
      name: 'phaseName',
      type: 'text',
      required: true,
      defaultValue: 'Standard',
    },
    {
      name: 'phaseRowId',
      type: 'text',
      index: true,
    },
    {
      name: 'attendeeNames',
      type: 'text',
      admin: {
        description: 'Comma-separated guest name(s) assigned to this ticket.',
      },
    },
    {
      name: 'paxCount',
      type: 'number',
      required: true,
      min: 1,
    },
    {
      name: 'unitPrice',
      type: 'number',
      required: true,
      min: 0,
    },
  ],
}
