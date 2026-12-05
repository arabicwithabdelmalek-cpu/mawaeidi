create table public.mawaeidi_attendance_groups (
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id text not null check (lesson_id ~ '^[A-Za-z0-9_-]{1,120}$'),
  name text not null check (char_length(name) <= 300),
  active_since date,
  primary key (user_id, lesson_id)
);

create table public.mawaeidi_attendance_sessions (
  user_id uuid not null,
  lesson_id text not null,
  source_date date not null,
  source_time time not null,
  session_date date not null,
  session_time time not null,
  topic text not null default '' check (char_length(topic) <= 2000),
  students jsonb not null check (
    jsonb_typeof(students) = 'array' and octet_length(students::text) <= 262144
  ),
  revision integer not null default 1 check (revision > 0),
  primary key (user_id, lesson_id, source_date, source_time),
  foreign key (user_id, lesson_id)
    references public.mawaeidi_attendance_groups(user_id, lesson_id) on delete cascade
);

create index mawaeidi_attendance_session_date_idx
  on public.mawaeidi_attendance_sessions(user_id, lesson_id, session_date);

alter table public.mawaeidi_attendance_groups enable row level security;
alter table public.mawaeidi_attendance_sessions enable row level security;

revoke all on public.mawaeidi_attendance_groups, public.mawaeidi_attendance_sessions
  from public, anon, authenticated;
grant select, insert, update on public.mawaeidi_attendance_groups, public.mawaeidi_attendance_sessions
  to authenticated;

create policy attendance_groups_owner on public.mawaeidi_attendance_groups
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy attendance_sessions_owner on public.mawaeidi_attendance_sessions
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Update attendance enrollment only if the same guarded schedule write succeeded.
create function public.mawaeidi_save_schedule_with_attendance(
  p_expected_lessons jsonb,
  p_lessons jsonb,
  p_lesson_id text,
  p_name text,
  p_enabled boolean,
  p_existing_lesson boolean
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  cairo_today date := (now() at time zone 'Africa/Cairo')::date;
  result jsonb;
begin
  result := public.mawaeidi_save_schedule_if_unchanged(p_expected_lessons, p_lessons);
  if result->>'status' = 'saved' then
    if p_enabled then
      insert into public.mawaeidi_attendance_groups(user_id, lesson_id, name, active_since)
      values (owner_id, p_lesson_id, left(p_name, 300),
        case when p_existing_lesson then date_trunc('month', cairo_today)::date else cairo_today end)
      on conflict (user_id, lesson_id) do update
        set name = excluded.name,
            active_since = coalesce(mawaeidi_attendance_groups.active_since, cairo_today);
    else
      update public.mawaeidi_attendance_groups set active_since = null, name = left(p_name, 300)
        where user_id = owner_id and lesson_id = p_lesson_id;
    end if;
  end if;
  return result;
end;
$$;

revoke all on function public.mawaeidi_save_schedule_with_attendance(jsonb, jsonb, text, text, boolean, boolean)
  from public, anon, authenticated;
grant execute on function public.mawaeidi_save_schedule_with_attendance(jsonb, jsonb, text, text, boolean, boolean)
  to authenticated;

notify pgrst, 'reload schema';
