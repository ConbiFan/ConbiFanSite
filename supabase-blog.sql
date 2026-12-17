-- Existing Supabase schema for blog posts. Run this if the table does not exist yet.
-- The live database already has this table; running it again is safe because of IF NOT EXISTS.

create extension if not exists pgcrypto;

create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 1 and 120),
  summary text not null default '' check (char_length(summary) <= 220),
  body text not null check (char_length(body) between 1 and 12000),
  image_url text check (char_length(image_url) <= 2000),
  is_published boolean not null default true,
  author_user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  published_at timestamptz
);

create index if not exists blog_posts_created_at_idx
  on public.blog_posts (created_at desc);

create index if not exists blog_posts_published_at_idx
  on public.blog_posts (published_at desc);

alter table public.blog_posts enable row level security;

drop policy if exists "blog posts are publicly readable when published" on public.blog_posts;
create policy "blog posts are publicly readable when published"
  on public.blog_posts
  for select
  to anon, authenticated
  using (
    is_published = true
    or coalesce(auth.jwt() ->> 'email', '') = 'diver51gence@gmail.com'
  );

drop policy if exists "blog posts are insertable by owner email" on public.blog_posts;
create policy "blog posts are insertable by owner email"
  on public.blog_posts
  for insert
  to authenticated
  with check (
    auth.uid() is not null
    and auth.uid() = author_user_id
    and coalesce(auth.jwt() ->> 'email', '') = 'diver51gence@gmail.com'
  );

drop policy if exists "blog posts are updatable by owner email" on public.blog_posts;
create policy "blog posts are updatable by owner email"
  on public.blog_posts
  for update
  to authenticated
  using (
    coalesce(auth.jwt() ->> 'email', '') = 'diver51gence@gmail.com'
  )
  with check (
    coalesce(auth.jwt() ->> 'email', '') = 'diver51gence@gmail.com'
  );

drop policy if exists "blog posts are deletable by owner email" on public.blog_posts;
create policy "blog posts are deletable by owner email"
  on public.blog_posts
  for delete
  to authenticated
  using (
    coalesce(auth.jwt() ->> 'email', '') = 'diver51gence@gmail.com'
  );
