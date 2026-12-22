import React from 'react';
import {createRoot} from 'react-dom/client';
import {ProfileRenderer} from './src/components/templates/ProfileRenderer';
import {SIGNATURE_TEMPLATES,STANDARD_TEMPLATES} from './src/modules/templates/constants';
import './src/tokens.css';
import './src/index.css';
const templateIds = [
  ...SIGNATURE_TEMPLATES.map(({ id }) => id),
  ...STANDARD_TEMPLATES.map(({ id }) => id),
  'nfc-preview-studio',
  'industrial-manufacturing',
  'retail-shopping',
  'food-restaurant',
  'corporate-business',
  'modern-business',
  'professional-services',
  'creative-agency',
];

const profile = {
  id: 'staff-1',
  slug: 'alex',
  publicProfilePath: '/example-company/alex',
  displayName: 'Alex Test',
  phone: '+919876543210', email: 'alex@example.com', website: 'https://example.com',
  designation:'Design Director', bio:'A collaborative design practice.', avatarUrl:'/avatar.svg', coverUrl:'/images/hero-tap.webp',
  socialLinks:[{platform:'linkedin',url:'https://linkedin.com/in/alex'}],
  company:{name:'Independent Design',about:'A collaborative design practice.', mainPhone:'+919876543210'},
  whatsapp: '+919876543210',
  catalogue: [{ id: 'consultation', title: 'Design consultation', itemType: 'service' }],
  upiQrDataUrl: '/images/hero-tap.webp',
  customFields: {
    signature: {
      bankRequest: true,
      message: 'Ask about demo availability',
      booking: 'https://example.test/book',
      reviews: 'https://example.test/reviews',
      gallery: ['/images/hero-tap.webp'],
      video: 'https://www.youtube.com/watch?v=abcdefghijk',
      brochures: 'https://example.test/brochure.pdf',
      hours: 'Open Wednesday by appointment',
    },
    education: 'School of Design',
    showUpi: false,
    skipIntro: true,
  },
};


const root=createRoot(document.getElementById('root'));
window.ids=[...new Set(templateIds)];window.show=(id,custom=false)=>root.render(<ProfileRenderer key={id} profile={{...profile,templateId:id,themeConfig:custom?{paletteMode:'custom',background:'#ccddff',cardBackground:'#ddeeff',buttonBackground:'#334455'}:{}}}/>);
