import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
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
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`SELECT 1;`)
}
