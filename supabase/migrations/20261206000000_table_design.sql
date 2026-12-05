-- Reception Table Studio: saved designs ("variants"). The working draft autosaves in the browser;
-- a row here is a named version the couple chose to keep. Never touches the plan or the budget.
create table public.table_design (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.wedding (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  design jsonb not null check (pg_column_size(design) < 200000),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index table_design_wedding_idx on public.table_design (wedding_id, created_at desc);
create trigger table_design_touch before update on public.table_design for each row execute function public.touch_updated_at();

alter table public.table_design enable row level security;
create policy "planners read table designs" on public.table_design for select using (public.is_planner(wedding_id));
create policy "editors write table designs" on public.table_design for all using (public.can_edit(wedding_id)) with check (public.can_edit(wedding_id));
