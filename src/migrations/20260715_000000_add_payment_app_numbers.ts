import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "upi_payment_accounts"
      ADD COLUMN IF NOT EXISTS "google_pay_number" varchar,
      ADD COLUMN IF NOT EXISTS "phone_pe_number" varchar;
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "upi_payment_accounts"
      DROP COLUMN IF EXISTS "google_pay_number",
      DROP COLUMN IF EXISTS "phone_pe_number";
  `)
}
