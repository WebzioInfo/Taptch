import { expect, it } from 'vitest';
import { composeBusinessProfileRenderData } from '../lib/business-profile-composer';

it('omits hidden and private entries from the company preview', () => {
  const preview = composeBusinessProfileRenderData({
    businessProfileType: 'company',
    visibility: { hiddenContactIds: ['a'], hiddenPersonIds: ['b'] },
  }, {
    company: { name: 'Example' },
    contacts: [
      { id: 'a', label: 'Hidden', phone: '111' },
      { id: 'c', label: 'Public', phone: '222' },
    ],
    people: [
      { id: 'b', name: 'Hidden', position: 'CEO' },
      { name: 'Private', position: 'Manager', isPublic: false },
    ],
  });
  expect(preview.company?.contacts).toHaveLength(1);
  expect(preview.company?.contacts?.[0].label).toBe('Public');
  expect(preview.company?.people).toBeUndefined();
});
