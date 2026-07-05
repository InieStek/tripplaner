create extension if not exists pgcrypto;

do $$
begin
  if not exists (select 1 from pg_type where typname = 'trip_status') then
    create type public.trip_status as enum ('draft');
  end if;

  if not exists (select 1 from pg_type where typname = 'poi_fetch_status') then
    create type public.poi_fetch_status as enum ('pending', 'succeeded', 'failed');
  end if;

  if not exists (select 1 from pg_type where typname = 'trip_poi_status') then
    create type public.trip_poi_status as enum ('suggested', 'bucket_list', 'planned', 'removed');
  end if;
end $$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  city_query text not null,
  city_name text not null,
  city_country text,
  city_display_name text not null,
  city_provider text not null default 'openstreetmap',
  city_source_id text not null,
  city_source_type text not null,
  city_lat double precision not null,
  city_lon double precision not null,
  start_date date not null,
  end_date date not null,
  status public.trip_status not null default 'draft',
  poi_fetch_status public.poi_fetch_status not null default 'pending',
  poi_fetch_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trips_date_range_check check (start_date <= end_date)
);

create table if not exists public.trip_days (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  day_number integer not null,
  trip_date date not null,
  created_at timestamptz not null default now(),
  unique (trip_id, day_number),
  unique (trip_id, trip_date),
  constraint trip_days_number_check check (day_number > 0)
);

create table if not exists public.trip_pois (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  day_id uuid references public.trip_days(id) on delete set null,
  source_provider text not null default 'openstreetmap',
  source_id text not null,
  source_type text not null,
  status public.trip_poi_status not null default 'suggested',
  suggestion_rank integer not null,
  name text not null,
  category text not null,
  summary text,
  lat double precision not null,
  lon double precision not null,
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trip_id, source_provider, source_id)
);

create index if not exists trips_user_id_created_at_idx on public.trips (user_id, created_at desc);
create index if not exists trip_days_trip_id_idx on public.trip_days (trip_id, day_number);
create index if not exists trip_pois_trip_id_idx on public.trip_pois (trip_id, status, suggestion_rank);

drop trigger if exists trips_set_updated_at on public.trips;
create trigger trips_set_updated_at
before update on public.trips
for each row
execute function public.set_updated_at();

drop trigger if exists trip_pois_set_updated_at on public.trip_pois;
create trigger trip_pois_set_updated_at
before update on public.trip_pois
for each row
execute function public.set_updated_at();

alter table public.trips enable row level security;
alter table public.trip_days enable row level security;
alter table public.trip_pois enable row level security;

create policy "Trips are owned by the current user"
on public.trips
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Trip days follow trip ownership"
on public.trip_days
for all
using (
  exists (
    select 1
    from public.trips
    where public.trips.id = trip_days.trip_id
      and public.trips.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.trips
    where public.trips.id = trip_days.trip_id
      and public.trips.user_id = auth.uid()
  )
);

create policy "Trip POIs follow trip ownership"
on public.trip_pois
for all
using (
  exists (
    select 1
    from public.trips
    where public.trips.id = trip_pois.trip_id
      and public.trips.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.trips
    where public.trips.id = trip_pois.trip_id
      and public.trips.user_id = auth.uid()
  )
);
