-- FoodBridge schema. Run this whole file in Supabase > SQL Editor > New query.
create extension if not exists "pgcrypto";

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  phone text,
  role text not null check (role in ('donor','ngo','volunteer','admin')),
  donor_type text,                -- restaurant / hotel / supermarket / college event / other
  org_name text,
  registration_no text,           -- NGO registration number
  address text,
  lat double precision,
  lng double precision,
  is_verified boolean not null default false,
  is_active boolean not null default true,
  is_available boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists donations (
  id uuid primary key default gen_random_uuid(),
  donor_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  description text,
  category text not null,
  quantity numeric not null check (quantity > 0),
  unit text not null default 'kg',
  servings int not null default 1,
  image_url text,
  address text not null,
  lat double precision not null,
  lng double precision not null,
  pickup_deadline timestamptz not null,
  status text not null default 'available' check (status in
    ('available','requested','accepted','volunteer_assigned','picked_up','sent','delivered','received','expired','cancelled')),
  deadline_alert_sent boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_donations_status on donations(status);

create table if not exists donation_requests (
  id uuid primary key default gen_random_uuid(),
  donation_id uuid not null references donations(id) on delete cascade,
  ngo_id uuid not null references profiles(id) on delete cascade,
  message text,
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  created_at timestamptz not null default now(),
  unique (donation_id, ngo_id)
);

create table if not exists pickups (
  id uuid primary key default gen_random_uuid(),
  donation_id uuid not null unique references donations(id) on delete cascade,
  ngo_id uuid not null references profiles(id) on delete cascade,
  volunteer_id uuid references profiles(id) on delete set null,
  status text not null default 'open' check (status in ('open','assigned','picked_up','sent','delivered','received')),
  assigned_at timestamptz,
  picked_up_at timestamptz,
  sent_at timestamptz,
  delivered_at timestamptz,
  received_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_notif_user on notifications(user_id, is_read);

create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references profiles(id) on delete cascade,
  donation_id uuid references donations(id) on delete set null,
  subject text not null,
  description text not null,
  status text not null default 'open' check (status in ('open','resolved')),
  created_at timestamptz not null default now()
);

-- Admin-only Scrum workspace: product backlog, sprint planning, task board and ceremony notes.
create table if not exists scrum_sprints (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  goal text not null check (char_length(goal) between 3 and 500),
  start_date date not null,
  end_date date not null,
  status text not null default 'planned' check (status in ('planned','active','completed')),
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create table if not exists scrum_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 160),
  description text,
  module text not null,
  priority text not null default 'medium' check (priority in ('low','medium','high')),
  story_points int check (story_points between 1 and 21),
  assignee text,
  status text not null default 'backlog' check (status in ('backlog','todo','in_progress','review','done')),
  sprint_id uuid references scrum_sprints(id) on delete set null,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_scrum_tasks_sprint_status on scrum_tasks(sprint_id, status);

create table if not exists scrum_events (
  id uuid primary key default gen_random_uuid(),
  sprint_id uuid not null references scrum_sprints(id) on delete cascade,
  ceremony text not null check (ceremony in ('planning','review','retrospective')),
  outcome text not null check (char_length(outcome) between 3 and 3000),
  action_items text,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Row Level Security: enabled with NO public policies. The browser can never read
-- these tables directly; only the FastAPI backend (service key) can.
alter table profiles enable row level security;
alter table donations enable row level security;
alter table donation_requests enable row level security;
alter table pickups enable row level security;
alter table notifications enable row level security;
alter table reports enable row level security;
alter table scrum_sprints enable row level security;
alter table scrum_tasks enable row level security;
alter table scrum_events enable row level security;

-- Upgrade existing installations for volunteer availability and handoff confirmation.
alter table profiles add column if not exists is_available boolean not null default true;
alter table pickups add column if not exists sent_at timestamptz;
alter table pickups add column if not exists received_at timestamptz;
alter table donations drop constraint if exists donations_status_check;
alter table donations add constraint donations_status_check check (status in
  ('available','requested','accepted','volunteer_assigned','picked_up','sent','delivered','received','expired','cancelled'));
alter table pickups drop constraint if exists pickups_status_check;
alter table pickups add constraint pickups_status_check check (status in ('open','assigned','picked_up','sent','delivered','received'));

-- Storage bucket for food images (public read, uploads go through the backend)
insert into storage.buckets (id, name, public) values ('food-images','food-images', true)
on conflict (id) do nothing;
