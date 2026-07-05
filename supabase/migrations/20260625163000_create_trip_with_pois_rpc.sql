create or replace function public.create_trip_with_pois(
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
as $$
declare
  new_trip_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required to create a trip.';
  end if;

  if p_pois is null or jsonb_typeof(p_pois) <> 'array' or jsonb_array_length(p_pois) = 0 then
    raise exception 'At least one suggested attraction is required to create a trip.';
  end if;

  insert into public.trips (
    user_id,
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
    auth.uid(),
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
    generated.trip_date
  from (
    select
      row_number() over (order by trip_date) as day_number,
      trip_date
    from generate_series(p_start_date, p_end_date, interval '1 day') as trip_date
  ) as generated;

  insert into public.trip_pois (
    trip_id,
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
    coalesce(poi.value->>'sourceProvider', 'openstreetmap'),
    poi.value->>'sourceId',
    poi.value->>'sourceType',
    'suggested'::public.trip_poi_status,
    coalesce((poi.value->>'suggestionRank')::integer, poi.ordinality::integer),
    poi.value->>'name',
    poi.value->>'category',
    case
      when jsonb_typeof(poi.value->'summary') = 'null' then null
      else poi.value->>'summary'
    end,
    (poi.value->>'lat')::double precision,
    (poi.value->>'lon')::double precision,
    case
      when jsonb_typeof(poi.value->'rawPayload') = 'object' then poi.value->'rawPayload'
      else '{}'::jsonb
    end
  from jsonb_array_elements(p_pois) with ordinality as poi(value, ordinality);

  return new_trip_id;
end;
$$;
