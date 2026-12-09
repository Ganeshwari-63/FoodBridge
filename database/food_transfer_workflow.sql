-- Run once in Supabase SQL Editor to upgrade an existing FoodBridge database.
-- Safe to rerun: columns are conditional and status constraints are replaced.
alter table public.profiles
  add column if not exists is_available boolean not null default true;

alter table public.pickups
  add column if not exists sent_at timestamptz,
  add column if not exists received_at timestamptz;

alter table public.donations drop constraint if exists donations_status_check;
alter table public.donations add constraint donations_status_check check (status in
  ('available','requested','accepted','volunteer_assigned','picked_up','sent','delivered','received','expired','cancelled'));

alter table public.pickups drop constraint if exists pickups_status_check;
alter table public.pickups add constraint pickups_status_check check
  (status in ('open','assigned','picked_up','sent','delivered','received'));
