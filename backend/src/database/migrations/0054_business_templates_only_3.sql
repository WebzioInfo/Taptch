-- Ensure only the 3 approved BUSINESS templates exist in DB and migrate any existing business profiles to corporate-blue.

UPDATE profiles
SET template_id = 'corporate-blue',
    updated_at = NOW()
WHERE LOWER(COALESCE(profile_type, '')) = 'business'
  AND LOWER(COALESCE(template_id, '')) NOT IN ('corporate-blue', 'terracotta-craft', 'obsidian-split');

UPDATE templates
SET supported_profile_types = '["personal"]'::jsonb,
    template_type = 'PERSONAL',
    updated_at = NOW()
WHERE slug = 'dark-premium' AND deleted_at IS NULL;

UPDATE templates
SET deleted_at = NOW(),
    is_active = false,
    updated_at = NOW()
WHERE slug IN ('executive-ledger', 'midnight-boardroom', 'studio-mono')
  AND deleted_at IS NULL;
