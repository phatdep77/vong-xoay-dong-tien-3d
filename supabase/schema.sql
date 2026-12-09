-- =========================================================================
-- VÒNG XOÁY ĐỒNG TIỀN 3D — SUPABASE POSTGRES SCHEMA (CHẶNG 3)
-- Chạy script này trong SQL Editor của Supabase khi bạn muốn nâng cấp thêm
-- Tài khoản đăng nhập, Lưu lịch sử ván đấu & Bảng Xếp Hạng toàn server.
-- =========================================================================

-- 1. Hồ sơ người chơi (liên kết Supabase Auth)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 32),
  favorite_prof text default 'office' check (favorite_prof in ('teacher', 'office', 'driver', 'it', 'ceo')),
  games_played int default 0 not null,
  games_won int default 0 not null,
  best_escape_month int,
  highest_freedom_score numeric(12, 1) default 0 not null,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

-- 2. Lịch sử từng ván đấu Online
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  room_code text not null,
  mode text not null check (mode in ('standard_80', 'blitz_40')),
  total_months int not null,
  winner_profile_id uuid references public.profiles(id) on delete set null,
  winner_name text not null,
  win_reason text not null,
  started_at timestamptz not null,
  ended_at timestamptz default now() not null
);

-- 3. Chi tiết kết quả từng người chơi trong ván
create table if not exists public.match_participants (
  id bigint generated always as identity primary key,
  match_id uuid not null references public.matches(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete set null,
  seat_name text not null,
  is_bot boolean default false not null,
  prof_id text not null check (prof_id in ('teacher', 'office', 'driver', 'it', 'ceo')),
  final_track text not null check (final_track in ('INNER', 'OUTER')),
  escape_month int,
  final_passive_income numeric(10, 2) default 0 not null,
  final_net_worth numeric(12, 1) default 0 not null,
  freedom_score numeric(12, 1) default 0 not null,
  bankrupt_count int default 0 not null,
  placement int not null check (placement between 1 and 4)
);

-- 4. Bảng Xếp Hạng (Top Người Thoát Rat Race Nhanh Nhất & Điểm Tự Do Cao Nhất)
create or replace view public.leaderboard_top_players as
select
  p.id,
  p.display_name,
  p.favorite_prof,
  p.games_played,
  p.games_won,
  p.best_escape_month,
  p.highest_freedom_score,
  case when p.games_played > 0
    then round((p.games_won::numeric / p.games_played) * 100, 1)
    else 0
  end as win_rate_pct
from public.profiles p
order by p.highest_freedom_score desc, p.best_escape_month asc nulls last
limit 100;

-- 5. Bật Row-Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.matches enable row level security;
alter table public.match_participants enable row level security;

create policy "Public read profiles" on public.profiles
  for select using (true);

create policy "Users update own profile" on public.profiles
  for update using (auth.uid() = id);

create policy "Users insert own profile" on public.profiles
  for insert with check (auth.uid() = id);

create policy "Public read matches" on public.matches
  for select using (true);

create policy "Public read participants" on public.match_participants
  for select using (true);
