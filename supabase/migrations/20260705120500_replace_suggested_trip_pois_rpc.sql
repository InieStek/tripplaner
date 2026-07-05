create or replace function public.replace_suggested_trip_pois(
  p_trip_id uuid,
  p_pois jsonb
)
returns void
language plpgsql
security invoker
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication is required to refresh suggested attractions.';
  end if;

  if p_pois is null or jsonb_typeof(p_pois) <> 'array' or jsonb_array_length(p_pois) = 0 then
    raise exception 'At least one suggested attraction is required to refresh a trip.';
  end if;

  if not exists (
    select 1
    from public.trips
    where trips.id = p_trip_id
      and trips.user_id = auth.uid()
  ) then
    raise exception 'Trip not found.';
  end if;

  delete from public.trip_pois
  where trip_id = p_trip_id
    and status = 'suggested';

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
    p_trip_id,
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
end;
$$;
