-- Additive only. Existing student leads and partnership applications are untouched.
CREATE TABLE IF NOT EXISTS partner_institutions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  country TEXT NOT NULL,
  website TEXT NOT NULL,
  logo_key TEXT NOT NULL,
  logo_type TEXT NOT NULL CHECK (logo_type IN ('image/png','image/jpeg','image/webp')),
  published INTEGER NOT NULL DEFAULT 0 CHECK (published IN (0,1)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS partner_institutions_display ON partner_institutions (published,sort_order);
