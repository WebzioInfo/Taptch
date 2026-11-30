-- Profile Template Management System: HTML + CSS storage, compiled packages, lifecycle & versioning
ALTER TABLE templates ADD COLUMN IF NOT EXISTS status varchar(32) NOT NULL DEFAULT 'PUBLISHED';
ALTER TABLE templates ADD COLUMN IF NOT EXISTS template_source varchar(32) NOT NULL DEFAULT 'custom_html';
ALTER TABLE templates ADD COLUMN IF NOT EXISTS template_type varchar(32) NOT NULL DEFAULT 'PERSONAL';
ALTER TABLE templates ADD COLUMN IF NOT EXISTS tags jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE templates ADD COLUMN IF NOT EXISTS html_content text;
ALTER TABLE templates ADD COLUMN IF NOT EXISTS css_content text;
ALTER TABLE templates ADD COLUMN IF NOT EXISTS compiled_package jsonb;
ALTER TABLE templates ADD COLUMN IF NOT EXISTS current_version integer NOT NULL DEFAULT 1;
ALTER TABLE templates ADD COLUMN IF NOT EXISTS published_version integer;
ALTER TABLE templates ADD COLUMN IF NOT EXISTS created_by text REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE templates ADD COLUMN IF NOT EXISTS updated_by text REFERENCES users(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS template_versions (
  id varchar(64) PRIMARY KEY,
  template_id varchar(64) NOT NULL REFERENCES templates(id) ON DELETE CASCADE,
  version_number integer NOT NULL,
  status varchar(32) NOT NULL DEFAULT 'DRAFT',
  html_content text NOT NULL,
  css_content text NOT NULL,
  compiled_package jsonb NOT NULL,
  change_notes text,
  created_by text REFERENCES users(id) ON DELETE SET NULL,
  published_at timestamp,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_template_versions_template_id ON template_versions(template_id);
