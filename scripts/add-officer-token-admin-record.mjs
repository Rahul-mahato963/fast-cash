import 'dotenv/config'
import pg from 'pg'

const { Client } = pg

const token = process.env.OFFICER_REGISTRATION_TOKEN?.trim()

if (!token) {
  throw new Error('OFFICER_REGISTRATION_TOKEN is missing in .env.')
}

const client = new Client({
  connectionString: process.env.DATABASE_URL,
})

await client.connect()

try {
  await client.query(`
    CREATE TABLE IF NOT EXISTS "officer_tokens" (
      "id" serial PRIMARY KEY NOT NULL,
      "token" varchar NOT NULL,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
    );

    CREATE INDEX IF NOT EXISTS "officer_tokens_updated_at_idx"
      ON "officer_tokens" USING btree ("updated_at");
    CREATE INDEX IF NOT EXISTS "officer_tokens_created_at_idx"
      ON "officer_tokens" USING btree ("created_at");
  `)

  const existing = await client.query('SELECT id FROM "officer_tokens" LIMIT 1;')

  if (existing.rowCount === 0) {
    await client.query('INSERT INTO "officer_tokens" ("token") VALUES ($1);', [token])
    console.log('Created Officer Token record in admin.')
  } else {
    console.log('Officer Token record already exists in admin.')
  }
} finally {
  await client.end()
}
