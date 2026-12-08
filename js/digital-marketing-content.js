export const DIGITAL_MARKETING_CONTENT = {
  planDetails: [
    {
      name: 'Who Each Plan Suits',
      tiers: {
        basic: ['Startups, small businesses, local shops, and new brands.'],
        standard: ['Growing businesses, online stores, educational institutions, and professional brands.'],
        premium: ['Established businesses, e-commerce brands, educational institutions, and companies needing comprehensive digital marketing.']
      }
    },
    {
      name: 'Social Media Marketing',
      tiers: {
        basic: [
          'Manage 2 social media platforms.',
          '8 social media posts and 4 stories per month.',
          'Basic graphic design, caption writing, and hashtag research.',
          'Profile optimization and basic audience engagement.'
        ],
        standard: [
          'Manage 3 social media platforms.',
          '12 posts, 8 stories, and 4 reels per month.',
          'Professional graphic design and caption and hashtag optimization.',
          'Profile optimization, audience engagement, competitor analysis, and growth strategy.'
        ],
        premium: [
          'Manage 4 social media platforms.',
          '20 posts, 12 stories, and 8 reels per month.',
          'Premium graphic design and professional video editing.',
          'Advanced content strategy, competitor research, audience engagement, and brand awareness campaigns.'
        ]
      }
    },
    {
      name: 'Search Engine Optimization (SEO)',
      tiers: {
        basic: [
          'Basic SEO audit and keyword research.',
          'Meta title and description optimization.',
          'Image alt text and basic on-page SEO.',
          'Sitemap submission assistance and robots.txt configuration check.'
        ],
        standard: [
          'Complete SEO audit and advanced keyword research.',
          'On-page SEO, meta tags, image SEO, and internal linking recommendations.',
          'Technical SEO health check, sitemap and robots.txt configuration, and basic schema markup.',
          'Google Search Console monitoring and a monthly SEO performance report.'
        ],
        premium: [
          'Comprehensive SEO audit, advanced keyword research, and competitor SEO analysis.',
          'On-page SEO, internal linking, image SEO, and schema markup implementation.',
          'Technical SEO monitoring, sitemap and robots.txt optimization, and broken link monitoring.',
          'Google Search Console monitoring and content SEO recommendations.'
        ]
      }
    },
    {
      name: 'Meta Advertising',
      tiers: {
        basic: ['Paid advertisement management is not included in this plan.'],
        standard: [
          'Meta Business Suite setup assistance.',
          'Facebook and Instagram campaign setup.',
          'Basic audience targeting and campaign monitoring.',
          'Basic ad creative design and a monthly ad performance report.'
        ],
        premium: [
          'Meta Business Manager setup assistance.',
          'Facebook and Instagram lead generation, traffic, brand awareness, and conversion campaigns.',
          'Custom audience creation, retargeting, audience research, and campaign optimization.',
          'Ad creative design, performance analytics, and ongoing campaign recommendations.'
        ]
      }
    },
    {
      name: 'Google Advertising',
      tiers: {
        basic: ['Paid advertisement management is not included in this plan.'],
        standard: [
          'Google Ads account setup assistance.',
          'One active Google Search Ads campaign at a time.',
          'Keyword targeting and ad copy creation.',
          'Basic conversion tracking assistance and campaign performance monitoring.'
        ],
        premium: [
          'Google Ads account setup and management.',
          'Search, Display, and YouTube advertising campaigns.',
          'Keyword research, negative keyword optimization, and audience targeting.',
          'Remarketing, conversion tracking, ad copywriting, optimization, and monthly reporting.'
        ]
      }
    },
    {
      name: 'Content Marketing',
      tiers: {
        basic: [
          'Basic content strategy and monthly content calendar.',
          'Promotional post ideas.',
          'Basic brand content planning.'
        ],
        standard: [
          'Monthly content calendar and promotional campaign planning.',
          'Brand awareness content and marketing copywriting.',
          'Social media content strategy.'
        ],
        premium: [
          'Advanced content strategy and monthly content calendar.',
          'Promotional campaign planning, blog content planning, and brand storytelling.',
          'Marketing copywriting and reels and short-video content planning.',
          'Content performance analysis.'
        ]
      }
    },
    {
      name: 'Analytics & Reporting',
      tiers: {
        basic: [
          'Basic social media performance tracking.',
          'Monthly performance summary.',
          'Audience insights.'
        ],
        standard: [
          'Google Analytics 4 setup assistance and Google Search Console monitoring.',
          'Social media analytics and monthly marketing performance report.',
          'Competitor performance analysis.'
        ],
        premium: [
          'Google Analytics 4 and Google Search Console monitoring.',
          'Conversion tracking and Google Tag Manager setup assistance.',
          'Campaign performance analysis and landing page recommendations.',
          'Detailed monthly report and marketing strategy improvements.'
        ]
      }
    },
    {
      name: 'Influencer Marketing',
      tiers: {
        basic: ['Influencer marketing is not included; it can be scoped separately.'],
        standard: ['Influencer marketing is not included; it can be scoped separately.'],
        premium: [
          'Influencer research and shortlisting.',
          'Influencer collaboration planning and campaign coordination.',
          'Brand promotion strategy and performance tracking.',
          'Influencer fees and collaboration payments are separate.'
        ]
      }
    },
    {
      name: 'Customer Support',
      tiers: {
        basic: [
          'Standard email support.',
          'Monthly marketing consultation, up to 2 hours per month.'
        ],
        standard: [
          'Priority email and WhatsApp support.',
          'Marketing consultation and campaign improvement suggestions.'
        ],
        premium: [
          'Priority WhatsApp support and a dedicated marketing coordinator.',
          'Monthly strategy meeting and campaign performance consultation.',
          'Priority issue handling.'
        ]
      }
    },
    {
      name: 'Monthly Limits & Exclusions',
      tiers: {
        basic: [
          '2 social platforms, 8 posts, and 4 stories per month.',
          'No paid advertising management or professional video production.',
          'No advanced SEO campaigns.'
        ],
        standard: [
          '3 social platforms, 12 posts, 8 stories, and 4 reels per month.',
          'Up to 1 active Meta Ads campaign and 1 active Google Ads campaign at a time.',
          'Advertising budgets are separate. Professional photography and video shoots are excluded.'
        ],
        premium: [
          '4 social platforms, 20 posts, 12 stories, and 8 reels per month.',
          'Up to 2 active Google Ads campaigns and 2 active Meta Ads campaigns.',
          'Advertising and influencer fees are separate.',
          'Website development, major landing page redesign, and professional video shoots are excluded.'
        ]
      }
    }
  ],
  comparison: [
    { feature: 'Social media platforms', values: ['2', '3', '4'] },
    { feature: 'Posts per month', values: ['8', '12', '20'] },
    { feature: 'Stories per month', values: ['4', '8', '12'] },
    { feature: 'Reels per month', values: ['—', '4', '8'] },
    { feature: 'Graphic design', values: ['Basic', 'Professional', 'Premium'] },
    { feature: 'Content strategy', values: ['Basic', 'Advanced', 'Advanced'] },
    { feature: 'SEO', values: ['Basic', 'Standard', 'Advanced'] },
    { feature: 'Google Ads', values: ['—', 'Basic Search campaign', 'Search, Display & YouTube'] },
    { feature: 'Meta Ads', values: ['—', 'Basic campaign', 'Advanced campaigns'] },
    { feature: 'Retargeting', values: ['—', '—', 'Included'] },
    { feature: 'Conversion tracking', values: ['—', 'Basic assistance', 'Advanced'] },
    { feature: 'Influencer marketing', values: ['—', '—', 'Included'] },
    { feature: 'Competitor analysis', values: ['—', 'Included', 'Included'] },
    { feature: 'Monthly reports', values: ['Basic', 'Included', 'Detailed'] },
    { feature: 'Support', values: ['Standard', 'Priority', 'Dedicated'] },
    { feature: 'Monthly price', values: ['₹1,999', '₹4,999', '₹9,999'] },
    { feature: 'Annual price', values: ['₹19,999', '₹49,999', '₹99,999'] }
  ],
  individualServices: [
    {
      category: 'Social Media Marketing (SMM)',
      items: [
        { name: 'Social Media Account Setup', price: 499 },
        { name: 'Instagram Profile Optimization', price: 299 },
        { name: 'Facebook Page Optimization', price: 299 },
        { name: 'LinkedIn Profile Optimization', price: 499 },
        { name: 'Social Media Post Design', price: 199 },
        { name: 'Instagram Story Design', price: 99 },
        { name: 'Social Media Banner Design', price: 299 },
        { name: 'Instagram Reel Editing', price: 299 },
        { name: 'Social Media Content Calendar', price: 499 },
        { name: 'Social Media Account Management', price: 1499, billing: 'monthly' },
        { name: 'Social Media Growth Strategy', price: 799 },
        { name: 'Competitor Analysis', price: 499 }
      ]
    },
    {
      category: 'Search Engine Optimization (SEO)',
      items: [
        { name: 'Basic SEO Audit', price: 499 },
        { name: 'Advanced SEO Audit', price: 1499 },
        { name: 'Keyword Research', price: 499 },
        { name: 'On-Page SEO', price: 999 },
        { name: 'Off-Page SEO Strategy', price: 999 },
        { name: 'Technical SEO Audit', price: 799 },
        { name: 'Image SEO Optimization', price: 499 },
        { name: 'Meta Tags Optimization', price: 499 },
        { name: 'Sitemap Setup', price: 299 },
        { name: 'Robots.txt Setup', price: 299 },
        { name: 'Schema Markup Implementation', price: 799 },
        { name: 'Google Search Console Setup', price: 499 },
        { name: 'Monthly SEO Management', price: 2499, billing: 'monthly', from: true }
      ]
    },
    {
      category: 'Google Ads Management',
      items: [
        { name: 'Google Ads Account Setup', price: 999 },
        { name: 'Google Search Ads Setup', price: 1499 },
        { name: 'Google Display Ads Setup', price: 1499 },
        { name: 'YouTube Ads Setup', price: 1499 },
        { name: 'Google Shopping Ads Setup', price: 1999 },
        { name: 'Keyword Research', price: 499 },
        { name: 'Ad Copywriting', price: 499 },
        { name: 'Conversion Tracking Setup', price: 999 },
        { name: 'Remarketing Campaign Setup', price: 1499 },
        { name: 'Google Ads Optimization', price: 999 },
        { name: 'Monthly Google Ads Management', price: 2499, billing: 'monthly', from: true }
      ]
    },
    {
      category: 'Meta Ads Management',
      items: [
        { name: 'Meta Business Account Setup', price: 799 },
        { name: 'Facebook Ads Setup', price: 999 },
        { name: 'Instagram Ads Setup', price: 999 },
        { name: 'Meta Ads Campaign Setup', price: 1499 },
        { name: 'Lead Generation Campaign', price: 1499 },
        { name: 'Website Traffic Campaign', price: 1499 },
        { name: 'Brand Awareness Campaign', price: 999 },
        { name: 'Custom Audience Setup', price: 799 },
        { name: 'Retargeting Campaign Setup', price: 1499 },
        { name: 'Ad Creative Design', price: 499 },
        { name: 'Meta Pixel Setup', price: 999 },
        { name: 'Monthly Meta Ads Management', price: 2499, billing: 'monthly', from: true }
      ]
    },
    {
      category: 'YouTube Marketing',
      items: [
        { name: 'YouTube Channel Setup', price: 499 },
        { name: 'Channel Branding', price: 799 },
        { name: 'Thumbnail Design', price: 149 },
        { name: 'Video SEO Optimization', price: 499 },
        { name: 'Title & Description Optimization', price: 299 },
        { name: 'YouTube Channel Management', price: 1499, billing: 'monthly' },
        { name: 'YouTube Ads Campaign', price: 1499 },
        { name: 'YouTube Growth Strategy', price: 799 }
      ]
    },
    {
      category: 'Content Marketing',
      items: [
        { name: 'Content Strategy', price: 799 },
        { name: 'Content Calendar', price: 499 },
        { name: 'Social Media Caption Writing', price: 99 },
        { name: 'Blog Writing', price: 499 },
        { name: 'Promotional Content Writing', price: 299 },
        { name: 'Brand Storytelling', price: 499 },
        { name: 'Marketing Copywriting', price: 499 },
        { name: 'Content Performance Analysis', price: 499 }
      ]
    },
    {
      category: 'Influencer Marketing',
      items: [
        { name: 'Influencer Research', price: 499 },
        { name: 'Influencer Shortlisting', price: 499 },
        { name: 'Influencer Collaboration Strategy', price: 799 },
        { name: 'Influencer Campaign Management', price: 1499 },
        { name: 'Influencer Performance Report', price: 499 },
        { name: 'Brand Promotion Campaign', price: 1999 }
      ]
    },
    {
      category: 'Analytics & Advertising Support',
      items: [
        { name: 'Google Analytics Setup', price: 799 },
        { name: 'Conversion Tracking Setup', price: 999 },
        { name: 'Retargeting Campaign Setup', price: 1499 },
        { name: 'Monthly Ads Management', price: 2499, billing: 'monthly', from: true }
      ]
    }
  ],
  recommendedCategories: [
    ['Social Media Marketing', 'Instagram, Facebook, and LinkedIn presence and campaigns.'],
    ['Search Engine Optimization (SEO)', 'On-page, off-page, and technical SEO.'],
    ['Google Ads Management', 'Search engine marketing through Search, Display, and Shopping campaigns.'],
    ['Meta Ads Management', 'Facebook and Instagram paid campaigns.'],
    ['YouTube Marketing & Advertising', 'Channel growth, video optimization, and ads.'],
    ['Content Marketing', 'Reels, posts, blogs, and campaigns.'],
    ['Influencer Marketing', 'Influencer collaboration and brand promotion.'],
    ['Email Marketing', 'Campaign planning and audience communication; scope quoted separately.'],
    ['WhatsApp Business Marketing', 'Business messaging and customer engagement; scope quoted separately.'],
    ['Analytics & Performance Tracking', 'Analytics, conversion tracking, and reporting.'],
    ['Lead Generation Campaigns', 'Campaigns designed to attract qualified enquiries.'],
    ['Brand Awareness Campaigns', 'Campaigns that improve reach and brand visibility.']
  ],
  platforms: [
    ['Google', 'Search and Display Ads'],
    ['YouTube', 'Video advertising'],
    ['Facebook', 'Social media and paid advertising'],
    ['Instagram', 'Social media and paid advertising'],
    ['LinkedIn', 'Professional and B2B marketing'],
    ['Pinterest', 'Content promotion'],
    ['X (Twitter)', 'Brand promotion'],
    ['WhatsApp Business', 'Customer engagement and marketing']
  ],
  tools: [
    ['Google Ads', 'Paid advertising'],
    ['Meta Ads Manager', 'Facebook and Instagram advertising'],
    ['Google Analytics 4', 'Website analytics'],
    ['Google Search Console', 'SEO monitoring'],
    ['Google Tag Manager', 'Conversion tracking'],
    ['Canva', 'Graphic design'],
    ['CapCut', 'Video editing'],
    ['Buffer', 'Social media scheduling'],
    ['Google Keyword Planner', 'Keyword research']
  ],
  additionalCharges: [
    { name: 'Extra Social Media Post', price: 199 },
    { name: 'Extra Story Design', price: 99 },
    { name: 'Extra Reel Editing', price: 399 },
    { name: 'Extra Social Media Platform', price: 499, billing: 'monthly' },
    { name: 'Extra Ad Campaign Setup', price: 999, from: true },
    { name: 'Extra Blog Article', price: 499 },
    { name: 'Additional SEO Work', price: 499, from: true },
    { name: 'Additional Marketing Consultation', price: 499 },
    { name: 'Influencer Collaboration', price: 1499, from: true }
  ],
  adSpendExample: {
    managementFee: 2499,
    platformBudget: 5000,
    platform: 'Meta'
  },
  terms: [
    'All packages are billed monthly. Annual options are shown separately.',
    'Advertising budgets are not included in package prices.',
    'Clients pay advertising platforms directly whenever possible.',
    'Domain, hosting, and third-party subscriptions are charged separately.',
    'Clients must provide the required account access and brand assets.',
    'Content requires client approval before publishing.',
    'Unused monthly deliverables do not carry forward.',
    'Additional revisions and work are chargeable.',
    'Influencer fees and collaboration costs are excluded.',
    'Professional photography and video shoots are excluded.',
    'SEO rankings, followers, leads, sales, and advertising results are not guaranteed.',
    'Advertising campaigns are subject to platform approval.',
    'Delays in client approval may affect campaign schedules.',
    'Work outside the selected package requires client approval.'
  ]
};
