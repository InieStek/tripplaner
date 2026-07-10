import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = resolve("supabase/migrations/20260710140000_import_guest_trip_atomically.sql");

describe("guest trip import migration contracts", () => {
  it("preflights and enforces same-trip day integrity", () => {
    const source = readFileSync(migrationPath, "utf8");

    expect(source).toContain("existing cross-trip day associations were found");
    expect(source).toContain("trips_user_id_client_save_key_key unique (user_id, client_save_key)");
    expect(source).toContain("trip_days_trip_id_id_key unique (trip_id, id)");
    expect(source).toContain("foreign key (trip_id, day_id)");
    expect(source).toContain("on delete set null (day_id)");
  });

  it("derives ownership and serializes idempotent imports", () => {
    const source = readFileSync(migrationPath, "utf8");

    expect(source).toContain("security invoker");
    expect(source).toContain("if auth.uid() is null");
    expect(source).toContain("pg_advisory_xact_lock");
    expect(source).toContain("hashtextextended(auth.uid()::text || ':' || p_save_key::text, 0)");
    expect(source).toContain("where user_id = auth.uid()");
    expect(source).toContain("return existing_trip_id;");
    expect(source).toContain("auth.uid(),");
    expect(source).not.toContain("p_user_id");
  });

  it("validates statuses and maps normalized day numbers to inserted days", () => {
    const source = readFileSync(migrationPath, "utf8");

    expect(source).toContain("'suggested', 'bucket_list', 'planned', 'removed'");
    expect(source).toContain("Only planned attractions may reference a trip day.");
    expect(source).toContain("days.day_number = nullif(item.value->>'day_number', '')::integer");
    expect(source).toContain("(item.value->>'status')::public.trip_poi_status");
    expect(source).toContain("return new_trip_id;");
  });
});
