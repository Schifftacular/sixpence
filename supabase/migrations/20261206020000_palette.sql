-- The couple's palette (Explore > Tools > Palette maker). Tints the Ideas feed and the style strip.
-- Shape: {"name": "Dusty blue and sage", "colors": ["#..", ...]}. RLS on wedding already covers it.
alter table public.wedding add column if not exists palette jsonb
  check (palette is null or (jsonb_typeof(palette) = 'object' and jsonb_typeof(palette -> 'colors') = 'array'));
