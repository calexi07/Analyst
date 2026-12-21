-- Disk IO fix for the AMS export (Setup score). Run once in Supabase → SQL editor.
-- 1) keep only 2 days of aa_events (the Setup score only reads the latest state per pair)
delete from public.aa_events where bar_time < now() - interval '2 days';

-- 2) do not store a second copy of every alert (raw text); info already holds the data
create or replace function public.aa_events_noraw() returns trigger language plpgsql as $$
begin new.raw := null; return new; end $$;
drop trigger if exists aa_events_noraw on public.aa_events;
create trigger aa_events_noraw before insert on public.aa_events for each row execute function public.aa_events_noraw();
update public.aa_events set raw = null where raw is not null;

-- 3) indexes for the two queries the Setup score page makes
create index if not exists aa_events_bar_time on public.aa_events (bar_time desc);
create index if not exists aa_events_ams_latest on public.aa_events (pair, ((info->'st'->>'ed')), bar_time desc) where ev = 'bar';

-- 4) hourly clean-up (pg_cron). If this errors, enable the extension: Database → Extensions → pg_cron, then run it again.
create extension if not exists pg_cron;
select cron.unschedule('aa_events_trim') where exists (select 1 from cron.job where jobname = 'aa_events_trim');
select cron.schedule('aa_events_trim', '17 * * * *', $$delete from public.aa_events where bar_time < now() - interval '2 days'$$);

-- 5) give the space back
vacuum (analyze) public.aa_events;
