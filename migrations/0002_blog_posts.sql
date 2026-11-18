-- Optional, additive native blog schema. Existing leads and partner records are untouched.
CREATE TABLE IF NOT EXISTS blog_posts (
  id TEXT PRIMARY KEY,slug TEXT NOT NULL UNIQUE,title TEXT NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',body_markdown TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,author TEXT NOT NULL,
  meta_title TEXT NOT NULL DEFAULT '',meta_description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published')),
  image_key TEXT,image_type TEXT,created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,published_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_blog_posts_published ON blog_posts(status,published_at DESC);
