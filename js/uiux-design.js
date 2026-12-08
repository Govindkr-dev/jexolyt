import { injectNavbar } from './navbar.js';
import { formatINR, submitPricingRequest } from './pricing-client.js';

injectNavbar('services');

const heroNote = document.querySelector('.uiux-hero-note');
if (heroNote) heroNote.style.setProperty('color', '#bfc8da', 'important');

const packages = [
  {
    name: 'Basic',
    price: 2999,
    audience: 'Entry-level · Small projects',
    bestFor: 'Small projects and landing pages.',
    popular: false,
    features: ['Up to 3 UI screens', 'Basic wireframing', 'Clean and modern UI design', 'Basic color & typography selection', 'Mobile-friendly layout', '1 revision', 'Figma source file']
  },
  {
    name: 'Premium',
    price: 7999,
    audience: 'Growing businesses · Startups',
    bestFor: 'Business websites and startup applications.',
    popular: true,
    features: ['Up to 8 UI screens', 'Detailed wireframing', 'Modern and attractive UI design', 'Basic UX research', 'Responsive Mobile & Desktop designs', 'Interactive prototype', 'Design system basics', '3 revisions', 'Figma source file']
  },
  {
    name: 'Advanced',
    price: 14999,
    audience: 'Professional · Complex products',
    bestFor: 'SaaS platforms, complex websites and mobile applications.',
    popular: false,
    features: ['Up to 15 UI screens', 'Complete user flow planning', 'Detailed wireframing', 'Advanced UX research', 'Premium UI design', 'Responsive layouts', 'Interactive prototypes', 'Design system & reusable components', 'Micro-interactions', '5 revisions', 'Developer handoff', 'Complete Figma source file']
  }
];

const addons = [
  ['Additional UI Screen', 500],
  ['Landing Page UI', 1499],
  ['Dashboard UI Design', 2999],
  ['Mobile App UI Design', 4999],
  ['Website Redesign', 3999],
  ['Prototype Design', 1499],
  ['Design System Creation', 2999]
];

const conditions = [
  ['Starting prices', 'Prices are starting prices, not fixed quotations.'],
  ['Scope changes', 'Additional screens and complex functionality may cost extra.'],
  ['Development', 'Development and coding are not included.'],
  ['Assets', 'Premium assets, fonts and third-party licenses are charged separately.'],
  ['Advance payment', 'A 50% advance payment is recommended before project commencement.']
];

const make = (tag, className = '', text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const packageGrid = document.getElementById('uiuxPackages');
const packageSelect = document.getElementById('uiuxPackage');
packages.forEach((item, index) => {
  const card = make('article', `uiux-package-card${item.popular ? ' uiux-package-card--popular' : ''}`);
  if (item.popular) card.append(make('span', 'uiux-package-badge', 'MOST POPULAR'));
  card.append(make('span', 'uiux-package-audience', item.audience));
  card.append(make('h3', '', `${item.name} UI/UX Package`));
  card.append(make('p', 'uiux-package-price', formatINR(item.price)));
  card.append(make('small', 'uiux-package-starting', 'Starting at'));
  const list = make('ul', 'uiux-package-features');
  item.features.forEach(feature => list.append(make('li', '', feature)));
  card.append(list);
  card.append(make('p', 'uiux-package-best', `Best for: ${item.bestFor}`));
  const button = make('button', 'uiux-package-action', `Choose ${item.name}`);
  button.type = 'button';
  button.dataset.packageIndex = String(index);
  card.append(button);
  if (item.popular) {
    card.style.setProperty('border', '1px solid #2a3557', 'important');
    card.style.setProperty('background', 'radial-gradient(circle at 100% 0%, rgba(151,130,255,.18), transparent 36%), linear-gradient(145deg,#1b2542,#10172a 78%)', 'important');
    card.style.setProperty('box-shadow', '0 22px 48px rgba(16,23,42,.22)', 'important');
    card.querySelector('.uiux-package-audience').style.setProperty('color', '#d8c48f', 'important');
    card.querySelector('h3').style.setProperty('color', '#ffffff', 'important');
    card.querySelector('.uiux-package-price').style.setProperty('color', '#ffffff', 'important');
    card.querySelector('.uiux-package-starting').style.setProperty('color', '#adb6cc', 'important');
    card.querySelectorAll('.uiux-package-features li').forEach(li => {
      li.style.setProperty('color', '#d5dae7', 'important');
    });
    card.querySelector('.uiux-package-best').style.setProperty('border-top-color', 'rgba(255,255,255,.12)', 'important');
    card.querySelector('.uiux-package-best').style.setProperty('color', '#bfc7d8', 'important');
    button.style.setProperty('border', '1px solid #d6b77a', 'important');
    button.style.setProperty('background', 'linear-gradient(135deg,#dcbf82,#b99350)', 'important');
    button.style.setProperty('color', '#171e33', 'important');
    button.style.setProperty('box-shadow', '0 10px 24px rgba(214,183,122,.16)', 'important');
  }
  packageGrid.append(card);

  const option = make('option', '', `${item.name} — ${formatINR(item.price)} starting`);
  option.value = String(index);
  packageSelect.append(option);
});

const addonGrid = document.getElementById('uiuxAddons');
const addonOptions = document.getElementById('uiuxAddonOptions');
addons.forEach(([name, price], index) => {
  const card = make('article', 'uiux-addon-card');
  card.append(make('span', 'uiux-addon-name', name), make('strong', 'uiux-addon-price', `from ${formatINR(price)}`));
  addonGrid.append(card);

  const label = make('label', 'uiux-addon-option');
  const input = make('input');
  input.type = 'checkbox';
  input.name = 'addons';
  input.value = String(index);
  const copy = make('span', '', name);
  const cost = make('small', '', `+ ${formatINR(price)}`);
  label.append(input, copy, cost);
  addonOptions.append(label);
});

const conditionGrid = document.getElementById('uiuxConditions');
conditions.forEach(([title, text]) => {
  const card = make('article', 'uiux-condition-card');
  card.append(make('strong', '', title), make('p', '', text));
  conditionGrid.append(card);
});

const form = document.getElementById('uiuxInquiryForm');
const estimate = document.getElementById('uiuxEstimate');

function selectedAddons() {
  return [...form.querySelectorAll('input[name="addons"]:checked')].map(input => {
    const [name, price] = addons[Number(input.value)];
    return { name, price };
  });
}

function updateEstimate() {
  const packageIndex = Number(packageSelect.value);
  const selected = packages[packageIndex];
  if (!selected) {
    estimate.textContent = 'Choose a package to view its starting price.';
    return;
  }
  const addonTotal = selectedAddons().reduce((total, addon) => total + addon.price, 0);
  const total = selected.price + addonTotal;
  estimate.textContent = addonTotal
    ? `${selected.name} package ${formatINR(selected.price)} + selected add-ons ${formatINR(addonTotal)} = ${formatINR(total)} starting estimate.`
    : `${selected.name} package starting price: ${formatINR(selected.price)}.`;
}

packageSelect.addEventListener('change', updateEstimate);
addonOptions.addEventListener('change', updateEstimate);
document.querySelectorAll('[data-package-index]').forEach(button => {
  button.addEventListener('click', () => {
    packageSelect.value = button.dataset.packageIndex;
    updateEstimate();
    document.getElementById('inquiry').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

function normalizePhone(value) {
  const input = value.trim();
  if (!/^\+?[\d\s()-]+$/.test(input)) return null;
  const digits = input.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) return `+91${digits}`;
  if (digits.length >= 11 && digits.length <= 15 && /^[1-9]/.test(digits)) return `+${digits}`;
  return null;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const status = form.querySelector('.uiux-status');
  const submit = form.querySelector('[type="submit"]');
  status.className = 'uiux-status';
  status.textContent = '';

  const phone = normalizePhone(form.elements.phone.value);
  if (!phone) {
    status.classList.add('uiux-status--error');
    status.textContent = 'Enter a valid phone number with country code if needed.';
    form.elements.phone.focus();
    return;
  }
  const selectedPackage = packages[Number(packageSelect.value)];
  if (!selectedPackage) {
    status.classList.add('uiux-status--error');
    status.textContent = 'Choose a package before sending your inquiry.';
    packageSelect.focus();
    return;
  }
  if (!window.confirm('Send this UI/UX project inquiry and the contact details you entered to JEXOLYT?')) return;

  const selected = selectedAddons();
  const addonTotal = selected.reduce((total, addon) => total + addon.price, 0);
  const startingTotal = selectedPackage.price + addonTotal;
  const requirements = [
    `Package: ${selectedPackage.name} UI/UX`,
    `Package starting price: ${formatINR(selectedPackage.price)}`,
    `Selected add-ons: ${selected.map(addon => `${addon.name} (${formatINR(addon.price)})`).join(', ') || 'None'}`,
    `Estimated starting total: ${formatINR(startingTotal)}`,
    'Development/coding: Not included',
    'Advance payment: 50% recommended before commencement',
    '',
    'Project details:',
    form.elements.brief.value.trim()
  ].join('\n');

  submit.disabled = true;
  submit.textContent = 'Sending inquiry…';
  try {
    const result = await submitPricingRequest({
      name: form.elements.name.value.trim(),
      email: form.elements.email.value.trim(),
      phone,
      serviceId: 'design',
      packageId: selectedPackage.name.toLowerCase(),
      featureIds: selected.map((_, index) => String(index)),
      additionalServiceIds: selected.map(addon => addon.name),
      deliveryPreference: 'flexible',
      requirements
    }, {
      serviceName: 'UI/UX Design',
      packageName: `${selectedPackage.name} UI/UX Package`,
      featureNames: selected.map(addon => addon.name),
      additionalServiceNames: [],
      oneTimeTotal: startingTotal,
      monthlyTotal: 0
    });
    status.classList.add('uiux-status--success');
    status.textContent = result.message;
    form.reset();
    packageSelect.value = '';
    updateEstimate();
  } catch (error) {
    status.classList.add('uiux-status--error');
    status.textContent = error.message || 'Your inquiry could not be submitted. Please try again.';
  } finally {
    submit.disabled = false;
    submit.innerHTML = 'Send UI/UX inquiry <span aria-hidden="true">↗</span>';
  }
});
