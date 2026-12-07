import 'dotenv/config'
import pg from 'pg'

const { Client } = pg

const client = new Client({
  connectionString: process.env.DATABASE_URL,
})

await client.connect()

try {
  await client.query(`
    CREATE TABLE IF NOT EXISTS "users_kyc_user_photos" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" varchar PRIMARY KEY NOT NULL,
      "photo_id" integer NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "users_kyc_emergency_contacts" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" varchar PRIMARY KEY NOT NULL,
      "name" varchar NOT NULL,
      "relation" varchar NOT NULL,
      "phone" varchar NOT NULL
    );

    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'users_kyc_user_photos_photo_id_media_id_fk'
      ) THEN
        ALTER TABLE "users_kyc_user_photos"
        ADD CONSTRAINT "users_kyc_user_photos_photo_id_media_id_fk"
        FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id")
        ON DELETE set null ON UPDATE no action;
      END IF;
    END $$;

    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'users_kyc_user_photos_parent_id_fk'
      ) THEN
        ALTER TABLE "users_kyc_user_photos"
        ADD CONSTRAINT "users_kyc_user_photos_parent_id_fk"
        FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id")
        ON DELETE cascade ON UPDATE no action;
      END IF;
    END $$;

    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'users_kyc_emergency_contacts_parent_id_fk'
      ) THEN
        ALTER TABLE "users_kyc_emergency_contacts"
        ADD CONSTRAINT "users_kyc_emergency_contacts_parent_id_fk"
        FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id")
        ON DELETE cascade ON UPDATE no action;
      END IF;
    END $$;

    CREATE INDEX IF NOT EXISTS "users_kyc_user_photos_order_idx"
      ON "users_kyc_user_photos" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "users_kyc_user_photos_parent_id_idx"
      ON "users_kyc_user_photos" USING btree ("_parent_id");
    CREATE INDEX IF NOT EXISTS "users_kyc_user_photos_photo_idx"
      ON "users_kyc_user_photos" USING btree ("photo_id");
    CREATE INDEX IF NOT EXISTS "users_kyc_emergency_contacts_order_idx"
      ON "users_kyc_emergency_contacts" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "users_kyc_emergency_contacts_parent_id_idx"
      ON "users_kyc_emergency_contacts" USING btree ("_parent_id");
  `)

  const { rows } = await client.query(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name IN ('users_kyc_user_photos', 'users_kyc_emergency_contacts')
    ORDER BY table_name;
  `)

  console.log(`Verified tables: ${rows.map((row) => row.table_name).join(', ')}`)
} finally {
  await client.end()
}
