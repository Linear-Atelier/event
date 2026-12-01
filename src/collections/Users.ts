import type { CollectionConfig } from 'payload'
import {
  fieldSuperAdminOnly,
  isAuthenticated,
  isSuperAdmin,
  isSuperAdminAdminAccess,
  USER_ROLE_OPTIONS,
} from '../access/roles'

export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'phone', 'roles'],
  },
  auth: {
    tokenExpiration: 60 * 60 * 24, // 24 hours
    forgotPassword: {
      generateEmailSubject: () => 'Reset your AIAIA Cochin Committee Portal password',
      generateEmailHTML: (args) => {
        const token = args?.token || ''
        const userName = (args?.user as { name?: string } | undefined)?.name || 'Committee Member'
        const origin =
          args?.req?.headers?.get('origin') ||
          process.env.NEXT_PUBLIC_SITE_URL ||
          'http://localhost:3000'
        const resetUrl = `${origin.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(token)}`

        return `
          <div style="font-family: 'Nunito Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 28px 24px; background: #ffffff; color: #0f172a;">
            <p style="margin: 0 0 16px; text-align: center; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #64748b; font-weight: 700;">
              AIAIA Cochin Branch · Committee Portal
            </p>

            <p style="margin: 0 0 12px; font-size: 15px; line-height: 1.6; color: #0f172a;">
              Hello <strong>${userName}</strong>,
            </p>
            <p style="margin: 0 0 22px; font-size: 14px; line-height: 1.6; color: #334155;">
              We received a request to reset your Committee Portal password. Click the button below to choose a new password.
            </p>

            <div style="text-align: center; margin: 0 0 22px;">
              <a href="${resetUrl}" style="display: inline-block; background: #0f172a; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 14px 28px; border-radius: 14px;">
                Reset Password
              </a>
            </div>

            <p style="margin: 0 0 12px; font-size: 12px; line-height: 1.6; color: #64748b;">
              Or copy and paste this link into your browser:<br />
              <a href="${resetUrl}" style="color: #2563eb; word-break: break-all;">${resetUrl}</a>
            </p>

            <p style="margin: 0; font-size: 12px; line-height: 1.6; color: #64748b;">
              If you didn't request a password reset, you can safely ignore this email.
            </p>

            <div style="border-top: 1px dashed #e2e8f0; margin: 22px 0 14px;"></div>
            <p style="font-size: 11px; color: #94a3b8; text-align: center; margin: 0;">
              Linear Atelier · Digital Partner
            </p>
          </div>
        `
      },
    },
  },
  access: {
    admin: isSuperAdminAdminAccess,
    read: isAuthenticated,
    create: isSuperAdmin,
    update: isSuperAdmin,
    delete: isSuperAdmin,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'phone',
      type: 'text',
      index: true,
    },
    {
      name: 'roles',
      type: 'select',
      hasMany: true,
      required: true,
      defaultValue: ['committee_member'],
      saveToJWT: true,
      options: USER_ROLE_OPTIONS,
      access: {
        create: fieldSuperAdminOnly,
        update: fieldSuperAdminOnly,
      },
    },
  ],
  versions: false,
}
