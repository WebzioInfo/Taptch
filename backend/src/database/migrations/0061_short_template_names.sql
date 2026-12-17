UPDATE templates AS t SET name = n.label FROM (VALUES
  ('cinematic-noir', 'Cinematic Digital Profile', 'Noir'),
  ('dark-premium', 'Dark Premium', 'Onyx'),
  ('corporate-blue', 'Corporate Blue', 'Cobalt'),
  ('terracotta-craft', 'Terracotta Craft', 'Clay'),
  ('obsidian-split', 'Obsidian Split', 'Obsidian'),
  ('indigo-banner', 'Indigo Banner', 'Indigo'),
  ('terracotta-hero', 'Terracotta Hero', 'Sienna'),
  ('teal-bento', 'Teal Bento', 'Lagoon')
) AS n(id, original, label) WHERE t.template_source = 'builtin' AND t.id = n.id AND t.name = n.original;
