-- Profile Templates soft delete support and performance indexes
ALTER TABLE templates
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_templates_active_status_updated
  ON templates (status, is_active, updated_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_templates_category
  ON templates (category)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_templates_template_type
  ON templates (template_type)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_template_versions_template_version
  ON template_versions (template_id, version_number DESC);

CREATE INDEX IF NOT EXISTS idx_profiles_template_id_active
  ON profiles (template_id)
  WHERE deleted_at IS NULL;
