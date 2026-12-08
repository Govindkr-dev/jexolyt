import { injectNavbar } from './navbar.js';
import { formatINR, submitPricingRequest } from './pricing-client.js';
import { DEVELOPMENT_SERVICE_CATALOG } from './development-service-catalog.js';

const category = document.body.dataset.developmentCategory;
const config = DEVELOPMENT_SERVICE_CATALOG[category];

if (!config) throw new Error(`Unknown development service category: ${category || '(empty)'}`);

injectNavbar('services');

const make = (tag, className = '', text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const tiers = ['Basic', 'Premium', 'Advanced'];
const pricesLabel = amount => formatINR(amount);

document.title = `${config.title} & Pricing | JEXOLYT`;
document.getElementById('developmentIcon').textContent = config.icon;
document.getElementById('developmentEyebrow').textContent = config.eyebrow;
document.getElementById('developmentTitle').textContent = config.headline;
document.getElementById('developmentDescription').textContent = config.description;
document.getElementById('serviceIntro').textContent = config.itemDescription;

const serviceList = document.getElementById('developmentServices');
config.services.forEach((service, serviceIndex) => {
  const item = make('details', 'development-service');
  const summary = make('summary', 'development-service-summary');
  const number = make('span', 'development-service-number', String(serviceIndex + 1).padStart(2, '0'));
  const name = make('span', 'development-service-name', service.name);
  const action = make('span', 'development-service-action', 'View prices');
  summary.append(number, name, action);

  const priceGrid = make('div', 'development-service-prices');
  service.prices.forEach((price, tierIndex) => {
    const priceCard = make('div', `development-price-card${tierIndex === 1 ? ' development-price-card--premium' : ''}`);
    priceCard.append(
      make('span', '', tiers[tierIndex]),
      make('strong', '', `${pricesLabel(price)}${service.priceSuffixes?.[tierIndex] || ''}`)
    );
    priceGrid.append(priceCard);
  });
  item.append(summary, priceGrid);
  serviceList.append(item);
});

const packageGrid = document.getElementById('developmentPackages');
config.packages.forEach(packageInfo => {
  const card = make('article', `development-package-card${packageInfo.popular ? ' development-package-card--popular' : ''}`);
  if (packageInfo.popular) card.append(make('span', 'development-package-badge', 'POPULAR'));
  card.append(make('span', 'development-package-scope', packageInfo.scope));
  card.append(make('h3', '', `${packageInfo.name} Package`));
  const price = make('p', 'development-package-price');
  price.append(document.createTextNode(`${packageInfo.price} `), make('small', '', 'starting at'));
  const features = make('ul', 'development-package-features');
  packageInfo.features.forEach(feature => features.append(make('li', '', feature)));
  const button = make('button', 'development-package-action', `Ask about ${packageInfo.name}`);
  button.type = 'button';
  button.dataset.packageTier = packageInfo.name;
  card.append(price, features, button);
  packageGrid.append(card);
});

const portfolioGrid = document.getElementById('developmentPortfolio');
config.portfolio.forEach((item, index) => {
  const card = make('article', 'development-portfolio-card');
  const art = make('div', `development-portfolio-art ${item.kind}`);
  const label = make('span', 'development-portfolio-label', item.label);
  const title = make('strong', 'development-portfolio-title', item.title);
  const marker = make('span', 'development-portfolio-number', `0${index + 1}`);
  art.append(label, title, marker);
  const caption = make('span', 'development-portfolio-caption', 'Illustrative concept');
  card.append(art, caption);
  portfolioGrid.append(card);
});

const example = config.example;
document.getElementById('exampleKicker').textContent = example.label;
document.getElementById('exampleTitle').textContent = example.title;
document.getElementById('exampleDescription').textContent = example.description;

const differenceRows = document.getElementById('developmentDifferenceRows');
config.differenceRows.forEach(([feature, websiteValue, appValue]) => {
  const row = document.createElement('tr');
  row.append(
    make('th', '', feature),
    make('td', '', websiteValue),
    make('td', '', appValue)
  );
  row.firstElementChild.scope = 'row';
  differenceRows.append(row);
});

const otherCategoryLink = document.getElementById('otherCategoryLink');
otherCategoryLink.href = `./${config.otherRoute}`;
otherCategoryLink.textContent = `${config.otherTitle} ${config.otherDescription} Explore it →`;

const inquiryForm = document.querySelector('.development-inquiry-form');
const projectType = inquiryForm.elements.projectType;
const pricingTier = inquiryForm.elements.pricingTier;
const estimate = document.getElementById('inquiryEstimate');
const packageChoice = make('input');
packageChoice.type = 'hidden';
packageChoice.name = 'requestedPackage';
packageChoice.id = 'requestedPackage';
inquiryForm.append(packageChoice);

projectType.append(make('option', '', 'Choose a project type'));
projectType.options[0].value = '';
projectType.options[0].disabled = true;
projectType.options[0].selected = true;
config.services.forEach((service, index) => {
  const option = make('option', '', service.name);
  option.value = String(index);
  projectType.append(option);
});

function updateEstimate() {
  const service = config.services[Number(projectType.value)];
  const tierIndex = Number(pricingTier.value);
  if (!projectType.value || !service || !Number.isInteger(tierIndex) || !service.prices[tierIndex]) {
    estimate.textContent = 'Choose a project type to see its starting price for the selected tier.';
    return;
  }
  const suffix = service.priceSuffixes?.[tierIndex] || '';
  estimate.textContent = `${tiers[tierIndex]} starting price for ${service.name}: ${pricesLabel(service.prices[tierIndex])}${suffix}. Final quote depends on scope.`;
}

projectType.addEventListener('change', updateEstimate);
pricingTier.addEventListener('change', updateEstimate);
updateEstimate();

document.querySelectorAll('[data-package-tier]').forEach(button => {
  button.addEventListener('click', () => {
    const selectedTier = button.dataset.packageTier;
    packageChoice.value = selectedTier;
    pricingTier.value = String(tiers.indexOf(selectedTier));
    updateEstimate();
    document.getElementById('packageSelectionNote').textContent = `${selectedTier} package selected. Choose the closest service type and send your brief.`;
    document.getElementById('packageSelectionNote').hidden = false;
    document.getElementById('inquiry').scrollIntoView({ behavior: 'smooth', block: 'start' });
    projectType.focus({ preventScroll: true });
  });
});

function normalizePhone(value) {
  const input = value.trim();
  if (!/^\+?[\d\s()-]+$/.test(input)) return null;
  let digits = input.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length === 10 && /^[6-9]/.test(digits)) return `+91${digits}`;
  if (digits.length >= 11 && digits.length <= 15 && /^[1-9]/.test(digits)) return `+${digits}`;
  return null;
}

inquiryForm.addEventListener('submit', async event => {
  event.preventDefault();
  const status = inquiryForm.querySelector('.inquiry-status');
  const submitButton = inquiryForm.querySelector('[type="submit"]');
  status.className = 'inquiry-status';
  status.textContent = '';
  const phone = normalizePhone(inquiryForm.elements.phone.value);
  if (!phone) {
    status.classList.add('inquiry-status--error');
    status.textContent = 'Enter a valid phone number with country code if needed.';
    inquiryForm.elements.phone.focus();
    return;
  }
  const service = config.services[Number(projectType.value)];
  const tierIndex = Number(pricingTier.value);
  const tier = tiers[tierIndex];
  if (!service || !tier) {
    status.classList.add('inquiry-status--error');
    status.textContent = 'Choose a project type and pricing tier before sending your inquiry.';
    return;
  }
  if (!window.confirm('Send this project inquiry and the contact details you entered to JEXOLYT?')) return;

  const amount = service.prices[tierIndex];
  const requirements = [
    `Project type: ${service.name}`,
    `Preferred service tier: ${tier}`,
    `Published starting price: ${pricesLabel(amount)}${service.priceSuffixes?.[tierIndex] || ''}`,
    packageChoice.value ? `Package preference: ${packageChoice.value}` : '',
    inquiryForm.elements.budget.value ? `Estimated budget: ${inquiryForm.elements.budget.value}` : '',
    '',
    'Project details:',
    inquiryForm.elements.brief.value.trim()
  ].filter(Boolean).join('\n');

  submitButton.disabled = true;
  submitButton.textContent = 'Sending inquiry…';
  status.textContent = 'Submitting your inquiry…';
  try {
    const result = await submitPricingRequest({
      name: inquiryForm.elements.name.value.trim(),
      email: inquiryForm.elements.email.value.trim(),
      phone,
      serviceId: config.serviceId,
      packageId: 'custom',
      featureIds: [],
      additionalServiceIds: [],
      deliveryPreference: 'flexible',
      requirements
    }, {
      serviceName: `${config.title} · ${service.name}`,
      packageName: `${tier}${packageChoice.value ? ` · ${packageChoice.value} package` : ''}`,
      featureNames: [],
      additionalServiceNames: [],
      oneTimeTotal: amount,
      monthlyTotal: 0
    });
    status.classList.add('inquiry-status--success');
    status.textContent = result.message;
    inquiryForm.reset();
    projectType.selectedIndex = 0;
    packageChoice.value = '';
    document.getElementById('packageSelectionNote').hidden = true;
    updateEstimate();
  } catch (error) {
    status.classList.add('inquiry-status--error');
    status.textContent = error.message || 'Your inquiry could not be submitted. Please try again.';
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = category === 'website' ? 'Send website inquiry' : 'Send application inquiry';
  }
});
