import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const navbarScript = readFileSync(new URL('../js/navbar-v5.js', import.meta.url), 'utf8');
const mainStyles = readFileSync(new URL('../css/main.css', import.meta.url), 'utf8');
const homeStyles = readFileSync(new URL('../index.css', import.meta.url), 'utf8');
const themeStyles = readFileSync(new URL('../css/neon-theme.css', import.meta.url), 'utf8');

test('search bar uses a real submit button and stays aligned on the right', () => {
  assert.match(navbarScript, /id="globalSearchSubmit"/);
  assert.match(navbarScript, /globalSearchSubmit\.addEventListener\('click'/);
  assert.match(mainStyles, /\.search-wrap\s*\{[^}]*margin:\s*0 12px 0 auto;/);
  assert.match(mainStyles, /\.search-submit\s*\{[^}]*right:\s*5px;/);
  assert.match(mainStyles, /\.search-submit\s*\{[^}]*top:\s*3px;/);
  const submitStyles = mainStyles.match(/\.search-submit\s*\{([\s\S]*?)\n\}/)?.[1] || '';
  assert.match(submitStyles, /transition:\s*none;/);
  assert.match(homeStyles, /\.home-landing \.search-wrap\s*\{[^}]*margin:\s*0 12px 0 auto;/);
  assert.match(homeStyles, /body\.home-landing #globalSearchSubmit\s*\{[^}]*top:\s*3px !important;[^}]*transform:\s*none !important;[^}]*transition:\s*none !important;/);
});

test('mobile search opens a full-width header field and can be dismissed', () => {
  assert.match(navbarScript, /setGlobalSearchOpen\(true\)/);
  assert.match(navbarScript, /mobileSearchQuery\.matches && topNav\.classList\.contains\('mobile-search-open'\)/);
  assert.match(navbarScript, /document\.body\.classList\.toggle\('mobile-search-active', mobileOpen\)/);
  assert.match(navbarScript, /globalSearch\.style\.setProperty\('background', '#fff', 'important'\)/);
  assert.match(navbarScript, /link\.href = `\$\{root\}\$\{match\.href/);
  assert.match(navbarScript, /globalSearch\.focus\(\)/);
  const expandedSearch = themeStyles.match(/body \.top-nav\.mobile-search-open \.home-nav-actions \.search-wrap,[\s\S]*?\{([^}]+)\}/)?.[1] || '';
  const expandedInput = themeStyles.match(/body \.top-nav\.mobile-search-open \.home-nav-actions \.search-wrap > input,[\s\S]*?\{([^}]+)\}/)?.[1] || '';
  assert.match(expandedSearch, /left:\s*8px !important;/);
  assert.match(expandedSearch, /right:\s*8px !important;/);
  assert.match(themeStyles, /body \.top-nav \.home-nav-actions \.search-wrap > input,[\s\S]*?display:\s*none !important;/);
  assert.match(expandedInput, /font-size:\s*16px !important;/);
  assert.match(themeStyles, /body \.top-nav\.mobile-search-open > :not\(\.nav-actions\),[\s\S]*?visibility:\s*hidden !important;/);
  assert.match(themeStyles, /body\.mobile-search-active \.site-contact-bar\s*\{[^}]*visibility:\s*hidden !important;/);
  assert.match(themeStyles, /body nav\.top-nav\.mobile-search-open \.home-nav-actions \.search-wrap > input#globalSearch\s*\{[^}]*background:\s*#FFFFFF !important;[^}]*color:\s*#111827 !important;/);
});

test('opening public search keeps only the logo and expanded search box in a blurred header', () => {
  assert.match(navbarScript, /topNav\.classList\.toggle\('search-open', isPublicSite && searchOpen\)/);
  assert.match(navbarScript, /document\.body\.classList\.toggle\('global-search-active', isPublicSite && searchOpen\)/);
  assert.match(navbarScript, /topNav\.classList\.contains\('search-open'\)/);
  assert.match(themeStyles, /body\.public-site nav\.top-nav\.search-open > :not\(\.logo\):not\(\.nav-actions\),[\s\S]*?display:\s*none !important;/);
  assert.match(themeStyles, /body\.public-site nav\.top-nav\.search-open \.home-nav-actions \.search-wrap > input#globalSearch\s*\{[^}]*width:\s*100% !important;[^}]*height:\s*100% !important;/);
  assert.match(themeStyles, /body\.public-site\.global-search-active \.nav-search-backdrop\s*\{[^}]*backdrop-filter:\s*blur\(14px\) saturate\(125%\) !important;/);
  assert.match(themeStyles, /body\.public-site nav\.top-nav\.search-open #globalSearchPanel\s*\{[^}]*backdrop-filter:\s*blur\(30px\) saturate\(160%\) !important;/);
});

test('quick search results show only service names', () => {
  const resultMarkup = navbarScript.slice(navbarScript.indexOf('const addSearchResult'), navbarScript.indexOf('function renderGlobalSearch'));
  assert.match(resultMarkup, /title\.className = 'nav-search-result-title'/);
  assert.match(resultMarkup, /link\.append\(title\)/);
  assert.doesNotMatch(resultMarkup, /category|description|nav-search-result-icon|nav-search-result-arrow/);
  assert.match(themeStyles, /body\.public-site nav\.top-nav\.search-open #globalSearchResults \.nav-search-result-title/);
  assert.match(themeStyles, /body\.public-site nav\.top-nav\.search-open #globalSearchResults \.nav-search-result-title\s*\{[^}]*background:\s*transparent !important;/);
  assert.match(themeStyles, /body\.public-site nav\.top-nav\.search-open #globalSearchPanel ::selection\s*\{[^}]*background:\s*#3157E8;[^}]*color:\s*#FFFFFF;/);
});

test('service search keeps navigation and public contact details stable', () => {
  assert.match(navbarScript, /const contactMessageMarkup = isPublicSite\s*\?\s*''/);
  assert.match(navbarScript, /site-contact-phone/);
  assert.match(navbarScript, /site-contact-email/);
  assert.doesNotMatch(navbarScript, /const searchPages\s*=/);
  assert.doesNotMatch(navbarScript, /link\.addEventListener\('click', closeGlobalSearch\)/);
  assert.match(themeStyles, /body\.public-site \.site-contact-bar\s*\{[^}]*background:\s*transparent/);
  assert.match(themeStyles, /body\.public-site:not\(\.home-landing\) \.top-nav\s*\{[^}]*top:\s*42px !important/);
  assert.match(themeStyles, /body\.public-site nav\.top-nav \.top-nav-links\.nav-links > li > a:is\(\.active, :hover, :focus-visible\)\s*\{[^}]*border-radius:\s*999px !important/);
  assert.match(themeStyles, /@media \(min-width: 769px\)[\s\S]*?\.search-wrap > \.search-icon\s*\{[^}]*display:\s*none !important/);
  assert.match(themeStyles, /body nav\.top-nav:not\(\.mobile-search-open\)\s*\{[^}]*background:\s*rgba\(16, 20, 66, \.94\) !important;/);
  assert.match(themeStyles, /body nav\.top-nav #globalSearchPanel\s*\{[^}]*background:\s*linear-gradient\(135deg, rgba\(12, 21, 62, \.98\)/);
  assert.match(themeStyles, /body nav\.top-nav #globalSearchResults \.nav-search-result-copy strong\s*\{[^}]*color:\s*#FFFFFF !important;/);
});

test('mobile menu toggle has a glass backdrop and the Services row stays transparent', () => {
  assert.doesNotMatch(themeStyles, /body\.public-site :is\(header, nav, \[class\*="nav"\]/);
  assert.match(themeStyles, /body\.public-site \.top-nav-links\.nav-links > li\.nav-mega-item--services\s*\{[^}]*background:\s*transparent !important;[^}]*backdrop-filter:\s*none !important;/);
  assert.match(themeStyles, /@media \(max-width: 768px\)[\s\S]*?body\.public-site \.top-nav \.menu-toggle\s*\{[^}]*backdrop-filter:\s*blur\(16px\) saturate\(150%\) !important;/);
  assert.match(themeStyles, /@media \(max-width: 768px\)[\s\S]*?body\.public-site nav\.top-nav\.menu-open > \.top-nav-links\.nav-links\s*\{[^}]*background:\s*rgba\(3, 6, 16, \.92\) !important;[^}]*backdrop-filter:\s*blur\(22px\) saturate\(140%\) !important;/);
});

test('navbar links use accessible Cloudflare-hosted Font Awesome icons', () => {
  const navbarScript = readFileSync(new URL('../js/navbar-v5.js', import.meta.url), 'utf8');
  const mainStyles = readFileSync(new URL('../css/main.css', import.meta.url), 'utf8');

  assert.match(navbarScript, /fa-solid fa-house/);
  assert.match(navbarScript, /fa-solid fa-circle-info nav-menu-icon/);
  assert.match(navbarScript, /fa-solid fa-diagram-project nav-menu-icon/);
  assert.match(navbarScript, /fa-solid fa-user-plus/);
  assert.match(mainStyles, /\.top-nav-links a i,[\s\S]*?\.nav-links a i/);
  assert.match(mainStyles, /:is\(\.fa-solid, \.fa-brands, \.fa-regular\)\s*\{[^}]*display:\s*inline-flex !important;/);
  assert.match(mainStyles, /@media \(max-width: 768px\)[\s\S]*?\.top-nav-links a\s*\{[^}]*flex-direction:\s*column;/);
  assert.match(mainStyles, /@media \(max-width: 480px\)[\s\S]*?home-nav-signin i\s*\{[^}]*display:\s*none !important;/);
});
