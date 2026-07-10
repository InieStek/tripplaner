do $$
begin
  if exists (
    select 1
    from public.trip_pois as pois
    join public.trip_days as days on days.id = pois.day_id
    where pois.trip_id <> days.trip_id
  ) then
    raise exception 'Cannot add same-trip POI day integrity: existing cross-trip day associations were found.';
  end if;
end;
$$;

alter table public.trips
  add column if not exists client_save_key uuid;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.trips'::regclass
      and conname = 'trips_user_id_client_save_key_key'
  ) then
    alter table public.trips
      add constraint trips_user_id_client_save_key_key unique (user_id, client_save_key);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.trip_days'::regclass
      and conname = 'trip_days_trip_id_id_key'
  ) then
    alter table public.trip_days
      add constraint trip_days_trip_id_id_key unique (trip_id, id);
  end if;
end;
$$;

alter table public.trip_pois
  drop constraint if exists trip_pois_day_id_fkey;

alter table public.trip_pois
  add constraint trip_pois_trip_id_day_id_fkey
  foreign key (trip_id, day_id)
  references public.trip_days (trip_id, id)
  on delete set null (day_id);

create or replace function public.import_guest_trip_atomically(
  p_trip_id uuid,
  p_save_key uuid,
  p_city_query text,
  p_city_name text,
  p_city_country text,
  p_city_display_name text,
  p_city_provider text,
  p_city_source_id text,
  p_city_source_type text,
  p_city_lat double precision,
  p_city_lon double precision,
  p_start_date date,
  p_end_date date,
  p_pois jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  existing_trip_id uuid;
  new_trip_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required to import a guest trip.';
  end if;

  if p_save_key is null or p_trip_id is null then
    raise exception 'A trip ID and save key are required.';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(auth.uid()::text || ':' || p_save_key::text, 0)
  );

  select id
  into existing_trip_id
  from public.trips
  where user_id = auth.uid()
    and client_save_key = p_save_key;

  if existing_trip_id is not null then
    return existing_trip_id;
  end if;

  if p_pois is null or jsonb_typeof(p_pois) <> 'array' or jsonb_array_length(p_pois) = 0 then
    raise exception 'At least one attraction is required to import a guest trip.';
  end if;

  if jsonb_array_length(p_pois) > 200 then
    raise exception 'The guest trip contains too many attractions.';
  end if;

  if p_start_date is null or p_end_date is null or p_start_date > p_end_date
     or (p_end_date - p_start_date) >= 30 then
    raise exception 'The guest trip date range is invalid.';
  end if;

  if p_city_query is null or p_city_name is null or p_city_display_name is null
     or p_city_provider is distinct from 'openstreetmap' or p_city_source_id is null
     or p_city_source_type is null or p_city_lat is null or p_city_lon is null
     or abs(p_city_lat) > 90 or abs(p_city_lon) > 180 then
    raise exception 'The trusted guest trip metadata is invalid.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_pois) as item(value)
    where jsonb_typeof(item.value) <> 'object'
      or coalesce(jsonb_typeof(item.value->'source_provider'), '') <> 'string'
      or item.value->>'source_provider' <> 'openstreetmap'
      or coalesce(jsonb_typeof(item.value->'source_id'), '') <> 'string'
      or coalesce(jsonb_typeof(item.value->'source_type'), '') <> 'string'
      or coalesce(jsonb_typeof(item.value->'status'), '') <> 'string'
      or coalesce(item.value->>'status', '') not in ('suggested', 'bucket_list', 'planned', 'removed')
      or coalesce(jsonb_typeof(item.value->'suggestion_rank'), '') <> 'number'
      or coalesce((item.value->>'suggestion_rank') !~ '^[0-9]+$', true)
      or coalesce(jsonb_typeof(item.value->'name'), '') <> 'string'
      or coalesce(jsonb_typeof(item.value->'category'), '') <> 'string'
      or coalesce(jsonb_typeof(item.value->'lat'), '') <> 'number'
      or coalesce(jsonb_typeof(item.value->'lon'), '') <> 'number'
      or case
        when jsonb_typeof(item.value->'lat') = 'number' then abs((item.value->>'lat')::double precision) > 90
        else false
      end
      or case
        when jsonb_typeof(item.value->'lon') = 'number' then abs((item.value->>'lon')::double precision) > 180
        else false
      end
      or coalesce(jsonb_typeof(item.value->'raw_payload'), '') <> 'object'
  ) then
    raise exception 'The guest attraction payload is invalid.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_pois) as item(value)
    where item.value->>'status' = 'planned'
      and (
        coalesce(jsonb_typeof(item.value->'day_number'), '') <> 'number'
        or coalesce((item.value->>'day_number') !~ '^[1-9][0-9]*$', true)
        or case
          when jsonb_typeof(item.value->'day_number') = 'number'
            and (item.value->>'day_number') ~ '^[1-9][0-9]*$'
          then (item.value->>'day_number')::integer > (p_end_date - p_start_date + 1)
          else false
        end
      )
  ) then
    raise exception 'A planned attraction references an invalid trip day.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_pois) as item(value)
    where item.value->>'status' <> 'planned'
      and item.value ? 'day_number'
      and item.value->'day_number' <> 'null'::jsonb
  ) then
    raise exception 'Only planned attractions may reference a trip day.';
  end if;

  insert into public.trips (
    id,
    user_id,
    client_save_key,
    city_query,
    city_name,
    city_country,
    city_display_name,
    city_provider,
    city_source_id,
    city_source_type,
    city_lat,
    city_lon,
    start_date,
    end_date,
    status,
    poi_fetch_status,
    poi_fetch_error
  )
  values (
    p_trip_id,
    auth.uid(),
    p_save_key,
    p_city_query,
    p_city_name,
    p_city_country,
    p_city_display_name,
    p_city_provider,
    p_city_source_id,
    p_city_source_type,
    p_city_lat,
    p_city_lon,
    p_start_date,
    p_end_date,
    'draft',
    'succeeded',
    null
  )
  returning id into new_trip_id;

  insert into public.trip_days (trip_id, day_number, trip_date)
  select
    new_trip_id,
    generated.day_number,
    generated.trip_date::date
  from (
    select
      row_number() over (order by trip_date)::integer as day_number,
      trip_date
    from generate_series(p_start_date, p_end_date, interval '1 day') as trip_date
  ) as generated;

  insert into public.trip_pois (
    trip_id,
    day_id,
    source_provider,
    source_id,
    source_type,
    status,
    suggestion_rank,
    name,
    category,
    summary,
    lat,
    lon,
    raw_payload
  )
  select
    new_trip_id,
    days.id,
    item.value->>'source_provider',
    item.value->>'source_id',
    item.value->>'source_type',
    (item.value->>'status')::public.trip_poi_status,
    (item.value->>'suggestion_rank')::integer,
    item.value->>'name',
    item.value->>'category',
    nullif(item.value->>'summary', ''),
    (item.value->>'lat')::double precision,
    (item.value->>'lon')::double precision,
    item.value->'raw_payload'
  from jsonb_array_elements(p_pois) as item(value)
  left join public.trip_days as days
    on days.trip_id = new_trip_id
   and days.day_number = nullif(item.value->>'day_number', '')::integer
  ;

  return new_trip_id;
end;
$$;
