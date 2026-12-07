import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "upi_payment_accounts" (
      "id" serial PRIMARY KEY NOT NULL,
      "label" varchar NOT NULL,
      "payee_name" varchar NOT NULL,
      "upi_id" varchar NOT NULL,
      "show_to_applicants" boolean DEFAULT false,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS "upi_payment_accounts_single_active_idx"
      ON "upi_payment_accounts" ("show_to_applicants")
      WHERE "show_to_applicants" IS TRUE;
    CREATE INDEX IF NOT EXISTS "upi_payment_accounts_updated_at_idx"
      ON "upi_payment_accounts" USING btree ("updated_at");
    CREATE INDEX IF NOT EXISTS "upi_payment_accounts_created_at_idx"
      ON "upi_payment_accounts" USING btree ("created_at");
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP INDEX IF EXISTS "upi_payment_accounts_single_active_idx";
    DROP INDEX IF EXISTS "upi_payment_accounts_updated_at_idx";
    DROP INDEX IF EXISTS "upi_payment_accounts_created_at_idx";
    DROP TABLE IF EXISTS "upi_payment_accounts";
  `)
}
