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
    ('available','requested','accepted','volunteer_assigned','picked_up','delivered','expired','cancelled')),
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
  status text not null default 'open' check (status in ('open','assigned','picked_up','delivered')),
  assigned_at timestamptz,
  picked_up_at timestamptz,
  delivered_at timestamptz,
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

-- Row Level Security: enabled with NO public policies. The browser can never read
-- these tables directly; only the FastAPI backend (service key) can.
alter table profiles enable row level security;
alter table donations enable row level security;
alter table donation_requests enable row level security;
alter table pickups enable row level security;
alter table notifications enable row level security;
alter table reports enable row level security;

-- Storage bucket for food images (public read, uploads go through the backend)
insert into storage.buckets (id, name, public) values ('food-images','food-images', true)
on conflict (id) do nothing;
