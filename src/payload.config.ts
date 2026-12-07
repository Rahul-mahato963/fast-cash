import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Repayments } from './collections/Repayments'
import { LoanApplications } from './collections/LoanApplications'
import { OfficerTokens } from './collections/OfficerTokens'
import { UpiPaymentAccounts } from './collections/UpiPaymentAccounts'


const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    user: Users.slug,
    components: {
      beforeDashboard: [
        {
          exportName: 'AdminDashboardStats',
          path: './app/(payload)/components/AdminDashboardStats',
        },
      ],
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  collections: [Users, Media, LoanApplications, Repayments, OfficerTokens, UpiPaymentAccounts],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL || '',
      
    },
    push: false,
  }),
  sharp,
  plugins: [],
})
