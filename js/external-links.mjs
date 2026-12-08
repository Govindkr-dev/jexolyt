const PLATFORMS = [
  { domain: 'github.com', name: 'GitHub', slug: 'github' },
  { domain: 'figma.com', name: 'Figma', slug: 'figma' },
  { domain: 'behance.net', name: 'Behance', slug: 'behance' },
  { domain: 'dribbble.com', name: 'Dribbble', slug: 'dribbble' },
  { domain: 'youtube.com', name: 'YouTube', slug: 'youtube' },
  { domain: 'youtu.be', name: 'YouTube', slug: 'youtube' },
  { domain: 'linkedin.com', name: 'LinkedIn', slug: 'linkedin' },
  { domain: 'instagram.com', name: 'Instagram', slug: 'instagram' },
  { domain: 'facebook.com', name: 'Facebook', slug: 'facebook' },
  { domain: 'x.com', name: 'X', slug: 'x' },
  { domain: 'twitter.com', name: 'X', slug: 'x' },
  { domain: 'medium.com', name: 'Medium', slug: 'medium' },
  { domain: 'notion.so', name: 'Notion', slug: 'notion' },
  { domain: 'kaggle.com', name: 'Kaggle', slug: 'kaggle' },
  { domain: 'huggingface.co', name: 'Hugging Face', slug: 'huggingface' },
  { domain: 'vimeo.com', name: 'Vimeo', slug: 'vimeo' },
  { domain: 'play.google.com', name: 'Google Play', slug: 'google-play' },
  { domain: 'apps.apple.com', name: 'App Store', slug: 'app-store' }
];

export function parseExternalLink(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  let url;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if ((url.protocol !== 'http:' && url.protocol !== 'https:')
    || url.username || url.password) return null;

  const hostname = url.hostname.toLowerCase().replace(/^www\./, '');
  const platform = PLATFORMS.find(item =>
    hostname === item.domain || hostname.endsWith(`.${item.domain}`)
  );
  return {
    url: url.href,
    hostname,
    label: platform?.name || hostname,
    platform: platform?.slug || 'external'
  };
}
