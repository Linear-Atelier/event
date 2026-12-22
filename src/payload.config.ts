import { postgresAdapter } from '@payloadcms/db-postgres'
import { mcpPlugin } from '@payloadcms/plugin-mcp'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { s3Storage } from '@payloadcms/storage-s3'
import { sharpTransformer } from '@payloadcms/transformer-sharp'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'

import { Bookings } from './collections/Bookings'
import { BookingTables } from './collections/BookingTables'
import { BookingTickets } from './collections/BookingTickets'
import { Events } from './collections/Events'
import { LuckyDrawWinners } from './collections/LuckyDrawWinners'
import { TableTypes } from './collections/TableTypes'
import { Media } from './collections/Media'
import { Members } from './collections/Members'
import { MemberSubscriptions } from './collections/MemberSubscriptions'
import { NotificationLogs } from './collections/NotificationLogs'
import { TicketCheckinSlots } from './collections/TicketCheckinSlots'
import { TicketTypes } from './collections/TicketTypes'
import { Users } from './collections/Users'
import { AssociationArticles } from './globals/AssociationArticles'
import { PortalSettings } from './globals/PortalSettings'
import { plunkEmailAdapter } from './lib/plunk-email-adapter'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    meta: {
      titleSuffix: ' — AIAIA Cochin Ticketing',
    },
  },
  collections: [
    Users,
    Members,
    MemberSubscriptions,
    Events,
    TicketTypes,
    TableTypes,
    Bookings,
    BookingTickets,
    BookingTables,
    TicketCheckinSlots,
    LuckyDrawWinners,
    NotificationLogs,
    Media,
  ],
  globals: [PortalSettings, AssociationArticles],
  editor: lexicalEditor(),
  email: plunkEmailAdapter({
    apiKey: process.env.PLUNK_API_KEY,
    apiUrl: process.env.PLUNK_API_URL,
    defaultFromAddress: process.env.PLUNK_FROM_EMAIL || 'tickets@linearatelier.com',
    defaultFromName: process.env.PLUNK_FROM_NAME || 'AIAIA Cochin Branch',
  }),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    push: false,
    pool: {
      connectionString: process.env.DATABASE_URL || '',
      max: 10,
    },
    beforeSchemaInit: [
      ({ schema }) => ({
        ...schema,
        tables: {},
        relations: {},
        enums: {},
      }),
    ],
  }),
  plugins: [mcpPlugin({})],
  storage: [
    s3Storage({
      enabled: Boolean(
        process.env.R2_BUCKET &&
          process.env.R2_ENDPOINT &&
          process.env.R2_ACCESS_KEY_ID &&
          process.env.R2_SECRET_ACCESS_KEY,
      ),
      collections: {
        media: true,
      },
      bucket: process.env.R2_BUCKET || '',
      config: {
        endpoint: process.env.R2_ENDPOINT || '',
        region: process.env.R2_REGION || 'auto',
        credentials: {
          accessKeyId: process.env.R2_ACCESS_KEY_ID || '',
          secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || '',
        },
        forcePathStyle: true,
      },
    }),
  ],
  upload: {
    transformers: [sharpTransformer()],
  },
})

