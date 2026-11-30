import type { GlobalConfig } from 'payload'
import { isAuthenticated, isSuperAdmin } from '../access/roles'

export const PortalSettings: GlobalConfig = {
  slug: 'portal-settings',
  label: 'Portal Settings',
  access: {
    read: isAuthenticated,
    update: isSuperAdmin,
  },
  fields: [
    {
      name: 'enableWhatsappSubsReminders',
      type: 'checkbox',
      label: 'Enable WhatsApp Subscription Reminders',
      defaultValue: false,
      admin: {
        description:
          'When enabled, Member Managers can send subscription arrears reminders via WhatsApp (both direct wa.me and Meta Cloud API template). Disabled by default until approved.',
      },
    },
    {
      name: 'whatsappSubsTemplateName',
      type: 'text',
      label: 'WhatsApp Subscription Reminder Template Name (Optional)',
      defaultValue: 'aiaia_subs_reminder',
      admin: {
        description:
          'Meta WhatsApp Business Cloud API Utility template name (if configured alongside WHATSAPP_ACCESS_TOKEN).',
        condition: (data) => Boolean(data?.enableWhatsappSubsReminders),
      },
    },
  ],
}
