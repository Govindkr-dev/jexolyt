export const BUSINESS_WHATSAPP_NUMBER = '917323048982';

export const HOMEPAGE_HIDDEN_SERVICE_IDS = Object.freeze([
  'website', 'graphics', 'marketing', 'maintenance', 'documents', 'seo'
]);

export const SERVICES = [
  {
    id: 'website',
    name: 'Website Development',
    icon: '🌐',
    category: 'Web & Technology',
    description: 'Responsive business websites shaped around your brand, audience, and goals.',
    price: 15999
  },
  {
    id: 'webapp',
    name: 'Full-Stack Web Apps',
    icon: '⚡',
    category: 'Web & Technology',
    description: 'Custom web apps and portals with thoughtful interfaces, useful workflows, and maintainable foundations.',
    price: 39999
  },
  {
    id: 'design',
    name: 'UI/UX Design',
    icon: '🎨',
    category: 'Design & Creative',
    description: 'Clear page structures and polished interfaces that make it easier for customers to take action.',
    price: 3599
  },
  {
    id: 'database',
    name: 'Database Design',
    icon: '🗄️',
    category: 'Web & Technology',
    description: 'Plan the data structures and integrations your application needs, with room to grow.',
    price: 5999
  },
  {
    id: 'maintenance',
    name: 'Website Maintenance',
    icon: '🔧',
    category: 'Web & Technology',
    description: 'Ongoing updates, bug fixes, small improvements, and performance checks after launch.',
    price: 999,
    billing: 'monthly'
  },
  {
    id: 'ai',
    name: 'AI Integration',
    icon: '🤖',
    category: 'Web & Technology',
    description: 'Explore practical AI features such as chat support, smart search, and assisted content workflows.',
    price: 19999
  },
  {
    id: 'video',
    name: 'Video Editing',
    icon: '🎬',
    category: 'Design & Creative',
    description: 'Polished short-form videos, reels, and promos with clean cuts, captions, and a strong visual flow.',
    price: 2999
  },
  {
    id: 'marketing',
    name: 'Digital Marketing',
    icon: '📈',
    category: 'Marketing & Growth',
    description: 'Google Ads, Meta Ads, campaign strategy, and performance tracking to help your brand reach the right people.',
    price: 1999,
    billing: 'monthly'
  },
  {
    id: 'graphics',
    name: 'Graphic Designing',
    icon: '🖌️',
    category: 'Design & Creative',
    description: 'Social creatives, banners, presentations, and on-brand visual assets made for digital and print.',
    price: 1999
  },
  {
    id: 'documents',
    name: 'Document Services',
    icon: '📄',
    category: 'Business Support',
    description: 'Professional document formatting, resumes, proposals, forms, and polished business-ready files.',
    price: 999
  },
  {
    id: 'social',
    name: 'Social Media Management',
    icon: '📱',
    category: 'Marketing & Growth',
    description: 'Content planning, post scheduling, community support, and a consistent brand presence across social channels.',
    price: 5999,
    billing: 'monthly'
  },
  {
    id: 'seo',
    name: 'SEO & Content',
    icon: '✍️',
    category: 'Marketing & Growth',
    description: 'Search-friendly content, keyword research, and on-page improvements that make your website easier to find.',
    price: 3999,
    billing: 'monthly'
  }
];

export function formatServicePrice(service) {
  const amount = `₹${service.price.toLocaleString('en-IN')}`;
  return service.billing === 'monthly' ? `${amount}/mo` : amount;
}

export function buildWhatsAppUrl(message) {
  return `https://wa.me/${BUSINESS_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
