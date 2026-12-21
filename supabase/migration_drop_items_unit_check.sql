-- Allow any custom unit string in items.unit (e.g., pot, batang, pohon, rim, etc.)
ALTER TABLE public.items
DROP CONSTRAINT IF EXISTS items_unit_check;
