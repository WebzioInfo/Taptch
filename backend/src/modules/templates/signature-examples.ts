// Fictional profiles supplied only to the public template gallery.
const examples: Record<string, [string, string, string, string, string]> = {
  'personal-lumen': ['Mira Das', 'Portrait photographer', 'Portraits and brand stories in natural light.', 'Portrait session', '4500'],
  'personal-orbit': ['Arjun Rao', 'Independent designer', 'I design identities and digital products for growing businesses.', 'Design consultation', '2500'],
  'company-atlas': ['Forma Studio', 'Architecture and interiors', 'Homes, workspaces and public spaces across India.', 'Site consultation', '3500'],
  'company-grove': ['Grove Works', 'Furniture and homeware', 'Made-to-order furniture crafted from reclaimed timber.', 'Oak side table', '8900'],
  'staff-slate': ['Arjun Rao', 'Design Lead', 'Talk to me about a residential or commercial project.', 'Site consultation', '3500'],
  'staff-pulse': ['Mira Das', 'Sales Manager', 'I help teams choose furniture for their workspace.', 'Oak side table', '8900'],
};

export function signatureExample(id: string) {
  const row = examples[id];
  if (!Array.isArray(row)) return undefined;
  const [displayName, headline, bio, title, price] = row;
  const personal = id.startsWith('personal-');
  const staff = id.startsWith('staff-');
  const grove = id === 'company-grove' || id === 'staff-pulse';
  const name = grove ? 'Grove Works' : 'Forma Studio';
  const avatar = '/images/stitch/stitch_asset_0.jpg';
  return {
    id: 'example-' + id, slug: id, templateId: id, isDemo: true, isEmbedded: true,
    profileType: personal ? 'personal' : 'business',
    businessProfileType: personal ? undefined : staff ? 'business_person' : 'company',
    displayName, headline, bio, location: 'Bengaluru, India', address: 'Bengaluru, India',
    avatarUrl: displayName === 'Arjun Rao' ? avatar : undefined,
    designation: staff ? headline : undefined, department: staff ? (grove ? 'Sales' : 'Design') : undefined,
    phone: '+44 7700 900077', whatsapp: '+44 7700 900077', email: id + '@example.com',
    website: 'https://example.com', socialLinks: [{ platform: 'LinkedIn', url: 'https://example.com/social' }],
    catalogue: [{ id: 'item-' + id, title, price, currency: 'INR', type: grove ? 'product' : 'service', itemType: grove ? 'product' : 'service', description: bio }],
    company: personal ? undefined : {
      name, about: examples[grove ? 'company-grove' : 'company-atlas'][2],
      generalEmail: 'hello@example.com', address: 'Bengaluru, India',
      contacts: [{ label: 'Office', phone: '+44 7700 900078', isPublic: true }],
      people: staff ? [] : [grove ? { name: 'Mira Das', position: 'Sales Manager' }
        : { name: 'Arjun Rao', position: 'Design Lead', photoUrl: avatar }],
    },
    customFields: { signature: {
      hours: 'Monday–Friday · 9 am–6 pm', phones: '+44 7700 900079', emails: 'office@example.com',
      booking: 'https://example.com/booking', reviews: 'https://example.com/reviews',
      websites: 'https://example.com/portfolio', brochures: 'https://example.com/portfolio.pdf',
    } },
  };
}
