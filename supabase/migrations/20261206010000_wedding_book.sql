-- Wedding book: every contract, quote and receipt in one place.
-- Files live in a private Storage bucket; what we read from them lands in staging tables only.
-- Nothing reaches vendors, payments or guests until a person confirms it (architecture section 5a).

-- ---------- files ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'wedding-docs', 'wedding-docs', false, 20971520,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'text/plain', 'text/csv',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
)
on conflict (id) do nothing;

-- Files are stored at '<wedding id>/<random>/<file name>'. The first folder decides who may touch them.
create or replace function public.doc_wedding(path text) returns uuid
language sql immutable set search_path = '' as $$
  select case when split_part(path, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then split_part(path, '/', 1)::uuid end;
$$;

create policy "planners read wedding docs" on storage.objects for select to authenticated
  using (bucket_id = 'wedding-docs' and public.is_planner(public.doc_wedding(name)));
create policy "editors add wedding docs" on storage.objects for insert to authenticated
  with check (bucket_id = 'wedding-docs' and public.can_edit(public.doc_wedding(name)));
create policy "editors remove wedding docs" on storage.objects for delete to authenticated
  using (bucket_id = 'wedding-docs' and public.can_edit(public.doc_wedding(name)));

-- ---------- documents ----------
create table public.document (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.wedding (id) on delete cascade,
  storage_path text unique,                    -- null for pasted text
  filename text not null check (char_length(filename) between 1 and 200),
  mime text,
  size_bytes bigint,
  source text not null default 'upload' check (source in ('camera', 'upload', 'paste', 'email')),
  sha256 text,                                 -- catches the same file added twice
  doc_type text not null default 'unsorted' check (doc_type in
    ('contract', 'quote', 'invoice', 'receipt', 'guest_list', 'budget_sheet', 'brochure', 'handwritten', 'business_card', 'invitation_proof', 'inspiration', 'unsorted')),
  doc_type_by_user boolean not null default false,
  text_content text check (char_length(text_content) <= 200000),  -- pasted text, or the text of a .txt/.csv file
  vendor_id uuid references public.vendor (id) on delete set null,
  note text check (char_length(note) <= 2000),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index document_wedding_idx on public.document (wedding_id, created_at desc);
create unique index document_wedding_sha_idx on public.document (wedding_id, sha256) where sha256 is not null;

-- ---------- reading queue ----------
-- One job per document. 'queued' jobs wait for a reader: the in-app rules reader handles text and
-- spreadsheets at once; scans and PDFs wait for the document reader (local worker in development).
create table public.extraction_job (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.wedding (id) on delete cascade,
  document_id uuid not null references public.document (id) on delete cascade,
  status text not null default 'queued' check (status in ('queued', 'converting', 'classifying', 'extracting', 'ready', 'failed', 'cancelled')),
  engine text,                                 -- 'rules' | 'local-agent' | 'api'
  pages_total integer,
  pages_done integer not null default 0,
  attempts integer not null default 0,
  locked_until timestamptz,
  error text,
  model text,
  input_tokens integer,
  output_tokens integer,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index extraction_job_queue_idx on public.extraction_job (status, created_at);
create index extraction_job_document_idx on public.extraction_job (document_id);
create trigger extraction_job_touch before update on public.extraction_job for each row execute function public.touch_updated_at();

-- ---------- staging ----------
-- What a reader found. Staging only: Save runs the normal typed action for the target, so permissions and activity apply.
create table public.extracted_item (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.extraction_job (id) on delete cascade,
  document_id uuid not null references public.document (id) on delete cascade,
  wedding_id uuid not null references public.wedding (id) on delete cascade,
  target_entity text not null check (target_entity in ('vendor', 'quote', 'payment', 'household', 'guest', 'budget_item', 'timeline_item', 'task')),
  proposed jsonb not null,
  field_meta jsonb not null default '{}'::jsonb,  -- per field: confidence 'high' | 'check' | 'low', page, quote
  status text not null default 'pending' check (status in ('pending', 'saved', 'edited', 'discarded')),
  saved_entity_id uuid,
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  sort integer not null default 0,
  created_at timestamptz not null default now()
);
create index extracted_item_review_idx on public.extracted_item (wedding_id, status);
create index extracted_item_document_idx on public.extracted_item (document_id);

-- ---------- row level security ----------
alter table public.document enable row level security;
alter table public.extraction_job enable row level security;
alter table public.extracted_item enable row level security;

-- Planners only: funders and vendors never see the couple's paperwork.
create policy "planners read documents" on public.document for select using (public.is_planner(wedding_id));
create policy "editors write documents" on public.document for all using (public.can_edit(wedding_id)) with check (public.can_edit(wedding_id));
create policy "planners read extraction jobs" on public.extraction_job for select using (public.is_planner(wedding_id));
create policy "editors write extraction jobs" on public.extraction_job for all using (public.can_edit(wedding_id)) with check (public.can_edit(wedding_id));
create policy "planners read extracted items" on public.extracted_item for select using (public.is_planner(wedding_id));
create policy "editors write extracted items" on public.extracted_item for all using (public.can_edit(wedding_id)) with check (public.can_edit(wedding_id));
