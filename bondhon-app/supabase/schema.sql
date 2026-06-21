-- ============================================================
--  বন্ধন (Bondhon) — Supabase Database Schema
--  Supabase Dashboard > SQL Editor > New query তে পুরোটা পেস্ট করে Run করো।
-- ============================================================

-- ---------- 1) PROFILES ----------
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  name         text not null default 'বন্ধু',
  avatar_color text,
  created_at   timestamptz not null default now()
);

-- নতুন signup হলে স্বয়ংক্রিয়ভাবে profile তৈরি হবে
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', 'বন্ধু'));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------- 2) POSTS ----------
create table if not exists public.posts (
  id          uuid primary key default gen_random_uuid(),
  author_id   uuid not null references public.profiles(id) on delete cascade,
  text        text,
  images      text[] not null default '{}',
  shared_from jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists posts_created_idx on public.posts (created_at desc);

-- ---------- 3) COMMENTS ----------
create table if not exists public.comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts(id) on delete cascade,
  author_id  uuid not null references public.profiles(id) on delete cascade,
  text       text not null,
  created_at timestamptz not null default now()
);

-- ---------- 4) REACTIONS ----------
create table if not exists public.reactions (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  type       text not null check (type in ('bah','maya','moja','vabalo','jos')),
  created_at timestamptz not null default now(),
  unique (post_id, user_id)   -- প্রতি ইউজার এক পোস্টে একটাই রিঅ্যাকশন
);

-- ============================================================
--  ROW LEVEL SECURITY (RLS)
-- ============================================================
alter table public.profiles  enable row level security;
alter table public.posts     enable row level security;
alter table public.comments  enable row level security;
alter table public.reactions enable row level security;

-- profiles: সবাই দেখতে পারে; নিজেরটা edit করতে পারে
create policy "profiles read"   on public.profiles for select using (true);
create policy "profiles update" on public.profiles for update using (auth.uid() = id);

-- posts: লগইন করা সবাই দেখবে; নিজেরটা create/update/delete
create policy "posts read"   on public.posts for select using (true);
create policy "posts insert" on public.posts for insert with check (auth.uid() = author_id);
create policy "posts update" on public.posts for update using (auth.uid() = author_id);
create policy "posts delete" on public.posts for delete using (auth.uid() = author_id);

-- comments
create policy "comments read"   on public.comments for select using (true);
create policy "comments insert" on public.comments for insert with check (auth.uid() = author_id);
create policy "comments delete" on public.comments for delete using (auth.uid() = author_id);

-- reactions
create policy "reactions read"   on public.reactions for select using (true);
create policy "reactions insert" on public.reactions for insert with check (auth.uid() = user_id);
create policy "reactions update" on public.reactions for update using (auth.uid() = user_id);
create policy "reactions delete" on public.reactions for delete using (auth.uid() = user_id);

-- ============================================================
--  REALTIME (নতুন পোস্ট/কমেন্ট/রিঅ্যাকশন লাইভ আসবে)
-- ============================================================
alter publication supabase_realtime add table public.posts;
alter publication supabase_realtime add table public.comments;
alter publication supabase_realtime add table public.reactions;

-- ============================================================
--  STORAGE: ছবির জন্য bucket
--  (এটা SQL দিয়েও হয়, তবে সহজ হলো Dashboard > Storage > New bucket:
--   নাম "post-images", Public = ON. নিচের policy গুলো তখন যোগ করো।)
-- ============================================================
insert into storage.buckets (id, name, public)
values ('post-images', 'post-images', true)
on conflict (id) do nothing;

create policy "images public read"
  on storage.objects for select
  using (bucket_id = 'post-images');

create policy "images auth upload"
  on storage.objects for insert
  with check (bucket_id = 'post-images' and auth.role() = 'authenticated');
