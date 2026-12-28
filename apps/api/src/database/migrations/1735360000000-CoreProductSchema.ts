import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CoreProductSchema1735360000000 implements MigrationInterface {
  name = 'CoreProductSchema1735360000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "profiles"
        ADD COLUMN IF NOT EXISTS "writing_tone" varchar(60) NOT NULL DEFAULT 'professional',
        ADD COLUMN IF NOT EXISTS "digest_enabled" boolean NOT NULL DEFAULT true
    `);

    await queryRunner.query(`
      CREATE TYPE "resume_parse_status_enum" AS ENUM ('pending', 'parsed_ai', 'parsed_fallback', 'failed')
    `);
    await queryRunner.query(`
      CREATE TYPE "ats_type_enum" AS ENUM ('greenhouse', 'lever', 'workable', 'ashby', 'smartrecruiters', 'json_ld', 'unknown')
    `);
    await queryRunner.query(`
      CREATE TYPE "job_platform_category_enum" AS ENUM ('api', 'ats', 'json_ld', 'external_link')
    `);
    await queryRunner.query(`
      CREATE TYPE "job_source_log_status_enum" AS ENUM ('success', 'skipped', 'error')
    `);
    await queryRunner.query(`
      CREATE TYPE "application_status_enum" AS ENUM ('saved', 'applied', 'interview', 'offer', 'rejected')
    `);
    await queryRunner.query(`
      CREATE TYPE "notification_type_enum" AS ENUM ('new_job', 'company_alert', 'follow_up', 'digest', 'system')
    `);

    await queryRunner.query(`
      CREATE TABLE "resumes" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "title" varchar(180) NOT NULL,
        "is_primary" boolean NOT NULL DEFAULT false,
        "file_name" varchar(255) NOT NULL,
        "mime_type" varchar(160) NOT NULL,
        "file_size" integer NOT NULL,
        "storage_key" varchar(512) NOT NULL,
        "raw_text" text NOT NULL DEFAULT '',
        "parsed_data" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "parse_status" "resume_parse_status_enum" NOT NULL DEFAULT 'pending',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_resumes_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_resumes_user_id" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_resumes_user_id" ON "resumes" ("user_id")`);

    await queryRunner.query(`
      CREATE TABLE "companies" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar(200) NOT NULL,
        "slug" varchar(200) NOT NULL,
        "website_url" varchar(512),
        "careers_url" varchar(512),
        "ats_type" "ats_type_enum" NOT NULL DEFAULT 'unknown',
        "ats_identifier" varchar(200),
        "logo_url" varchar(512),
        "last_crawled_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_companies_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_companies_slug" UNIQUE ("slug")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "followed_companies" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "company_id" uuid NOT NULL,
        "alerts_enabled" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_followed_companies_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_followed_companies_user_company" UNIQUE ("user_id", "company_id"),
        CONSTRAINT "FK_followed_companies_user_id" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_followed_companies_company_id" FOREIGN KEY ("company_id")
          REFERENCES "companies"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_followed_companies_user_id" ON "followed_companies" ("user_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "jobs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "external_id" varchar(255) NOT NULL,
        "source" varchar(80) NOT NULL,
        "dedupe_key" varchar(128) NOT NULL,
        "company_id" uuid,
        "title" varchar(255) NOT NULL,
        "company" varchar(200) NOT NULL,
        "location" varchar(255) NOT NULL DEFAULT 'Unspecified',
        "is_remote" boolean NOT NULL DEFAULT false,
        "salary_text" varchar(180),
        "salary_min" numeric(14,2),
        "salary_max" numeric(14,2),
        "currency" varchar(16),
        "description" text NOT NULL DEFAULT '',
        "apply_url" varchar(1024) NOT NULL,
        "posted_at" TIMESTAMPTZ NOT NULL,
        "supports_assisted_apply" boolean NOT NULL DEFAULT false,
        "platform_category" "job_platform_category_enum" NOT NULL DEFAULT 'api',
        "raw_payload" jsonb,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_jobs_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_jobs_external_id_source" UNIQUE ("external_id", "source"),
        CONSTRAINT "UQ_jobs_dedupe_key" UNIQUE ("dedupe_key"),
        CONSTRAINT "FK_jobs_company_id" FOREIGN KEY ("company_id")
          REFERENCES "companies"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_jobs_posted_at" ON "jobs" ("posted_at")`);

    await queryRunner.query(`
      CREATE TABLE "job_sources_log" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "source" varchar(80) NOT NULL,
        "status" "job_source_log_status_enum" NOT NULL,
        "fetched_count" integer NOT NULL DEFAULT 0,
        "inserted_count" integer NOT NULL DEFAULT 0,
        "deduplicated_count" integer NOT NULL DEFAULT 0,
        "duration_ms" integer NOT NULL DEFAULT 0,
        "error_message" text,
        "ran_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_job_sources_log_id" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_job_sources_log_source" ON "job_sources_log" ("source")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_job_sources_log_ran_at" ON "job_sources_log" ("ran_at")`,
    );

    await queryRunner.query(`
      CREATE TABLE "resume_versions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "base_resume_id" uuid,
        "job_id" uuid,
        "label" varchar(200) NOT NULL,
        "job_title" varchar(255),
        "company" varchar(200),
        "job_description" text NOT NULL DEFAULT '',
        "tailored_data" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "changes" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "ats_report" jsonb,
        "cover_letter" text,
        "common_answers" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "tailor_mode" varchar(32) NOT NULL DEFAULT 'rule-based',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_resume_versions_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_resume_versions_user_id" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_resume_versions_base_resume_id" FOREIGN KEY ("base_resume_id")
          REFERENCES "resumes"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_resume_versions_job_id" FOREIGN KEY ("job_id")
          REFERENCES "jobs"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_resume_versions_user_id" ON "resume_versions" ("user_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "applications" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "job_id" uuid,
        "resume_version_id" uuid,
        "company" varchar(200) NOT NULL,
        "role_title" varchar(255) NOT NULL,
        "location" varchar(255),
        "apply_url" varchar(1024),
        "source" varchar(80),
        "status" "application_status_enum" NOT NULL DEFAULT 'saved',
        "notes" text NOT NULL DEFAULT '',
        "follow_up_at" TIMESTAMPTZ,
        "applied_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_applications_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_applications_user_id" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_applications_job_id" FOREIGN KEY ("job_id")
          REFERENCES "jobs"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_applications_resume_version_id" FOREIGN KEY ("resume_version_id")
          REFERENCES "resume_versions"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_applications_user_id" ON "applications" ("user_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_applications_status" ON "applications" ("status")`);

    await queryRunner.query(`
      CREATE TABLE "notifications" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "type" "notification_type_enum" NOT NULL DEFAULT 'system',
        "title" varchar(200) NOT NULL,
        "body" text NOT NULL,
        "link" varchar(512),
        "is_read" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_notifications_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_notifications_user_id" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_notifications_user_id" ON "notifications" ("user_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "notifications"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "applications"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "resume_versions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "job_sources_log"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "jobs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "followed_companies"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "companies"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "resumes"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "notification_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "application_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "job_source_log_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "job_platform_category_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "ats_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "resume_parse_status_enum"`);
    await queryRunner.query(`
      ALTER TABLE "profiles"
        DROP COLUMN IF EXISTS "digest_enabled",
        DROP COLUMN IF EXISTS "writing_tone"
    `);
  }
}
