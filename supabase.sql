-- PES 2021 Update Tool - Supabase schema
-- Chạy toàn bộ file này trong Supabase SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.licenses (
  id uuid primary key default gen_random_uuid(),
  license_key text not null unique,
  customer_name text,
  note text,
  hardware_id text,
  machine_name text,
  is_active boolean not null default true,
  expires_at timestamptz,
  activated_at timestamptz,
  last_seen_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists licenses_hardware_id_idx
  on public.licenses(hardware_id);

create index if not exists licenses_expires_at_idx
  on public.licenses(expires_at);

create table if not exists public.pes_updates (
  id uuid primary key default gen_random_uuid(),
  version text not null,
  storage_path text not null default 'EDIT00000000',
  sha256 text not null,
  size_bytes bigint,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists pes_updates_active_created_idx
  on public.pes_updates(is_active, created_at desc);

-- Không cho anon/public đọc trực tiếp.
alter table public.licenses enable row level security;
alter table public.pes_updates enable row level security;

-- Không tạo policy public. Backend sử dụng SUPABASE_SECRET_KEY.


-- Thiết bị mở Tool nhưng chưa/đã được cấp License.
create table if not exists public.device_requests (
  id uuid primary key default gen_random_uuid(),
  hardware_id text not null unique,
  customer_name text,
  machine_name text,
  status text not null default 'pending'
    check (status in ('pending', 'licensed', 'blocked')),
  license_key text,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create index if not exists device_requests_status_last_seen_idx
  on public.device_requests(status, last_seen_at desc);

alter table public.device_requests enable row level security;


-- V8.4: tên người dùng do Client nhập lần đầu.
alter table public.device_requests
add column if not exists customer_name text;
