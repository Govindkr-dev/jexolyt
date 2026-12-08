export const DEFAULT_CATEGORIES = [
  { name: 'Software Developer', slug: 'software-developer', icon: '💻', theme: { primary: '#2563EB', secondary: '#0F172A', accent: '#38BDF8' } },
  { name: 'Frontend Developer', slug: 'frontend-developer', icon: '🖥️', theme: { primary: '#0891B2', secondary: '#164E63', accent: '#67E8F9' } },
  { name: 'Backend Developer', slug: 'backend-developer', icon: '⚙️', theme: { primary: '#1E3A8A', secondary: '#0F172A', accent: '#60A5FA' } },
  { name: 'Full-Stack Developer', slug: 'full-stack-developer', icon: '🔧', theme: { primary: '#4F46E5', secondary: '#1E1B4B', accent: '#A5B4FC' } },
  { name: 'UI/UX Designer', slug: 'ui-ux-designer', icon: '✏️', theme: { primary: '#7C3AED', secondary: '#2E1065', accent: '#C4B5FD' } },
  { name: 'Graphic Designer', slug: 'graphic-designer', icon: '🎨', theme: { primary: '#DB2777', secondary: '#500724', accent: '#F9A8D4' } },
  { name: 'Video Editor', slug: 'video-editor', icon: '🎬', theme: { primary: '#EA580C', secondary: '#431407', accent: '#FDBA74' } },
  { name: 'App Developer', slug: 'app-developer', icon: '📱', theme: { primary: '#0F766E', secondary: '#042F2E', accent: '#5EEAD4' } },
  { name: 'AI/ML Developer', slug: 'ai-ml-developer', icon: '🧠', theme: { primary: '#059669', secondary: '#022C22', accent: '#6EE7B7' } },
  { name: 'Data Analyst', slug: 'data-analyst', icon: '📊', theme: { primary: '#0E7490', secondary: '#083344', accent: '#67E8F9' } },
  { name: 'Content Creator', slug: 'content-creator', icon: '✍️', theme: { primary: '#EA580C', secondary: '#431407', accent: '#FDBA74' } },
  { name: 'Digital Marketer', slug: 'digital-marketer', icon: '📈', theme: { primary: '#D97706', secondary: '#451A03', accent: '#FCD34D' } },
  { name: 'Social Media Manager', slug: 'social-media-manager', icon: '📣', theme: { primary: '#C026D3', secondary: '#4A044E', accent: '#F0ABFC' } },
  { name: 'Other Professionals', slug: 'other-professionals', icon: '✦', theme: { primary: '#475569', secondary: '#0F172A', accent: '#CBD5E1' } }
].map(category => ({
  ...category,
  description: `JEXLYT ${category.name.toLowerCase()} professionals`,
  isActive: true
}));
