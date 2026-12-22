import 'dotenv/config'
import { getPayload } from 'payload'
import { sql } from '@payloadcms/db-postgres/drizzle'
import config from '../payload.config'

async function main() {
  const payload = await getPayload({ config })
  const db = payload.db.drizzle

  await db.execute(sql.raw(`
    DO $$ BEGIN
      CREATE TYPE enum_lucky_draw_winners_draw_mode AS ENUM ('ticket', 'guest');
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;
  `))

  await db.execute(sql.raw(`
    CREATE TABLE IF NOT EXISTS lucky_draw_winners (
      id serial PRIMARY KEY NOT NULL,
      event_id integer NOT NULL REFERENCES events(id) ON DELETE SET NULL,
      draw_mode enum_lucky_draw_winners_draw_mode DEFAULT 'ticket' NOT NULL,
      prize_title varchar NOT NULL,
      entry_code varchar NOT NULL,
      winner_name varchar NOT NULL,
      ticket_type_name varchar,
      tables_summary varchar,
      booking_id integer NOT NULL REFERENCES bookings(id) ON DELETE SET NULL,
      booking_ticket_id integer NOT NULL REFERENCES booking_tickets(id) ON DELETE SET NULL,
      checkin_slot_id integer REFERENCES ticket_checkin_slots(id) ON DELETE SET NULL,
      drawn_by_id integer REFERENCES users(id) ON DELETE SET NULL,
      drawn_at timestamp(3) with time zone NOT NULL,
      updated_at timestamp(3) with time zone DEFAULT now() NOT NULL,
      created_at timestamp(3) with time zone DEFAULT now() NOT NULL
    );
  `))

  await db.execute(sql.raw(`
    CREATE INDEX IF NOT EXISTS lucky_draw_winners_event_idx ON lucky_draw_winners (event_id);
    CREATE INDEX IF NOT EXISTS lucky_draw_winners_booking_idx ON lucky_draw_winners (booking_id);
    CREATE INDEX IF NOT EXISTS lucky_draw_winners_booking_ticket_idx ON lucky_draw_winners (booking_ticket_id);
    CREATE INDEX IF NOT EXISTS lucky_draw_winners_checkin_slot_idx ON lucky_draw_winners (checkin_slot_id);
    CREATE INDEX IF NOT EXISTS lucky_draw_winners_drawn_by_idx ON lucky_draw_winners (drawn_by_id);
    CREATE INDEX IF NOT EXISTS lucky_draw_winners_updated_at_idx ON lucky_draw_winners (updated_at);
    CREATE INDEX IF NOT EXISTS lucky_draw_winners_created_at_idx ON lucky_draw_winners (created_at);
  `))

  await db.execute(sql.raw(`
    CREATE TABLE IF NOT EXISTS lucky_draw_winners_rels (
      id serial PRIMARY KEY NOT NULL,
      "order" integer,
      parent_id integer NOT NULL REFERENCES lucky_draw_winners(id) ON DELETE CASCADE,
      path varchar NOT NULL,
      users_id integer REFERENCES users(id) ON DELETE CASCADE
    );
  `))

  await db.execute(sql.raw(`
    CREATE INDEX IF NOT EXISTS lucky_draw_winners_rels_order_idx ON lucky_draw_winners_rels ("order");
    CREATE INDEX IF NOT EXISTS lucky_draw_winners_rels_parent_idx ON lucky_draw_winners_rels (parent_id);
    CREATE INDEX IF NOT EXISTS lucky_draw_winners_rels_path_idx ON lucky_draw_winners_rels (path);
    CREATE INDEX IF NOT EXISTS lucky_draw_winners_rels_users_id_idx ON lucky_draw_winners_rels (users_id);
  `))

  await db.execute(sql.raw(`
    ALTER TABLE payload_locked_documents_rels
      ADD COLUMN IF NOT EXISTS lucky_draw_winners_id integer REFERENCES lucky_draw_winners(id) ON DELETE CASCADE;
  `))

  await db.execute(sql.raw(`
    CREATE INDEX IF NOT EXISTS payload_locked_documents_rels_lucky_draw_winners_id_idx
      ON payload_locked_documents_rels (lucky_draw_winners_id);
  `))

  console.log('lucky_draw_winners DDL applied successfully')
  process.exit(0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
