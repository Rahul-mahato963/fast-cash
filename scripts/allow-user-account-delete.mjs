import 'dotenv/config'
import pg from 'pg'

const { Client } = pg

const client = new Client({
  connectionString: process.env.DATABASE_URL,
})

await client.connect()

try {
  await client.query(`
    ALTER TABLE IF EXISTS "loan_applications"
      ALTER COLUMN "applicant_id" DROP NOT NULL;

    ALTER TABLE IF EXISTS "media"
      ALTER COLUMN "uploaded_by_id" DROP NOT NULL;
  `)

  const { rows } = await client.query(`
    SELECT table_name, column_name, is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND (
        (table_name = 'loan_applications' AND column_name = 'applicant_id')
        OR (table_name = 'media' AND column_name = 'uploaded_by_id')
      )
    ORDER BY table_name, column_name;
  `)

  console.log(
    rows.map((row) => `${row.table_name}.${row.column_name}: nullable=${row.is_nullable}`).join('\n'),
  )
} finally {
  await client.end()
}
