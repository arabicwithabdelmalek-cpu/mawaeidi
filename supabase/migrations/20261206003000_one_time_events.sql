create table public.mawaeidi_events (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 140),
  starts_at timestamptz not null check (isfinite(starts_at)),
  meeting_url text not null default '' check (length(meeting_url) <= 1000 and (meeting_url = '' or meeting_url ~ '^https?://')),
  location text not null default '' check (length(location) <= 180),
  notes text not null default '' check (length(notes) <= 1200),
  reminder_leads smallint[] not null default array[1440,0]::smallint[]
    check (cardinality(reminder_leads) <= 3 and reminder_leads <@ array[1440,60,0]::smallint[]),
  revision integer not null default 1,
  updated_at timestamptz not null default now()
);

create index mawaeidi_events_owner_start on public.mawaeidi_events(user_id, starts_at, id);
create index mawaeidi_events_reminder_start on public.mawaeidi_events(starts_at)
  where cardinality(reminder_leads) > 0;

alter table public.mawaeidi_events enable row level security;
revoke all on table public.mawaeidi_events from public, anon, authenticated;
grant select, delete on table public.mawaeidi_events to authenticated;
grant insert (id,user_id,title,starts_at,meeting_url,location,notes,reminder_leads),
      update (title,starts_at,meeting_url,location,notes,reminder_leads)
  on table public.mawaeidi_events to authenticated;

create policy mawaeidi_events_owner_access on public.mawaeidi_events
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function public.mawaeidi_events_touch() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.revision := old.revision + 1;
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function public.mawaeidi_events_touch() from public, anon, authenticated;
create trigger mawaeidi_events_touch before update on public.mawaeidi_events
  for each row execute function public.mawaeidi_events_touch();
