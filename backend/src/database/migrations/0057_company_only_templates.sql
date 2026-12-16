-- Migration 0057: Register Company-Only Templates (Meridian & Ironwood)
-- Idempotent seed synchronized with SEEDED_TEMPLATES and Admin > Templates.

INSERT INTO "templates" (
  "id",
  "name",
  "slug",
  "description",
  "category",
  "thumbnail_url",
  "supported_profile_types",
  "required_plan_id",
  "default_theme_config",
  "status",
  "template_source",
  "template_type",
  "tags",
  "is_featured",
  "is_active",
  "display_order"
)
VALUES
(
  'company-meridian',
  'Meridian',
  'company-meridian',
  'Corporate Navy · Boardroom precision in off-white, deep navy, and steel.',
  'company',
  '',
  '["company"]'::jsonb,
  'nano',
  '{"primary":"#202C3F","background":"#F3F4F6","surface":"#FFFFFF","text":"#202C3F"}'::jsonb,
  'PUBLISHED',
  'builtin',
  'COMPANY',
  '["company","corporate","navy","meridian"]'::jsonb,
  true,
  true,
  20
),
(
  'company-ironwood',
  'Ironwood',
  'company-ironwood',
  'Heritage Forest · Grounded editorial layout in warm stone, forest green, and sage.',
  'company',
  '',
  '["company"]'::jsonb,
  'nano',
  '{"primary":"#1F3A2E","background":"#EDECE8","surface":"#FFFFFF","text":"#161616"}'::jsonb,
  'PUBLISHED',
  'builtin',
  'COMPANY',
  '["company","heritage","forest","ironwood"]'::jsonb,
  true,
  true,
  21
)
ON CONFLICT ("id") DO UPDATE SET
  "name" = EXCLUDED."name",
  "slug" = EXCLUDED."slug",
  "description" = EXCLUDED."description",
  "category" = EXCLUDED."category",
  "supported_profile_types" = EXCLUDED."supported_profile_types",
  "required_plan_id" = EXCLUDED."required_plan_id",
  "default_theme_config" = EXCLUDED."default_theme_config",
  "status" = 'PUBLISHED',
  "template_source" = 'builtin',
  "template_type" = 'COMPANY',
  "is_active" = true,
  "updated_at" = now();
