export const DEVELOPMENT_SERVICE_CATALOG = Object.freeze({
  website: {
    serviceId: 'website',
    title: 'Website Development',
    eyebrow: 'INFORMATIONAL & BUSINESS WEBSITES',
    headline: 'We build websites that build your business.',
    description: 'Clear, responsive websites for businesses, organizations and creators. Built to inform, build trust and bring the right people to your door.',
    itemDescription: 'Best for an online presence, business information and content. Complex backend functionality is not required.',
    icon: '🌐',
    route: 'website-development.html',
    otherRoute: 'full-stack-web-apps.html',
    otherTitle: 'Need a web application instead?',
    otherDescription: 'If your project needs accounts, dashboards, databases or complex workflows, explore Full-Stack Web Apps.',
    services: [
      { name: 'Personal Portfolio', prices: [2999, 5999, 9999] },
      { name: 'Landing Page', prices: [1999, 3999, 6999] },
      { name: 'Business Website', prices: [4999, 9999, 17999] },
      { name: 'Company Website', prices: [6999, 12999, 24999] },
      { name: 'Agency Website', prices: [5999, 11999, 19999] },
      { name: 'Startup Website', prices: [5999, 12999, 24999] },
      { name: 'School Website', prices: [6999, 12999, 24999] },
      { name: 'College Website', prices: [9999, 19999, 34999] },
      { name: 'Restaurant Website', prices: [4999, 9999, 17999] },
      { name: 'Blog Website', prices: [3999, 7999, 14999] }
    ],
    packages: [
      {
        name: 'Basic',
        price: '₹4,999',
        amount: 4999,
        scope: 'Up to 5 pages',
        features: ['Responsive design', 'Modern UI', 'Contact form', 'Basic SEO', 'Social media integration', '2 revisions']
      },
      {
        name: 'Premium',
        price: '₹9,999',
        amount: 9999,
        scope: 'Up to 10 pages',
        features: ['Premium UI/UX', 'Advanced animations', 'Responsive design', 'SEO optimization', 'Contact and inquiry forms', 'Google Maps integration', '3 revisions'],
        popular: true
      },
      {
        name: 'Advanced',
        price: '₹19,999',
        amount: 19999,
        scope: 'Up to 15 pages',
        features: ['Custom UI/UX', 'Advanced animations', 'Performance optimization', 'Advanced SEO', 'Custom sections', 'Third-party integrations', '3 revisions']
      }
    ],
    portfolio: [
      { label: 'COACHING INSTITUTE', title: 'Learn with confidence.', kind: 'website-preview--education' },
      { label: 'LOCAL RESTAURANT', title: 'A table worth gathering around.', kind: 'website-preview--restaurant' },
      { label: 'PERSONAL PORTFOLIO', title: 'A clearer view of your work.', kind: 'website-preview--portfolio' }
    ],
    example: {
      label: 'WEBSITE DEVELOPMENT EXAMPLE',
      title: 'A coaching institute website',
      description: 'An informational site with Home, About Us, Courses, Gallery and Contact pages. Visitors can learn about the institute and get in touch without needing student accounts or a learning database.'
    },
    differenceRows: [
      ['Main purpose', 'Online presence and information', 'Business functionality and workflows'],
      ['Frontend', 'Yes', 'Yes'],
      ['Backend', 'Optional', 'Yes'],
      ['Database', 'Optional', 'Yes'],
      ['Authentication', 'Usually not required', 'Commonly required'],
      ['Admin dashboard', 'Optional', 'Commonly required'],
      ['User management', 'Usually not required', 'Supported'],
      ['Complex business logic', 'No or minimal', 'Yes'],
      ['API integration', 'Optional', 'Common'],
      ['Typical project pricing', 'Relatively lower', 'Relatively higher']
    ]
  },
  webapp: {
    serviceId: 'webapp',
    title: 'Full-Stack Web Apps',
    eyebrow: 'BACKEND, DATA & BUSINESS LOGIC',
    headline: 'From ideas to powerful web applications.',
    description: 'Custom applications with connected frontend, backend and data—designed around the real workflows your customers and team need.',
    itemDescription: 'Best for products and workflows needing authentication, APIs, databases, dashboards or business logic. Final project quotes depend on scope.',
    icon: '⚡',
    route: 'full-stack-web-apps.html',
    otherRoute: 'website-development.html',
    otherTitle: 'Only need an informational website?',
    otherDescription: 'If visitors mainly need to learn about your business and contact you, Website Development may be a simpler fit.',
    services: [
      { name: 'Admin Dashboard', prices: [5999, 11999, 24999] },
      { name: 'Student Management System', prices: [9999, 19999, 39999] },
      { name: 'Employee Management System', prices: [9999, 19999, 34999] },
      { name: 'Inventory Management System', prices: [9999, 19999, 39999] },
      { name: 'Booking Management System', prices: [7999, 14999, 29999] },
      { name: 'CRM System', prices: [14999, 29999, 59999] },
      { name: 'Learning Management System', prices: [14999, 29999, 59999] },
      { name: 'Online Examination System', prices: [9999, 19999, 39999] },
      { name: 'Project Management System', prices: [14999, 29999, 59999] },
      { name: 'Custom Web Application', prices: [19999, 39999, 99999], priceSuffixes: ['', '', '+'] }
    ],
    packages: [
      {
        name: 'Basic',
        price: '₹9,999',
        amount: 9999,
        scope: 'Core workflows',
        features: ['Responsive frontend', 'Backend integration', 'Database setup', 'Basic authentication', 'Basic admin dashboard', 'CRUD operations', '2 revisions']
      },
      {
        name: 'Premium',
        price: '₹24,999',
        amount: 24999,
        scope: 'Connected application',
        features: ['Custom UI/UX', 'Advanced backend', 'Database integration', 'User authentication', 'Role-based access', 'Admin dashboard', 'API integration', 'Data management', '3 revisions'],
        popular: true
      },
      {
        name: 'Advanced',
        price: '₹49,999+',
        amount: 49999,
        scope: 'Custom application',
        features: ['Fully custom application', 'Advanced UI/UX', 'Scalable backend architecture', 'Advanced database design', 'Multi-role authentication', 'Advanced admin dashboard', 'Third-party integrations', 'Security implementation', 'Performance optimization', 'Testing and deployment', '3 revisions']
      }
    ],
    portfolio: [
      { label: 'OPERATIONS DASHBOARD', title: 'The whole workflow, in view.', kind: 'website-preview--dashboard' },
      { label: 'LEARNING PLATFORM', title: 'A better way to learn together.', kind: 'website-preview--learning' },
      { label: 'CUSTOM CRM', title: 'Turn relationships into momentum.', kind: 'website-preview--crm' }
    ],
    example: {
      label: 'FULL-STACK WEB APP EXAMPLE',
      title: 'A coaching institute learning app',
      description: 'Student sign-in, a teacher dashboard, online tests, automatic results, progress tracking, an admin panel and a database—this needs a full-stack web app, not only an informational website.'
    },
    differenceRows: [
      ['Main purpose', 'Online presence and information', 'Business functionality and workflows'],
      ['Frontend', 'Yes', 'Yes'],
      ['Backend', 'Optional', 'Yes'],
      ['Database', 'Optional', 'Yes'],
      ['Authentication', 'Usually not required', 'Commonly required'],
      ['Admin dashboard', 'Optional', 'Commonly required'],
      ['User management', 'Usually not required', 'Supported'],
      ['Complex business logic', 'No or minimal', 'Yes'],
      ['API integration', 'Optional', 'Common'],
      ['Typical project pricing', 'Relatively lower', 'Relatively higher']
    ]
  }
});
