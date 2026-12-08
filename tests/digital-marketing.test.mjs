import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DIGITAL_MARKETING_CONTENT } from '../js/digital-marketing-content.js';

const catalog = JSON.parse(readFileSync(new URL('../pricing-catalog.json', import.meta.url), 'utf8'));
const marketing = catalog.services.find(service => service.id === 'marketing');

test('publishes the three digital marketing monthly and annual package prices', () => {
  assert.ok(marketing);
  assert.equal(marketing.price, 1999);
  assert.ok(marketing.overview.startsWith('Grow Your Brand. Reach Your Audience. Build Your Business.'));
  assert.deepEqual(
    ['basic', 'standard', 'premium'].map(id => marketing.packages[id].price),
    [1999, 4999, 9999]
  );
  assert.deepEqual(
    ['basic', 'standard', 'premium'].map(id => marketing.packages[id].annualPrice),
    [19999, 49999, 99999]
  );
  assert.deepEqual(
    ['basic', 'standard', 'premium'].map(id => marketing.packages[id].name),
    ['Basic', 'Premium', 'Advanced']
  );
});

test('includes the requested marketing plan scope and individual service categories', () => {
  assert.ok(DIGITAL_MARKETING_CONTENT.planDetails.some(section => section.name === 'Influencer Marketing'));
  assert.ok(DIGITAL_MARKETING_CONTENT.planDetails.some(section => section.name === 'Who Each Plan Suits'));
  assert.ok(DIGITAL_MARKETING_CONTENT.planDetails.some(section => section.name === 'Monthly Limits & Exclusions'));
  assert.deepEqual(
    DIGITAL_MARKETING_CONTENT.individualServices.map(group => group.category),
    [
      'Social Media Marketing (SMM)',
      'Search Engine Optimization (SEO)',
      'Google Ads Management',
      'Meta Ads Management',
      'YouTube Marketing',
      'Content Marketing',
      'Influencer Marketing',
      'Analytics & Advertising Support'
    ]
  );
  assert.equal(DIGITAL_MARKETING_CONTENT.comparison.length, 17);
  assert.equal(DIGITAL_MARKETING_CONTENT.recommendedCategories.length, 12);
  assert.equal(DIGITAL_MARKETING_CONTENT.terms.length, 14);
  assert.deepEqual(
    [DIGITAL_MARKETING_CONTENT.adSpendExample.managementFee, DIGITAL_MARKETING_CONTENT.adSpendExample.platformBudget],
    [2499, 5000]
  );
});

test('renders digital marketing detail and annual billing on the existing service page', () => {
  const page = readFileSync(new URL('../pages/service-pricing.html', import.meta.url), 'utf8');
  assert.match(page, /id="marketingDetails"/);
  assert.match(page, /id="billingPeriodField"/);
  assert.match(page, /id="packageBillingToggle"/);
  assert.match(page, /searchInput\.id = 'marketingServiceSearch'/);
  assert.match(page, /digital-marketing-content\.js/);
});

test('gives new visitors clear marketing paths and a low-pressure quote flow', () => {
  const page = readFileSync(new URL('../pages/service-pricing.html', import.meta.url), 'utf8');
  assert.match(page, /id="marketingStartHere"/);
  assert.match(page, /href="#packagesHeading"/);
  assert.match(page, /href="#marketingServiceSearch"/);
  assert.match(page, /href="#builder"/);
  assert.match(page, /id="marketingRequestHelp"/);
  assert.match(page, /No payment is taken when you send a request/);
  assert.match(page, /Only your main service and contact details are required/);
});

test('uses the requested colors in the shared site theme', () => {
  const mainCss = readFileSync(new URL('../css/main.css', import.meta.url), 'utf8');
  const themeCss = readFileSync(new URL('../css/neon-theme.css', import.meta.url), 'utf8');
  assert.match(mainCss, /--primary-bg:\s*#FFFFFF/i);
  assert.match(mainCss, /--secondary-bg:\s*#F4F3FF/i);
  assert.match(mainCss, /--primary-blue:\s*#3157E8/i);
  assert.match(mainCss, /--primary-purple:\s*#7952E8/i);
  assert.match(mainCss, /--secondary-purple:\s*#7952E8/i);
  assert.match(mainCss, /--electric-blue:\s*#38BDF8/i);
  assert.match(mainCss, /--text-primary:\s*#172554/i);
  assert.match(mainCss, /--text-secondary:\s*#64748B/i);
  assert.match(themeCss, /--secondary-bg:\s*#F4F3FF/i);
  assert.match(themeCss, /--primary-blue:\s*#3157E8/i);
  assert.match(themeCss, /--accent-lavender:\s*#7952E8/i);
  assert.match(themeCss, /--secondary-blue:\s*#38BDF8/i);
  assert.match(themeCss, /backdrop-filter:\s*blur\(18px\)\s*saturate\(145%\)\s*!important/i);
  assert.match(themeCss, /body\.home-landing #home \.hero-btns\s*\{\s*background:\s*transparent !important/i);
});

test('keeps global surfaces dark and interactive hover text readable', () => {
  const themeCss = readFileSync(new URL('../css/neon-theme.css', import.meta.url), 'utf8');
  const developmentCss = readFileSync(new URL('../css/development-services.css', import.meta.url), 'utf8');
  assert.ok(themeCss.includes('--site-dark-background:'));
  assert.ok(themeCss.includes('linear-gradient(135deg, rgba(121, 82, 232, .3), rgba(49, 87, 232, .24) 54%, rgba(8, 17, 50, .72))'));
  assert.match(themeCss, /body\.home-landing #about\s*\{/);
  assert.match(themeCss, /body\.home-landing \.page-body > section\.studio-proof\s*\{/);
  assert.match(themeCss, /body\.home-landing #contact \.btn-outline:hover/);
  assert.match(themeCss, /body\.home-landing #about \.about-highlight h3,[\s\S]*?color:\s*#FFFFFF !important;/);
  assert.match(themeCss, /body\.home-landing #about \.featured-project-tags\s*\{\s*background:\s*transparent !important;/);
  assert.match(themeCss, /body\.home-landing #contact \.info-label\s*\{\s*color:\s*#FFFFFF !important;/);
  assert.match(themeCss, /body\.home-landing #home \.hero-slide-count span:first-child\s*\{\s*color:\s*#7DD3FC !important;/);
  assert.match(themeCss, /body\.home-landing :is\(\.project-planner-teaser, #join, #contact\) :is\(\.section-label, \.section-sub\),[\s\S]*?#CBD5F5 !important;/);
  assert.match(themeCss, /body\.home-landing footer \.foot-copy,[\s\S]*?color:\s*#CBD5F5 !important;/);
  assert.match(themeCss, /body \.top-nav \.nav-search-panel\s*\{[\s\S]*?background:\s*linear-gradient\(135deg, rgba\(12, 21, 62, \.98\)/);
  assert.match(themeCss, /body \.top-nav \.nav-search-result-copy strong\s*\{\s*color:\s*#FFFFFF !important;/);
  assert.match(themeCss, /body \.top-nav :is\(\.nav-search-result-copy, \.nav-search-result-copy > \*, \.nav-search-result-arrow\)\s*\{\s*background:\s*transparent !important;/);
  assert.match(themeCss, /body \.top-nav \.nav-search-status\s*\{\s*border-color:\s*transparent !important;\s*background:\s*transparent !important;/);
  assert.match(themeCss, /body \.join-page \.join-heading\s*\{\s*border:\s*0 !important;\s*background:\s*transparent !important;/);
  assert.match(themeCss, /body\.signin-page \.stats\s*\{[\s\S]*?background:\s*linear-gradient\(135deg, rgba\(121, 82, 232, \.24\)/);
  assert.match(themeCss, /body\.signin-page \.google\s*\{[\s\S]*?background:\s*rgba\(7, 16, 48, \.72\) !important;/);
  assert.match(themeCss, /body\.signin-page \.page \.left \.badge\s*\{[\s\S]*?background:\s*rgba\(49, 87, 232, \.22\) !important;/);
  assert.match(themeCss, /body\.signin-page \.page \.right \.google\s*\{\s*border-color:[\s\S]*?background:\s*rgba\(7, 16, 48, \.72\) !important;/);
  assert.match(themeCss, /body\.signin-page \.page \.right \.submit\s*\{\s*height:\s*56px !important;\s*min-height:\s*56px !important;/);
  assert.match(themeCss, /body\.signin-page \.page \.right \.form-box\s*\{[^}]*box-sizing:\s*border-box;[^}]*padding:\s*clamp\(20px, 4vw, 32px\) !important;/);
  assert.match(themeCss, /body\.signin-page \.page \.right \.form-foot a\[href="client-register\.html"\]\s*\{/);
  assert.match(themeCss, /body\.client-signup-page \.register-signin-prompt #clientSignInLink\s*\{\s*display:\s*inline-flex;\s*min-height:\s*48px;/);
  const clientRegisterPage = readFileSync(new URL('../pages/client-register.html', import.meta.url), 'utf8');
  assert.match(clientRegisterPage, /class="register-signin-prompt"[\s\S]*?data-client-sign-in-link href="\.\/login\.html"/);
  assert.match(clientRegisterPage, /querySelectorAll\('\[data-client-sign-in-link\]'\)/);
  assert.match(themeCss, /body\.client-signup-page \.register-card\s*\{[^}]*box-sizing:\s*border-box;[^}]*padding:\s*clamp\(20px, 4vw, 32px\);/);
  assert.match(themeCss, /body a:not\(\.development-button\)[^\n]*:hover,\s*body a:not\(\.development-button\)[^\n]*:focus-visible\s*\{\s*color:\s*#FFFFFF !important;/);
  assert.ok(themeCss.includes('background: rgba(49, 87, 232, .42) !important;'));
  assert.match(developmentCss, /body \.development-page \.development-service,/);
  assert.match(developmentCss, /body \.development-page \.development-inquiry-form :is\(input, select, textarea\)/);
  assert.match(developmentCss, /body \.development-page \.development-inquiry-form \.inquiry-estimate\s*\{\s*color:\s*#E2E8FF !important;\s*-webkit-text-fill-color:\s*#E2E8FF !important;/);
  assert.match(developmentCss, /body \.development-page \.inquiry-status\s*\{\s*border-color:\s*transparent !important;\s*background:\s*transparent !important;/);
});

test('keeps service detail cards readable over the dark page background', () => {
  const pricingCss = readFileSync(new URL('../pages/service-pricing.html', import.meta.url), 'utf8');
  assert.match(pricingCss, /body \.pricing-page #serviceDetails\.detail-columns\s*\{[\s\S]*?background:\s*transparent !important;[\s\S]*?background-color:\s*transparent !important;/);
  assert.match(pricingCss, /body \.pricing-page \.detail-card li\s*\{\s*color:\s*#dce7ff !important;/);
});
