const hero = document.getElementById("home");
const title = document.getElementById("homepageHeroTitle");
const description = document.getElementById("homepageHeroDescription");
const tag = document.getElementById("homepageHeroTag");
const exploreLink = document.getElementById("homepageHeroExplore");
const projectLink = document.getElementById("homepageHeroButton");
const currentSlide = document.getElementById("heroSlideCurrent");
const slideButtons = [...document.querySelectorAll(".hero-slide-dot")];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

if (hero && title && description && tag && exploreLink && projectLink && currentSlide && slideButtons.length) {
  const slides = [
    {
      id: "website",
      tag: "Website development",
      headline: ["Your Business Deserves a ", "Powerful Digital Presence."],
      description: "Build modern, responsive and professional websites that help your business grow.",
      explore: "Explore Website Solutions",
      project: "Get Started",
      href: "#services",
      projectHref: "#contact"
    },
    {
      id: "mobile",
      tag: "Mobile app development",
      headline: ["Turn Your Ideas Into ", "Powerful Mobile Experiences."],
      description: "Build modern mobile applications designed for performance, usability and growth.",
      explore: "Explore App Development",
      project: "Start Your Project",
      href: "#services",
      projectHref: "#contact"
    },
    {
      id: "design",
      tag: "Creative & graphic design",
      headline: ["Make Your Brand ", "Impossible to Ignore."],
      description: "Professional branding, graphics and UI/UX designs that make your business stand out.",
      explore: "Explore Creative Services",
      project: "Get a Design",
      href: "#services",
      projectHref: "#contact"
    },
    {
      id: "video",
      tag: "Video editing",
      headline: ["Your Story. ", "Our Creative Vision."],
      description: "Transform ordinary footage into engaging videos, promotional content and professional edits.",
      explore: "Explore Video Editing",
      project: "Start Editing",
      href: "#services",
      projectHref: "#contact"
    },
    {
      id: "documents",
      tag: "Document services",
      headline: ["Important Work, ", "Beautifully Presented."],
      description: "Create polished proposals, presentations and business documents that make every detail count.",
      explore: "Explore Document Services",
      project: "Create a Document",
      href: "#services",
      projectHref: "./pages/service-pricing.html"
    },
    {
      id: "offers",
      tag: "Special offers",
      headline: ["Big Ideas. Smart Budgets. ", "Exclusive Offers."],
      description: "Discover affordable digital solutions and special offers from JEXOLYT.",
      explore: "Explore Special Offers",
      project: "Plan Your Project",
      href: "#services",
      projectHref: "./pages/service-pricing.html"
    }
  ];

  const initialHeadline = [...title.childNodes].map(node => node.cloneNode(true));
  let activeIndex = 0;
  let timer = 0;
  let manuallyPaused = reducedMotion.matches;
  let pauseSettingChanged = false;

  function renderSlide(index, animate = true) {
    activeIndex = (index + slides.length) % slides.length;
    const slide = slides[activeIndex];
    hero.dataset.slide = slide.id;
    tag.textContent = slide.tag;
    title.replaceChildren();
    if (activeIndex === 0 && slides[0].managedHeadline) {
      slides[0].managedHeadline.forEach(node => title.append(node.cloneNode(true)));
    } else if (activeIndex === 0) {
      initialHeadline.forEach(node => title.append(node.cloneNode(true)));
    } else {
      title.append(document.createTextNode(slide.headline[0]));
      const emphasis = document.createElement("em");
      emphasis.textContent = slide.headline[1];
      title.append(emphasis);
    }
    description.textContent = slide.description;
    exploreLink.href = slide.href;
    exploreLink.querySelector("span:last-child").textContent = slide.explore;
    projectLink.href = slide.projectHref;
    projectLink.innerHTML = "";
    projectLink.append(document.createTextNode(`${slide.project} `));
    const arrow = document.createElement("span");
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "→";
    projectLink.append(arrow);
    currentSlide.textContent = String(activeIndex + 1).padStart(2, "0");

    slideButtons.forEach((button, buttonIndex) => {
      const active = buttonIndex === activeIndex;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    if (animate && !reducedMotion.matches) {
      const copy = hero.querySelector(".hero-copy");
      copy.classList.remove("slide-enter");
      void copy.offsetWidth;
      copy.classList.add("slide-enter");
    }
  }

  function stopTimer() {
    window.clearInterval(timer);
    timer = 0;
  }

  function startTimer() {
    stopTimer();
    if (manuallyPaused || document.hidden) return;
    timer = window.setTimeout(() => {
      renderSlide(activeIndex + 1);
      startTimer();
    }, 6500);
  }

  function updatePauseControl() {
    const pauseButton = hero.querySelector(".hero-slide-pause");
    pauseButton.setAttribute("aria-label", manuallyPaused ? "Play slideshow" : "Pause slideshow");
    pauseButton.setAttribute("aria-pressed", String(manuallyPaused));
    pauseButton.querySelector("span").textContent = manuallyPaused ? "▶" : "Ⅱ";
    startTimer();
  }

  slideButtons.forEach(button => button.addEventListener("click", () => {
    renderSlide(Number(button.dataset.slideTo));
    startTimer();
  }));
  hero.querySelectorAll("[data-slide-step]").forEach(button => {
    button.addEventListener("click", () => {
      renderSlide(activeIndex + Number(button.dataset.slideStep));
      startTimer();
    });
  });
  hero.querySelector(".hero-slide-pause").addEventListener("click", () => {
    manuallyPaused = !manuallyPaused;
    pauseSettingChanged = true;
    updatePauseControl();
  });

  document.addEventListener("visibilitychange", startTimer);
  reducedMotion.addEventListener("change", event => {
    if (!pauseSettingChanged) manuallyPaused = event.matches;
    updatePauseControl();
  });

  window.addEventListener("jexolyt:homepage-content-updated", event => {
    const content = event.detail || {};
    if (typeof content.heroTitle === "string" && content.heroTitle.trim()) {
      const lines = content.heroTitle.trim().split(/\r?\n/).slice(0, 5);
      slides[0].managedHeadline = [];
      lines.forEach((line, index) => {
        if (index) slides[0].managedHeadline.push(document.createElement("br"));
        const text = document.createTextNode(line);
        if (index === lines.length - 1 && lines.length > 1) {
          const emphasis = document.createElement("em");
          emphasis.append(text);
          slides[0].managedHeadline.push(emphasis);
        } else {
          slides[0].managedHeadline.push(text);
        }
      });
    }
    if (typeof content.heroDescription === "string" && content.heroDescription.trim()) {
      slides[0].description = content.heroDescription.trim();
    }
    if (typeof content.buttonLabel === "string" && content.buttonLabel.trim()) {
      slides[0].project = content.buttonLabel.trim();
    }
    if (typeof content.buttonUrl === "string" && content.buttonUrl.trim()) {
      slides[0].projectHref = content.buttonUrl.trim();
    }
    if (activeIndex === 0) renderSlide(0, false);
  });

  updatePauseControl();
}

const rotatingProduct = document.querySelector(".core-product");

if (rotatingProduct && !reducedMotion.matches) {
  const spinDuration = 22 + Math.random() * 8;
  const startingAngle = Math.random() * 360;
  let pointerId = null;
  let dragStartX = 0;
  let dragStartAngle = 0;
  let currentAngle = startingAngle;
  let resumeTimer = 0;

  rotatingProduct.style.setProperty("--core-spin-duration", `${spinDuration}s`);
  rotatingProduct.style.setProperty("--core-spin-delay", `${-(startingAngle / 360) * spinDuration}s`);

  function getCurrentAngle() {
    const matrix = new DOMMatrixReadOnly(getComputedStyle(rotatingProduct).transform);
    return (Math.atan2(-matrix.m13, matrix.m11) * 180 / Math.PI + 360) % 360;
  }

  rotatingProduct.addEventListener("pointerdown", event => {
    if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
    window.clearTimeout(resumeTimer);
    pointerId = event.pointerId;
    dragStartX = event.clientX;
    dragStartAngle = getCurrentAngle();
    currentAngle = dragStartAngle;
    rotatingProduct.classList.add("is-dragging");
    rotatingProduct.style.animationPlayState = "paused";
    rotatingProduct.setPointerCapture(pointerId);
  });

  rotatingProduct.addEventListener("pointermove", event => {
    if (event.pointerId !== pointerId) return;
    currentAngle = dragStartAngle + (event.clientX - dragStartX) * 0.65;
    rotatingProduct.style.transform = `rotateY(${currentAngle}deg)`;
  });

  function finishRotation(event) {
    if (event.pointerId !== pointerId) return;
    pointerId = null;
    const angle = ((currentAngle % 360) + 360) % 360;
    rotatingProduct.style.setProperty("--core-spin-delay", `${-(angle / 360) * spinDuration}s`);
    resumeTimer = window.setTimeout(() => {
      rotatingProduct.classList.remove("is-dragging");
      rotatingProduct.style.removeProperty("transform");
      rotatingProduct.style.removeProperty("animation-play-state");
    }, 1400);
  }

  rotatingProduct.addEventListener("pointerup", finishRotation);
  rotatingProduct.addEventListener("pointercancel", finishRotation);
}

const editingTime = document.querySelector(".edit-current-time");

if (hero && editingTime && !reducedMotion.matches) {
  let editingTimer = 0;
  let editingStartedAt = 0;

  function updateEditingPlayback() {
    window.clearInterval(editingTimer);
    editingTimer = 0;
    if (hero.dataset.slide !== "video" || document.hidden) return;

    editingStartedAt = performance.now();
    const renderTime = () => {
      const elapsed = (performance.now() - editingStartedAt) % 10000;
      const seconds = 20 + Math.floor(elapsed / 10000 * 15);
      editingTime.textContent = `00:${String(seconds).padStart(2, "0")}`;
    };

    renderTime();
    editingTimer = window.setInterval(renderTime, 120);
  }

  new MutationObserver(updateEditingPlayback).observe(hero, {
    attributes: true,
    attributeFilter: ["data-slide"]
  });
  document.addEventListener("visibilitychange", updateEditingPlayback);
  updateEditingPlayback();
}
