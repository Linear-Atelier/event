import 'dotenv/config'
import { getPayload } from 'payload'
import { sql } from '@payloadcms/db-postgres/drizzle'
import config from '../payload.config'
import { ASSOCIATION_ARTICLES_SEED } from '../lib/articles-seed-data'

async function ensureArticlesTables(payload: Awaited<ReturnType<typeof getPayload>>) {
  const db = payload.db.drizzle

  await db.execute(
    sql.raw(`
      DO $$ BEGIN
        CREATE TYPE "enum_association_articles_articles_section" AS ENUM (
          'definitions',
          'membership',
          'general_meetings',
          'governing_body',
          'governing_body_meetings',
          'governing_body_powers',
          'state_council',
          'branches',
          'branch_committee_powers',
          'miscellaneous'
        );
      EXCEPTION WHEN duplicate_object THEN null; END $$;

      DO $$ BEGIN
        CREATE TYPE "enum_aa_rel_app" AS ENUM ('I', 'II', 'III', 'IV', 'V', 'VI');
      EXCEPTION WHEN duplicate_object THEN null; END $$;

      DO $$ BEGIN
        CREATE TYPE "enum_association_articles_glossary_category" AS ENUM (
          'statutory_definition',
          'membership_tier',
          'governance_elections',
          'finance_funds'
        );
      EXCEPTION WHEN duplicate_object THEN null; END $$;

      DO $$ BEGIN
        CREATE TYPE "enum_association_articles_faqs_category" AS ENUM (
          'membership',
          'subscriptions',
          'branch_agm_elections',
          'branch_committee',
          'proxies_voting',
          'head_office_finance'
        );
      EXCEPTION WHEN duplicate_object THEN null; END $$;

      CREATE TABLE IF NOT EXISTS "association_articles" (
        "id" serial PRIMARY KEY NOT NULL,
        "organization_name" varchar NOT NULL,
        "document_title" varchar NOT NULL,
        "registration_act" varchar,
        "registration_number" varchar,
        "edition_label" varchar,
        "registered_office" varchar,
        "admin_office" varchar,
        "official_pdf_id" integer REFERENCES "media"("id") ON DELETE SET NULL,
        "updated_at" timestamp(3) with time zone,
        "created_at" timestamp(3) with time zone
      );

      CREATE TABLE IF NOT EXISTS "association_articles_quick_facts" (
        "_order" integer NOT NULL,
        "_parent_id" integer NOT NULL REFERENCES "association_articles"("id") ON DELETE CASCADE,
        "id" varchar PRIMARY KEY NOT NULL,
        "label" varchar NOT NULL,
        "value" varchar NOT NULL,
        "article_ref" varchar
      );
      CREATE INDEX IF NOT EXISTS "association_articles_quick_facts_order_idx" ON "association_articles_quick_facts" ("_order");
      CREATE INDEX IF NOT EXISTS "association_articles_quick_facts_parent_id_idx" ON "association_articles_quick_facts" ("_parent_id");

      CREATE TABLE IF NOT EXISTS "aa_memo_clauses" (
        "_order" integer NOT NULL,
        "_parent_id" integer NOT NULL REFERENCES "association_articles"("id") ON DELETE CASCADE,
        "id" varchar PRIMARY KEY NOT NULL,
        "clause_number" varchar NOT NULL,
        "title" varchar NOT NULL,
        "content" jsonb NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "aa_memo_clauses_order_idx" ON "aa_memo_clauses" ("_order");
      CREATE INDEX IF NOT EXISTS "aa_memo_clauses_parent_id_idx" ON "aa_memo_clauses" ("_parent_id");

      CREATE TABLE IF NOT EXISTS "association_articles_articles" (
        "_order" integer NOT NULL,
        "_parent_id" integer NOT NULL REFERENCES "association_articles"("id") ON DELETE CASCADE,
        "id" varchar PRIMARY KEY NOT NULL,
        "article_number" varchar NOT NULL,
        "title" varchar NOT NULL,
        "section" "enum_association_articles_articles_section" NOT NULL,
        "summary" varchar,
        "is_repealed" boolean DEFAULT false,
        "content" jsonb NOT NULL,
        "structured_table_caption" varchar
      );
      CREATE INDEX IF NOT EXISTS "association_articles_articles_order_idx" ON "association_articles_articles" ("_order");
      CREATE INDEX IF NOT EXISTS "association_articles_articles_parent_id_idx" ON "association_articles_articles" ("_parent_id");

      CREATE TABLE IF NOT EXISTS "aa_tbl_headers" (
        "_order" integer NOT NULL,
        "_parent_id" varchar NOT NULL REFERENCES "association_articles_articles"("id") ON DELETE CASCADE,
        "id" varchar PRIMARY KEY NOT NULL,
        "label" varchar NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "aa_tbl_headers_order_idx" ON "aa_tbl_headers" ("_order");
      CREATE INDEX IF NOT EXISTS "aa_tbl_headers_parent_id_idx" ON "aa_tbl_headers" ("_parent_id");

      CREATE TABLE IF NOT EXISTS "aa_tbl_rows" (
        "_order" integer NOT NULL,
        "_parent_id" varchar NOT NULL REFERENCES "association_articles_articles"("id") ON DELETE CASCADE,
        "id" varchar PRIMARY KEY NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "aa_tbl_rows_order_idx" ON "aa_tbl_rows" ("_order");
      CREATE INDEX IF NOT EXISTS "aa_tbl_rows_parent_id_idx" ON "aa_tbl_rows" ("_parent_id");

      CREATE TABLE IF NOT EXISTS "aa_tbl_cells" (
        "_order" integer NOT NULL,
        "_parent_id" varchar NOT NULL REFERENCES "aa_tbl_rows"("id") ON DELETE CASCADE,
        "id" varchar PRIMARY KEY NOT NULL,
        "value" varchar NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "aa_tbl_cells_order_idx" ON "aa_tbl_cells" ("_order");
      CREATE INDEX IF NOT EXISTS "aa_tbl_cells_parent_id_idx" ON "aa_tbl_cells" ("_parent_id");

      CREATE TABLE IF NOT EXISTS "aa_rel_app" (
        "order" integer NOT NULL,
        "parent_id" varchar NOT NULL REFERENCES "association_articles_articles"("id") ON DELETE CASCADE,
        "value" "enum_aa_rel_app",
        "id" serial PRIMARY KEY NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "aa_rel_app_order_idx" ON "aa_rel_app" ("order");
      CREATE INDEX IF NOT EXISTS "aa_rel_app_parent_idx" ON "aa_rel_app" ("parent_id");

      CREATE TABLE IF NOT EXISTS "association_articles_appendices" (
        "_order" integer NOT NULL,
        "_parent_id" integer NOT NULL REFERENCES "association_articles"("id") ON DELETE CASCADE,
        "id" varchar PRIMARY KEY NOT NULL,
        "appendix_number" varchar NOT NULL,
        "title" varchar NOT NULL,
        "article_ref" varchar,
        "content" jsonb NOT NULL,
        "attachment_id" integer REFERENCES "media"("id") ON DELETE SET NULL
      );
      CREATE INDEX IF NOT EXISTS "association_articles_appendices_order_idx" ON "association_articles_appendices" ("_order");
      CREATE INDEX IF NOT EXISTS "association_articles_appendices_parent_id_idx" ON "association_articles_appendices" ("_parent_id");

      CREATE TABLE IF NOT EXISTS "association_articles_glossary" (
        "_order" integer NOT NULL,
        "_parent_id" integer NOT NULL REFERENCES "association_articles"("id") ON DELETE CASCADE,
        "id" varchar PRIMARY KEY NOT NULL,
        "term" varchar NOT NULL,
        "category" "enum_association_articles_glossary_category" DEFAULT 'statutory_definition' NOT NULL,
        "article_ref" varchar,
        "definition" varchar NOT NULL
      );
      CREATE INDEX IF NOT EXISTS "association_articles_glossary_order_idx" ON "association_articles_glossary" ("_order");
      CREATE INDEX IF NOT EXISTS "association_articles_glossary_parent_id_idx" ON "association_articles_glossary" ("_parent_id");

      CREATE TABLE IF NOT EXISTS "association_articles_faqs" (
        "_order" integer NOT NULL,
        "_parent_id" integer NOT NULL REFERENCES "association_articles"("id") ON DELETE CASCADE,
        "id" varchar PRIMARY KEY NOT NULL,
        "question" varchar NOT NULL,
        "category" "enum_association_articles_faqs_category" DEFAULT 'membership' NOT NULL,
        "answer" jsonb NOT NULL,
        "article_refs" varchar
      );
      CREATE INDEX IF NOT EXISTS "association_articles_faqs_order_idx" ON "association_articles_faqs" ("_order");
      CREATE INDEX IF NOT EXISTS "association_articles_faqs_parent_id_idx" ON "association_articles_faqs" ("_parent_id");

      CREATE TABLE IF NOT EXISTS "association_articles_rels" (
        "id" serial PRIMARY KEY NOT NULL,
        "order" integer,
        "parent_id" integer NOT NULL REFERENCES "association_articles"("id") ON DELETE CASCADE,
        "path" varchar NOT NULL,
        "users_id" integer REFERENCES "users"("id") ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS "association_articles_rels_order_idx" ON "association_articles_rels" ("order");
      CREATE INDEX IF NOT EXISTS "association_articles_rels_parent_idx" ON "association_articles_rels" ("parent_id");
      CREATE INDEX IF NOT EXISTS "association_articles_rels_path_idx" ON "association_articles_rels" ("path");
    `),
  )
}

async function main() {
  const force = process.argv.includes('--force')
  const payload = await getPayload({ config })

  await ensureArticlesTables(payload)
  console.log('Verified association_articles Postgres tables.')

  const existing = await payload
    .findGlobal({
      slug: 'association-articles',
      overrideAccess: true,
      depth: 0,
    })
    .catch(() => null)

  if (!force && existing && Array.isArray(existing.articles) && existing.articles.length > 0) {
    console.log(
      `AssociationArticles already seeded (${existing.articles.length} articles). Pass --force to overwrite.`,
    )
    process.exit(0)
  }

  const updated = await payload.updateGlobal({
    slug: 'association-articles',
    overrideAccess: true,
    data: ASSOCIATION_ARTICLES_SEED as never,
  })

  console.log(
    `Seeded AssociationArticles: ${updated.memorandumClauses?.length ?? 0} clauses, ${updated.articles?.length ?? 0} articles, ${updated.appendices?.length ?? 0} appendices, ${updated.glossary?.length ?? 0} glossary terms, ${updated.faqs?.length ?? 0} FAQs.`,
  )
  process.exit(0)
}

main().catch((err) => {
  console.error('Failed to seed AssociationArticles:', err)
  process.exit(1)
})
