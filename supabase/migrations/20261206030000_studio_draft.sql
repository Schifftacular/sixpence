-- Studio drafts kept on the wedding, so both partners open the same Table Studio and Attire Studio designs.
-- One working draft per studio per wedding (studio = 'table' or 'attire:<kind>'). Named versions stay in table_design.
-- Before this, drafts lived only in each browser's localStorage; the studios upload those on first open.
create table public.studio_draft (
  wedding_id uuid not null references public.wedding (id) on delete cascade,
  studio text not null check (studio in ('table', 'attire:gown', 'attire:suit', 'attire:bridesmaids', 'attire:groomsmen')),
  data jsonb not null check (pg_column_size(data) < 200000),
  updated_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (wedding_id, studio)
);
create trigger studio_draft_touch before update on public.studio_draft for each row execute function public.touch_updated_at();

alter table public.studio_draft enable row level security;
create policy "planners read studio drafts" on public.studio_draft for select using (public.is_planner(wedding_id));
create policy "editors write studio drafts" on public.studio_draft for all using (public.can_edit(wedding_id)) with check (public.can_edit(wedding_id));
