-- Ideas feeds: boards can hold article links (headline + link only) and platform embeds (link only).
-- See docs/architecture.md and the project's data-sources/explore-feeds-list.md.
alter table public.board_item drop constraint if exists board_item_kind_check;
alter table public.board_item add constraint board_item_kind_check check (kind in ('photo', 'place', 'note', 'link', 'embed'));

-- "Popular with Sixpence couples": photo ideas saved by at least 3 different weddings.
-- Returns only licensed stock/open-collection images (never notes, places or uploads), and only
-- counts, so no wedding's board can be read through it. Signed-in users only.
create or replace function public.popular_saved_photos(p_limit integer default 12)
returns table (image_url text, title text, credit text, source_url text, weddings bigint)
language sql stable security definer set search_path = '' as $$
  select b.image_url, min(b.title), min(b.credit), min(b.source_url), count(distinct b.wedding_id) as weddings
  from public.board_item b
  where b.kind = 'photo'
    and b.image_url ~ '^https://(images\.unsplash\.com|images\.pexels\.com|upload\.wikimedia\.org|images\.metmuseum\.org|ids\.si\.edu|www\.loc\.gov|api\.openverse\.org|live\.staticflickr\.com)/'
    and (select auth.uid()) is not null
  group by b.image_url
  having count(distinct b.wedding_id) >= 3
  order by weddings desc, min(b.created_at) desc
  limit least(greatest(p_limit, 1), 50);
$$;
revoke all on function public.popular_saved_photos(integer) from public, anon;
grant execute on function public.popular_saved_photos(integer) to authenticated;
