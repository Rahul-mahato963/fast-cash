import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE IF EXISTS "loan_applications"
      ALTER COLUMN "applicant_id" DROP NOT NULL;

    ALTER TABLE IF EXISTS "media"
      ALTER COLUMN "uploaded_by_id" DROP NOT NULL;
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`SELECT 1;`)
}
