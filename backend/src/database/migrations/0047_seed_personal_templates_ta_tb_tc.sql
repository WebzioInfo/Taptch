-- Idempotent upsert seed for the 3 new Personal Profile templates:
-- TA Indigo Banner (indigo-banner), TB Terracotta Hero (terracotta-hero), TC Teal Bento (teal-bento)
-- Safe to run multiple times; preserves admin-managed is_active state on conflict.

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
  "is_featured",
  "is_active",
  "display_order"
)
VALUES
(
  'indigo-banner',
  'Indigo Banner',
  'indigo-banner',
  'Crisp white card topped with a bold indigo banner, overlapping square portrait, swipeable venture cards, and 2x2 contact tiles.',
  'corporate',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80',
  '["personal"]'::jsonb,
  'nano',
  '{"primary":"#4338CA","secondary":"#4F46E5","accent":"#4338CA","background":"#E8E9F5","cardBackground":"#FFFFFF","surface":"#F1F1FA","text":"#14142B","heading":"#14142B","buttonBackground":"#4338CA","buttonText":"#FFFFFF","border":"#E0E1F0"}'::jsonb,
  true,
  true,
  3
),
(
  'terracotta-hero',
  'Terracotta Hero',
  'terracotta-hero',
  'Warm sandstone editorial profile with a 4:5 hero portrait, overlapping cream sheet, vertical venture timeline, and sticky action bar.',
  'luxury',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80',
  '["personal"]'::jsonb,
  'nano',
  '{"primary":"#B4472B","secondary":"#9E3C22","accent":"#B4472B","background":"#E9DCCB","cardBackground":"#FFF8F0","surface":"#F6EADB","text":"#2B1B14","heading":"#2B1B14","buttonBackground":"#B4472B","buttonText":"#FFFFFF","border":"#E6D6C3"}'::jsonb,
  true,
  true,
  4
),
(
  'teal-bento',
  'Teal Bento',
  'teal-bento',
  'Deep botanical teal 2-column bento grid with coral accents, modular tiles for ventures and contacts, and crisp Sora typography.',
  'creative',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80',
  '["personal"]'::jsonb,
  'nano',
  '{"primary":"#FF7A59","secondary":"#FF8F72","accent":"#FF7A59","background":"#031A19","cardBackground":"#0A2927","surface":"#103836","text":"#E9F5F2","heading":"#E9F5F2","buttonBackground":"#FF7A59","buttonText":"#031A19","border":"#1A4E49"}'::jsonb,
  true,
  true,
  5
)
ON CONFLICT ("id") DO UPDATE SET
  "name" = EXCLUDED."name",
  "slug" = EXCLUDED."slug",
  "description" = EXCLUDED."description",
  "category" = EXCLUDED."category",
  "supported_profile_types" = EXCLUDED."supported_profile_types",
  "required_plan_id" = EXCLUDED."required_plan_id",
  "default_theme_config" = EXCLUDED."default_theme_config",
  "display_order" = EXCLUDED."display_order";
