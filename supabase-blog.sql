create extension if not exists pgcrypto;

-- Owner email for blog post write permission is set below. Update it here if you ever change accounts.

create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  body text not null check (char_length(body) between 1 and 20000),
  published boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists blog_posts_created_at_idx
  on public.blog_posts (created_at desc);

alter table public.blog_posts enable row level security;

drop policy if exists "blog posts are readable by everyone when published" on public.blog_posts;
create policy "blog posts are readable by everyone when published"
  on public.blog_posts
  for select
  to anon, authenticated
  using (published = true);

drop policy if exists "blog posts are readable by owner email" on public.blog_posts;
create policy "blog posts are readable by owner email"
  on public.blog_posts
  for select
  to authenticated
  using (
    coalesce(auth.jwt() ->> 'email', '') = 'diver51gence@gmail.com'
  );

drop policy if exists "blog posts are insertable by owner email" on public.blog_posts;
create policy "blog posts are insertable by owner email"
  on public.blog_posts
  for insert
  to authenticated
  with check (
    coalesce(auth.jwt() ->> 'email', '') = 'diver51gence@gmail.com'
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
