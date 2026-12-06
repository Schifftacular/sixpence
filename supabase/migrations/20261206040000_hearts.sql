-- "You both loved it": each partner's hearts are visible to the other, and things you both love get a shelf.
-- A board_item is the thing (photo, place, palette, design...). board_heart says who loved it.
-- An item lives while at least one person loves it; the last heart taken off removes it.
-- match_key identifies the same thing across both partners' taps (same photo, same place, same design).

alter table public.board_item drop constraint if exists board_item_kind_check;
alter table public.board_item add constraint board_item_kind_check check (kind in ('photo', 'place', 'note', 'link', 'embed', 'design'));

alter table public.board_item add column if not exists match_key text;
-- Small structured extras: palette colors, a studio design's look and thumbnail. Never real-wedding PII.
alter table public.board_item add column if not exists payload jsonb check (payload is null or pg_column_size(payload) < 120000);
alter table public.board_item add column if not exists created_by uuid default auth.uid() references auth.users (id) on delete set null;

update public.board_item set match_key = case
  when kind = 'photo' and image_url is not null then 'photo:' || image_url
  when kind = 'place' and place_id is not null then 'place:' || place_id
  when kind in ('link', 'embed') and source_url is not null then 'url:' || source_url
  else 'note:' || lower(title)
end where match_key is null;

create index if not exists board_item_match_idx on public.board_item (wedding_id, match_key);

create table public.board_heart (
  item_id uuid not null references public.board_item (id) on delete cascade,
  wedding_id uuid not null references public.wedding (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (item_id, user_id)
);
create index board_heart_wedding_idx on public.board_heart (wedding_id, created_at desc);

alter table public.board_heart enable row level security;
create policy "planners read hearts" on public.board_heart for select using (public.is_planner(wedding_id));
-- You can only add or take off your own heart.
create policy "editors add own heart" on public.board_heart for insert
  with check (public.can_edit(wedding_id) and user_id = auth.uid()
    and exists (select 1 from public.board_item b where b.id = item_id and b.wedding_id = board_heart.wedding_id));
create policy "editors remove own heart" on public.board_heart for delete
  using (public.can_edit(wedding_id) and user_id = auth.uid());

-- Backfill: whoever saved an item loved it. Take the saver from the activity log, else the wedding's owner.
insert into public.board_heart (item_id, wedding_id, user_id, created_at)
select b.id, b.wedding_id, coalesce(
    (select a.actor_id from public.activity a
      where a.wedding_id = b.wedding_id and a.action = 'board.saved' and a.entity_id = b.id and a.actor_type = 'user' and a.actor_id is not null
      order by a.created_at limit 1),
    (select m.user_id from public.wedding_member m
      where m.wedding_id = b.wedding_id and m.role = 'owner' and m.status = 'active' and m.user_id is not null
      order by m.created_at limit 1)
  ), b.created_at
from public.board_item b
where coalesce(
    (select a.actor_id from public.activity a
      where a.wedding_id = b.wedding_id and a.action = 'board.saved' and a.entity_id = b.id and a.actor_type = 'user' and a.actor_id is not null
      limit 1),
    (select m.user_id from public.wedding_member m
      where m.wedding_id = b.wedding_id and m.role = 'owner' and m.status = 'active' and m.user_id is not null
      limit 1)
  ) is not null
on conflict do nothing;

update public.board_item b set created_by = h.user_id
from (select distinct on (item_id) item_id, user_id from public.board_heart order by item_id, created_at) h
where h.item_id = b.id and b.created_by is null;
