-- What the top couple apps all share and Sixpence lacked (replica/recon.md, Dec 7 2026):
-- a guest website with registry and cash funds, a seating chart, and a link where guests send their address.
-- Public pages follow the RSVP rule: nothing is public unless the app runs in production AND the couple
-- turned sending on (wedding.outbound_enabled) AND, for the site, they published it.

-- ---------- wedding website (one per wedding) ----------
create table public.website (
  wedding_id uuid primary key references public.wedding (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,39}$'),
  published boolean not null default false,
  headline text check (char_length(headline) <= 120),
  story text check (char_length(story) <= 4000),
  travel_note text check (char_length(travel_note) <= 2000),
  -- Small lists, edited as a whole from the editor. Shapes checked in the server action (zod).
  schedule jsonb not null default '[]' check (jsonb_typeof(schedule) = 'array' and jsonb_array_length(schedule) <= 20),
  hotels jsonb not null default '[]' check (jsonb_typeof(hotels) = 'array' and jsonb_array_length(hotels) <= 10),
  registries jsonb not null default '[]' check (jsonb_typeof(registries) = 'array' and jsonb_array_length(registries) <= 10),
  funds jsonb not null default '[]' check (jsonb_typeof(funds) = 'array' and jsonb_array_length(funds) <= 10),
  faq jsonb not null default '[]' check (jsonb_typeof(faq) = 'array' and jsonb_array_length(faq) <= 30),
  collect_addresses boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.website enable row level security;
create policy "planners read website" on public.website for select using (public.is_planner(wedding_id));
create policy "editors add website" on public.website for insert with check (public.can_edit(wedding_id));
create policy "editors change website" on public.website for update using (public.can_edit(wedding_id)) with check (public.can_edit(wedding_id));

-- What a guest sees. Only names, date, place and what the couple typed into the site; never the guest list.
create or replace function public.site_public(p_slug text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'wedding', jsonb_build_object('name', w.name, 'date', w.date, 'dateFlex', w.date_flex, 'location', w.location_text,
                                  'ceremonyTime', w.ceremony_time, 'palette', w.palette, 'rsvpDeadline', w.rsvp_deadline),
    'site', jsonb_build_object('slug', s.slug, 'headline', s.headline, 'story', s.story, 'travelNote', s.travel_note,
                               'schedule', s.schedule, 'hotels', s.hotels, 'registries', s.registries, 'funds', s.funds, 'faq', s.faq,
                               'collectAddresses', s.collect_addresses))
  from public.website s join public.wedding w on w.id = s.wedding_id
  where s.slug = p_slug and s.published and w.outbound_enabled;
$$;
grant execute on function public.site_public(text) to anon, authenticated;

-- RSVP from the site: a guest types their first and last name and gets their household's private link.
-- Exact (case-insensitive) first + last name only, never partial matches, and at most 3 households back.
create or replace function public.site_rsvp_find(p_slug text, p_first text, p_last text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'token', x.rsvp_token)), '[]')
  from (
    select distinct h.id, h.name, h.rsvp_token
    from public.website s
    join public.wedding w on w.id = s.wedding_id
    join public.household h on h.wedding_id = w.id
    join public.guest g on g.household_id = h.id
    where s.slug = p_slug and s.published and w.outbound_enabled
      and char_length(trim(p_first)) between 1 and 60 and char_length(trim(p_last)) between 1 and 60
      and lower(trim(g.first_name)) = lower(trim(p_first))
      and lower(trim(coalesce(g.last_name, ''))) = lower(trim(p_last))
    limit 3
  ) x;
$$;
grant execute on function public.site_rsvp_find(text, text, text) to anon, authenticated;

-- ---------- seating chart ----------
create table public.seating_table (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.wedding (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  seats integer not null default 8 check (seats between 1 and 40),
  shape text not null default 'round' check (shape in ('round', 'long')),
  sort integer not null default 0,
  created_at timestamptz not null default now()
);
create index seating_table_wedding_idx on public.seating_table (wedding_id, sort);
alter table public.seating_table enable row level security;
create policy "planners read tables" on public.seating_table for select using (public.is_planner(wedding_id));
create policy "editors add tables" on public.seating_table for insert with check (public.can_edit(wedding_id));
create policy "editors change tables" on public.seating_table for update using (public.can_edit(wedding_id)) with check (public.can_edit(wedding_id));
create policy "editors remove tables" on public.seating_table for delete using (public.can_edit(wedding_id));

alter table public.guest add column if not exists table_id uuid references public.seating_table (id) on delete set null;
create index if not exists guest_table_idx on public.guest (table_id);

-- ---------- address collector ----------
-- Guests' replies wait here until the couple accepts each one; nothing touches the guest list on its own.
create table public.address_reply (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.wedding (id) on delete cascade,
  names text not null check (char_length(names) between 1 and 200),
  email text check (char_length(email) <= 200),
  address text not null check (char_length(address) between 1 and 500),
  note text check (char_length(note) <= 500),
  household_id uuid references public.household (id) on delete set null, -- best guess at who this is
  status text not null default 'new' check (status in ('new', 'accepted', 'dismissed')),
  created_at timestamptz not null default now()
);
create index address_reply_wedding_idx on public.address_reply (wedding_id, status, created_at desc);
alter table public.address_reply enable row level security;
create policy "planners read replies" on public.address_reply for select using (public.is_planner(wedding_id));
create policy "editors change replies" on public.address_reply for update using (public.can_edit(wedding_id)) with check (public.can_edit(wedding_id));
create policy "editors remove replies" on public.address_reply for delete using (public.can_edit(wedding_id));
-- No insert policy: guests write only through collect_submit below.

create or replace function public.collect_open(p_slug text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', w.name, 'date', w.date, 'dateFlex', w.date_flex, 'location', w.location_text, 'palette', w.palette)
  from public.website s join public.wedding w on w.id = s.wedding_id
  where s.slug = p_slug and s.collect_addresses and w.outbound_enabled;
$$;
grant execute on function public.collect_open(text) to anon, authenticated;

create or replace function public.collect_submit(p_slug text, p_names text, p_email text, p_address text, p_note text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
declare w uuid; n integer; match uuid;
begin
  select s.wedding_id into w from public.website s join public.wedding wd on wd.id = s.wedding_id
   where s.slug = p_slug and s.collect_addresses and wd.outbound_enabled;
  if w is null then return false; end if;
  if char_length(trim(coalesce(p_names, ''))) not between 1 and 200 or char_length(trim(coalesce(p_address, ''))) not between 5 and 500 then return false; end if;
  -- A ceiling so a leaked link can't flood the review list.
  select count(*) into n from public.address_reply where wedding_id = w;
  if n >= 1000 then return false; end if;
  -- Best guess at the household: same invitation name, or a guest whose full name appears in what they typed.
  select h.id into match from public.household h
   where h.wedding_id = w and lower(trim(h.name)) = lower(trim(p_names)) limit 1;
  if match is null then
    select g.household_id into match from public.guest g
     where g.wedding_id = w and g.last_name is not null
       and position(lower(g.first_name || ' ' || g.last_name) in lower(p_names)) > 0
     limit 1;
  end if;
  insert into public.address_reply (wedding_id, names, email, address, note, household_id)
  values (w, left(trim(p_names), 200), nullif(left(trim(coalesce(p_email, '')), 200), ''), left(trim(p_address), 500),
          nullif(left(trim(coalesce(p_note, '')), 500), ''), match);
  insert into public.activity (wedding_id, actor_type, action, entity_type, entity_id)
    values (w, 'guest', 'address.received', 'address_reply', null);
  return true;
end $$;
grant execute on function public.collect_submit(text, text, text, text, text) to anon, authenticated;

-- ---------- the sample wedding gets a filled-in site and a few tables, so the demo shows the features ----------
insert into public.website (wedding_id, slug, published, headline, story, travel_note, schedule, hotels, registries, funds, faq, collect_addresses)
select w.id, 'jordan-and-sam-sample', true, 'We''re getting married!',
  'We met on a rainy trail run and have been arguing about the best biscuit in town ever since. We can''t wait to celebrate with you.',
  'The closest airport is about 20 minutes away. Downtown is walkable; the venue is a short drive.',
  '[{"title":"Welcome drinks","when":"Friday evening","place":"The hotel patio","note":"Come as you are."},
    {"title":"Ceremony","when":"Saturday, 4:30 PM","place":"The garden","note":"Outdoors on grass; flat shoes are your friend."},
    {"title":"Reception","when":"Saturday, 6:00 PM","place":"The barn","note":"Dinner, toasts, dancing."}]'::jsonb,
  '[{"name":"Sample Inn downtown","url":"https://example.com","code":"JORDANSAM","bookBy":"","note":"Room block for Friday and Saturday."}]'::jsonb,
  '[{"store":"Our home registry","url":"https://example.com/registry"}]'::jsonb,
  '[{"title":"Honeymoon fund","note":"A week by the sea.","goal":2000,"venmo":"sample-couple","paypal":"","zelle":""}]'::jsonb,
  '[{"q":"Can I bring a guest?","a":"Your invitation says who it''s for. If it says \"and guest\", yes!"},
    {"q":"What should I wear?","a":"Garden party: light colors welcome."}]'::jsonb,
  false
from public.wedding w where w.is_sample
on conflict (wedding_id) do nothing;

insert into public.seating_table (wedding_id, name, seats, shape, sort)
select w.id, t.name, t.seats, t.shape, t.sort
from public.wedding w
cross join (values ('Head table', 10, 'long', 0), ('Table 1', 8, 'round', 1), ('Table 2', 8, 'round', 2), ('Table 3', 8, 'round', 3)) as t(name, seats, shape, sort)
where w.is_sample and not exists (select 1 from public.seating_table st where st.wedding_id = w.id);
