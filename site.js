
const heroLogo = document.querySelector('.hero-logo');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
if (heroLogo && !motionPreference.matches) {
  heroLogo.classList.add('logo-preparing');
  const original = new Image();
  original.src = heroLogo.querySelector('#brand-original').getAttribute('href');
  original.decode().then(() => {
    heroLogo.classList.remove('logo-preparing');
    if (motionPreference.matches || heroLogo.getBoundingClientRect().bottom <= 0) return;
    const form = heroLogo.querySelector('.logo-flow animate');
    const drop = heroLogo.querySelector('.logo-drop animateMotion');
    if (!form?.beginElement || !drop?.beginElement) return;
    heroLogo.classList.add('logo-playing');
    form.beginElement();
    drop.beginElementAt(2.53);
    const finish = () => heroLogo.classList.remove('logo-playing');
    heroLogo.querySelector('.logo-final').addEventListener('animationend', finish, { once: true });
    // If the user switches motion off mid-sequence, show the original immediately.
    motionPreference.addEventListener('change', finish, { once: true });
  }).catch(() => heroLogo.classList.remove('logo-preparing'));
}

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
if ('IntersectionObserver' in window && !reduceMotion.matches) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(({ isIntersecting, target }) => {
      if (isIntersecting) {
        target.classList.add('is-visible');
        observer.unobserve(target);
      }
    });
  }, { threshold: 0.08 });
  document.documentElement.classList.add('motion');
  document.querySelectorAll('.reveal').forEach(element => observer.observe(element));
}

const drawer = document.querySelector('#site-menu');
const menuButton = document.querySelector('.menu-open');
let closingTimer;
function closeMenu(afterClose) {
  if (!drawer.open) return;
  clearTimeout(closingTimer);
  drawer.classList.remove('is-visible');
  const finish = () => {
    drawer.close();
    menuButton.setAttribute('aria-expanded', 'false');
    if (afterClose) afterClose();
  };
  if (reduceMotion.matches) finish();
  else closingTimer = setTimeout(finish, 360);
}
menuButton.addEventListener('click', () => {
  if (drawer.open) return;
  drawer.showModal();
  menuButton.setAttribute('aria-expanded', 'true');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (drawer.open && !closingTimer) drawer.classList.add('is-visible');
  }));
});
drawer.addEventListener('close', () => { closingTimer = undefined; });
drawer.querySelector('.dismiss').addEventListener('click', () => closeMenu());
drawer.addEventListener('cancel', event => {
  event.preventDefault();
  closeMenu();
});
drawer.addEventListener('click', event => {
  if (event.target === drawer) {
    const bounds = drawer.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right) closeMenu();
  }
  const link = event.target.closest('a[href^="#"]');
  if (link) {
    event.preventDefault();
    closeMenu(() => {
      history.pushState(null, '', link.hash);
      const section = document.querySelector(link.hash);
      section.tabIndex = -1;
      section.focus({ preventScroll: true });
      section.scrollIntoView({ block: 'start' });
    });
  }
});
matchMedia('(max-width: 1050px)').addEventListener('change', event => {
  if (!event.matches && drawer.open) closeMenu();
});


const header = document.querySelector('.header');
const desktopNav = header.querySelector('.desktop-nav');
const indicator = desktopNav.querySelector('.nav-indicator');
const mobileSection = header.querySelector('.mobile-section');
const sectionLinks = Array.from(document.querySelectorAll('.desktop-nav a, .drawer nav a'));
const sections = Array.from(document.querySelectorAll('main > section[id]'));
let activeSection;
let activeLink;
let scrollFrame;

function positionIndicator() {
  indicator.classList.toggle('is-visible', Boolean(activeLink));
  if (!activeLink) return;
  indicator.style.setProperty('--nav-x', activeLink.offsetLeft + 'px');
  indicator.style.setProperty('--nav-width', activeLink.offsetWidth + 'px');
}

function updateActiveSection() {
  const line = header.getBoundingClientRect().bottom + Math.min(innerHeight * 0.24, 132);
  const current = sections.findLast(section => section.getBoundingClientRect().top <= line);
  const id = current?.id || '';
  if (id === activeSection) return;
  activeSection = id;
  activeLink = null;
  let name = id === 'booking' ? 'Онлайн-запись' : '';
  sectionLinks.forEach(link => {
    if (id && link.hash === '#' + id) {
      link.setAttribute('aria-current', 'location');
      name = link.textContent;
      if (desktopNav.contains(link)) activeLink = link;
    } else {
      link.removeAttribute('aria-current');
    }
  });
  header.querySelector('.header-book').classList.toggle('is-current', id === 'booking');
  mobileSection.hidden = true;
  mobileSection.textContent = name;
  if (name) requestAnimationFrame(() => { mobileSection.hidden = !mobileSection.textContent; });
  positionIndicator();
}

addEventListener('scroll', () => {
  cancelAnimationFrame(scrollFrame);
  scrollFrame = requestAnimationFrame(updateActiveSection);
}, { passive: true });
addEventListener('resize', () => {
  updateActiveSection();
  positionIndicator();
});
document.fonts?.ready.then(positionIndicator);
updateActiveSection();

const priceMore = document.querySelector('#price-more');
let priceExpanded = false;
const priceAnimations = [];
const priceQuery = document.querySelector('#price-query');
const priceFilters = document.querySelectorAll('[data-price-filter]');
const priceIndicator = document.querySelector('.price-indicator');
let priceCategory = 'all';
const priceGroups = Array.from(document.querySelectorAll('[data-price-group]'));
const priceEmpty = document.querySelector('.price-empty');

const priceCount = document.querySelector('.price-count');
const priceClear = document.querySelector('.price-clear');
const normalize = value => value.toLocaleLowerCase('ru').replaceAll('ё', 'е')
  .replace(/air[ -]+touch|аир[ -]*тач|эйр[ -]*тач/g, 'airtouch')
  .replace(/гель[ -]*лак/g, 'гельлак')
  .replace(/[^a-zа-я0-9]+/g, ' ').trim();
const priceRows = priceGroups.map(group => ({
  group,
  subgroups: Array.from(group.querySelectorAll('.price-sub'), subgroup => ({
    subgroup,
    rows: Array.from(subgroup.querySelectorAll('li'), row => {
      const fields = Array.from(row.querySelectorAll('.price-name, .price-description'), element => ({ element, text: element.textContent }));
      const terms = normalize(fields.map(field => field.text).join(' ') + ' ' + subgroup.querySelector('h3').textContent);
      return { row, fields, terms: terms.split(' ') };
    })
  }))
}));
const priceIndex = priceRows.flatMap(({ group, subgroups }) =>
  subgroups.flatMap(({ rows }) => rows.map(item => ({ ...item, category: group.dataset.priceGroup })))
);
const queryAliases = new Map([
  ['челка', 'челк'], ['карэ', 'каре'], ['бровь', 'бров'], ['брови', 'бров'],
  ['ресницы', 'ресниц'], ['машинкой', 'машинк'], ['ножницами', 'ножниц'],
  ['мужская', 'мужск'], ['женская', 'женск'], ['детская', 'детск'], ['волосы', 'волос'],
  ['маник', 'маникюр'], ['педик', 'педикюр'], ['балаяж', 'balayage'], ['шатуш', 'shatush']
]);

function oneEditAway(needle, word) {
  if (needle.length < 5 || Math.abs(needle.length - word.length) > 1) return false;
  let i = 0;
  while (i < needle.length && needle[i] === word[i]) i += 1;
  const a = needle.slice(i);
  const b = word.slice(i);
  if (needle.length > word.length) return a.slice(1) === b;
  if (needle.length < word.length) return a === b.slice(1);
  return a.slice(1) === b.slice(1) ||
    (a[0] === b[1] && a[1] === b[0] && a.slice(2) === b.slice(2));
}

function highlightPrice({ element, text }, terms) {
  const parts = text.split(/([a-zа-яё0-9]+)/gi);
  element.replaceChildren(...parts.map(part => {
    const token = normalize(part);
    if (!token || !terms.some(term => token.startsWith(term))) return part;
    const mark = document.createElement('mark');
    mark.textContent = part;
    return mark;
  }));
}

function filterPrice() {
  priceAnimations.splice(0).forEach(animation => animation.cancel());
  const terms = normalize(priceQuery.value).split(' ').filter(Boolean)
    .map(term => queryAliases.get(term) ?? term);
  const candidates = priceIndex.filter(item =>
    priceCategory === 'all' || item.category === priceCategory
  );
  const matches = candidates.filter(item =>
    terms.every(term => item.terms.some(token => token.startsWith(term)))
  );
  const suggested = !matches.length && terms.some(term => term.length >= 5);
  const results = suggested ? candidates.filter(item =>
    terms.every(term => item.terms.some(token => token.startsWith(term) || oneEditAway(term, token)))
  ) : matches;
  const allCategories = priceCategory === 'all';
  const showByCategory = !terms.length && allCategories;
  document.querySelector('#price-results').classList.toggle('price-overview', showByCategory);
  let shown = results;
  if (allCategories && !priceExpanded) {
    shown = showByCategory
      ? priceGroups.flatMap(group => results.filter(item => item.category === group.dataset.priceGroup).slice(0, 2))
      : results.slice(0, 8);
  }
  const visible = new Set(shown.map(item => item.row));
  priceRows.forEach(({ group, subgroups }) => {
    subgroups.forEach(({ subgroup, rows }) => {
      rows.forEach(item => {
        item.row.hidden = !visible.has(item.row);
        if (!item.row.hidden) item.fields.forEach(field => highlightPrice(field, terms));
      });
      subgroup.hidden = rows.every(item => item.row.hidden);
    });
    group.hidden = subgroups.every(item => item.subgroup.hidden);
  });
  const count = results.length;
  const limited = shown.length < count;
  const countLabel = suggested ? 'Похожие услуги' : terms.length ? 'Найдено' : 'Услуг';
  priceCount.textContent = count
    ? countLabel + ': ' + (limited ? shown.length + ' из ' + count : count)
    : 'Услуги не найдены';
  priceMore.hidden = !allCategories || (!limited && !priceExpanded);
  priceMore.setAttribute('aria-expanded', String(priceExpanded));
  priceMore.textContent = priceExpanded ? 'Свернуть список' : 'Показать все услуги (' + count + ')';
  priceEmpty.hidden = count > 0;
  priceClear.hidden = !priceQuery.value;
}
function resetPricePreview() {
  priceExpanded = false;
  filterPrice();
}
priceClear.addEventListener('click', () => {
  priceQuery.value = '';
  resetPricePreview();
  priceQuery.focus();
});
filterPrice();
priceQuery.addEventListener('input', resetPricePreview);
function positionPriceIndicator() {
  const active = Array.from(priceFilters).find(button => button.dataset.priceFilter === priceCategory);
  priceIndicator.style.setProperty('--pill-x', active.offsetLeft + 'px');
  priceIndicator.style.setProperty('--pill-y', active.offsetTop + 'px');
  priceIndicator.style.setProperty('--pill-width', active.offsetWidth + 'px');
  priceIndicator.style.setProperty('--pill-height', active.offsetHeight + 'px');
  priceIndicator.parentElement.classList.add('has-indicator');
}
function selectPriceCategory(category) {
  priceCategory = category;
  priceFilters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.priceFilter === category)));
  positionPriceIndicator();
  resetPricePreview();
}
positionPriceIndicator();
if ('ResizeObserver' in window) {
  const priceFilterResize = new ResizeObserver(positionPriceIndicator);
  priceFilters.forEach(button => priceFilterResize.observe(button));
  priceFilterResize.observe(priceIndicator.parentElement);
}
priceFilters.forEach(button => {
  button.addEventListener('click', () => {
    selectPriceCategory(button.dataset.priceFilter);
    if (reduceMotion.matches || button.classList.contains('price-icon-play')) return;
    button.classList.add('price-icon-play');
    setTimeout(() => button.classList.remove('price-icon-play'), 620);
  });
});
priceMore.addEventListener('click', () => {
  const reveal = !priceExpanded && !reduceMotion.matches;
  const previousRows = new Set(priceIndex.filter(item => !item.row.hidden));
  const previousHeights = reveal ? priceGroups.map(group => group.getBoundingClientRect().height) : [];
  priceExpanded = !priceExpanded;
  filterPrice();
  if (priceExpanded) {
    const added = priceIndex.filter(item => !item.row.hidden && !previousRows.has(item));
    if (reveal) {
      const timing = { duration: 560, easing: 'cubic-bezier(.22,.61,.36,1)' };
      priceGroups.forEach((group, index) => {
        const to = group.getBoundingClientRect().height;
        if (to <= previousHeights[index]) return;
        priceAnimations.push(group.animate([
          { height: previousHeights[index] + 'px', overflow: 'clip' },
          { height: to + 'px', overflow: 'clip' }
        ], timing));
      });
      added.forEach(({ row }) => {
        priceAnimations.push(row.animate([{ opacity: 0 }, { opacity: 1 }], timing));
      });
    }
    const firstAdded = added[0].row;
    firstAdded.tabIndex = -1;
    firstAdded.focus({ preventScroll: true });
    firstAdded.scrollIntoView({ behavior: reveal ? 'smooth' : 'instant', block: 'nearest' });
  } else {
    priceQuery.focus({ preventScroll: true });
    document.querySelector('#choose').scrollIntoView({ behavior: 'instant' });
  }
});
document.querySelectorAll('[data-price-link]').forEach(link => {
  link.addEventListener('click', () => {
    priceQuery.value = '';
    selectPriceCategory(link.dataset.priceLink);
  });
});

const serviceTabList = document.querySelector('.service-tabs');
const serviceTabs = Array.from(serviceTabList.querySelectorAll('[role="tab"]'));
function selectServiceTab(selected) {
  serviceTabs.forEach(tab => {
    const active = tab === selected;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
  });
}
serviceTabs.forEach((tab, index) => {
  tab.addEventListener('click', event => {
    selectServiceTab(tab);
    if (event.detail && matchMedia('(max-width: 690px)').matches) {
      const panel = document.getElementById(tab.getAttribute('aria-controls'));
      panel.scrollIntoView({ behavior: reduceMotion.matches ? 'instant' : 'smooth', block: 'start' });
    }
  });
  tab.addEventListener('keydown', event => {
    const nextIndex = {
      ArrowUp: (index + serviceTabs.length - 1) % serviceTabs.length,
      ArrowDown: (index + 1) % serviceTabs.length,
      Home: 0,
      End: serviceTabs.length - 1
    }[event.key];
    if (nextIndex === undefined) return;
    event.preventDefault();
    selectServiceTab(serviceTabs[nextIndex]);
    serviceTabs[nextIndex].focus();
  });
});

const series = (name, count) => Array.from({ length: count }, (_, index) => name + '-' + (index + 1));
const galleries = {
  men: [...series('mens-instagram', 9), 'map-men-1'],
  women: ['olga-2', 'olga-4', 'tomasheva-1', 'tomasheva-5', 'tomasheva-6', ...series('map-women', 5)],
  color: ['elena-5', ...series('elena', 4), 'olga-3', 'olga-5', 'tomasheva-2', 'tomasheva-3', 'tomasheva-4', 'tomasheva-7', ...series('map-color', 5)],
  manicure: ['natalia-10', ...[1, 2, 3, 5, 9].map(index => 'natalia-' + index), 'map-manicure-1'],
  pedicure: [4, 6, 7, 8].map(index => 'natalia-' + index),
  brows: ['olga-1'],
  elena: series('elena', 5),
  natalia: series('natalia', 10),
  olga: series('olga', 5),
  tomasheva: series('tomasheva', 7)
};

document.querySelectorAll('.inline-gallery').forEach(root => {
  const key = root.dataset.gallery;
  const photos = galleries[key];
  const toggle = root.querySelector('.gallery-toggle');
  const panel = root.querySelector('.expand');
  const stage = root.querySelector('.gallery-stage');
  const controls = root.querySelector('.gallery-controls');
  const count = controls.querySelector('span');
  const label = toggle?.textContent;
  let current = 0;
  let touchX;
  let touchY;

  const workGallery = root.closest('.team');
  const fitPhoto = root.classList.contains('service-gallery') || Boolean(workGallery);
  let latestPhoto;
  let resizeAnimation;

  function fitStage(image) {
    const before = stage.getBoundingClientRect();
    resizeAnimation?.cancel();
    stage.style.setProperty('--service-photo-ratio', image.naturalWidth / image.naturalHeight);
    const after = stage.getBoundingClientRect();
    if (!reduceMotion.matches && before.height &&
        (Math.abs(before.height - after.height) > 1 || Math.abs(before.width - after.width) > 1)) {
      resizeAnimation = stage.animate([
        { width: before.width + 'px', height: before.height + 'px' },
        { width: after.width + 'px', height: after.height + 'px' }
      ], { duration: 360, easing: 'cubic-bezier(.22,.72,.24,1)' });
    }
  }

  function showPhoto(offset = 0) {
    current = (current + offset + photos.length) % photos.length;
    const index = current;
    const image = document.createElement('img');
    latestPhoto = image;
    const subject = 'Пример работы';
    if (fitPhoto && !offset) image.loading = 'lazy';
    image.src = 'assets/gallery/' + photos[index] + '.jpg';
    image.alt = subject + ', фото ' + (index + 1);
    image.style.setProperty('--photo-offset', offset < 0 ? '-14px' : '14px');

    function displayPhoto() {
      if (latestPhoto !== image) return;
      if (fitPhoto && image.naturalWidth) fitStage(image);
      stage.replaceChildren(image);
      count.textContent = (index + 1) + ' / ' + photos.length;
    }

    if (fitPhoto && offset) {
      image.decode().then(displayPhoto, () => {});
    } else {
      displayPhoto();
      if (fitPhoto && !image.naturalWidth) {
        image.addEventListener('load', () => {
          if (latestPhoto === image) fitStage(image);
        }, { once: true });
      }
    }
  }

  controls.hidden = photos.length < 2;
  if (!toggle) showPhoto();
  toggle?.addEventListener('click', () => {
    const opening = toggle.getAttribute('aria-expanded') === 'false';
    toggle.setAttribute('aria-expanded', String(opening));
    toggle.textContent = opening ? 'Свернуть фотографии' : label;
    panel.inert = !opening;
    if (opening && !stage.firstElementChild) showPhoto();
    if (opening && workGallery) {
      root.closest('.person').scrollIntoView({ behavior: reduceMotion.matches ? 'instant' : 'smooth', block: 'start' });
    }
  });
  controls.addEventListener('click', event => {
    const direction = event.target.closest('[data-photo]')?.dataset.photo;
    if (direction) showPhoto(Number(direction));
  });
  root.addEventListener('keydown', event => {
    if (panel?.inert || photos.length < 2 || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    showPhoto(event.key === 'ArrowLeft' ? -1 : 1);
  });
  stage.addEventListener('touchstart', event => {
    touchX = event.changedTouches[0].clientX;
    touchY = event.changedTouches[0].clientY;
  }, { passive: true });
  stage.addEventListener('touchend', event => {
    const dx = event.changedTouches[0].clientX - touchX;
    const dy = event.changedTouches[0].clientY - touchY;
    if (photos.length > 1 && Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) showPhoto(dx > 0 ? -1 : 1);
  }, { passive: true });
});

const teamTrack = document.querySelector('#team-cards');
const teamCards = Array.from(teamTrack.children);
const teamSteps = document.querySelectorAll('[data-team-index]');
const teamArrows = document.querySelectorAll('[data-team-step]');
let teamSlide = 0;

function updateTeamSlide() {
  const left = teamTrack.getBoundingClientRect().left;
  const distances = teamCards.map(card => Math.abs(card.getBoundingClientRect().left - left));
  const visibleSlide = distances.indexOf(Math.min(...distances));
  if (visibleSlide !== teamSlide) {
    teamCards[teamSlide].querySelector('.gallery-toggle[aria-expanded="true"]')?.click();
    teamSlide = visibleSlide;
  }
  teamSteps.forEach((button, index) => {
    if (index === teamSlide) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  });
  teamArrows[0].disabled = teamSlide === 0;
  teamArrows[1].disabled = teamSlide === teamCards.length - 1;
}

function scrollToTeamCard(index) {
  teamTrack.scrollTo({
    left: teamTrack.scrollLeft + teamCards[index].getBoundingClientRect().left - teamTrack.getBoundingClientRect().left,
    behavior: reduceMotion.matches ? 'instant' : 'smooth'
  });
}

teamTrack.addEventListener('scroll', updateTeamSlide, { passive: true });
teamSteps.forEach(button => button.addEventListener('click', () => scrollToTeamCard(Number(button.dataset.teamIndex))));
teamArrows.forEach(button => button.addEventListener('click', () => scrollToTeamCard(teamSlide + Number(button.dataset.teamStep))));

const studioView = document.querySelector('#studio-view');
const studioThumbs = Array.from(document.querySelectorAll('.studio-thumb'));
let studioPhotoIndex = 0;
let studioPhotoRequest = 0;

async function showStudioPhoto(index) {
  const request = ++studioPhotoRequest;
  if (index === studioPhotoIndex) return;
  const thumb = studioThumbs[index];
  const caption = thumb.querySelector('span').textContent;
  const photo = new Image();
  photo.className = 'studio-photo';
  photo.alt = caption;
  photo.src = thumb.querySelector('img').src;
  try {
    await photo.decode();
  } catch {
    return;
  }
  if (request !== studioPhotoRequest) return;
  const frame = Array.from(studioView.querySelectorAll('.studio-photo')).at(-1);
  if (reduceMotion.matches) {
    frame.replaceWith(photo);
  } else {
    studioView.insertBefore(photo, studioView.querySelector('.studio-caption'));
    photo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 340, easing: 'ease-out' })
      .finished.then(() => frame.remove(), () => frame.remove());
  }
  studioPhotoIndex = index;
  studioThumbs.forEach((item, position) => item.setAttribute('aria-pressed', String(position === index)));
  studioView.querySelector('.studio-photo-name').textContent = caption;
  studioView.querySelector('.studio-count').textContent = (index + 1) + ' / ' + studioThumbs.length;
}

studioThumbs.forEach((thumb, index) => thumb.addEventListener('click', () => showStudioPhoto(index)));
function stepStudioPhoto(offset) {
  showStudioPhoto((studioPhotoIndex + offset + studioThumbs.length) % studioThumbs.length);
}
document.querySelectorAll('[data-studio-step]').forEach(button => {
  button.addEventListener('click', () => stepStudioPhoto(Number(button.dataset.studioStep)));
});
studioView.closest('.studio-gallery').addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  stepStudioPhoto(event.key === 'ArrowLeft' ? -1 : 1);
});
document.querySelector('.studio-next').addEventListener('click', () => {
  stepStudioPhoto(1);
  const bounds = studioView.getBoundingClientRect();
  const header = document.querySelector('.header').getBoundingClientRect();
  if (bounds.top < header.bottom || bounds.bottom > innerHeight) {
    studioView.scrollIntoView({ behavior: reduceMotion.matches ? 'instant' : 'smooth', block: 'start' });
  }
});

document.querySelectorAll('.faq-card').forEach(card => {
  const trigger = card.querySelector('button');
  const answer = card.querySelector('.faq-answer');
  trigger.addEventListener('click', () => {
    const opening = trigger.getAttribute('aria-expanded') === 'false';
    trigger.setAttribute('aria-expanded', String(opening));
    answer.inert = !opening;
  });
});

if (matchMedia('(hover: hover) and (pointer: fine)').matches && !reduceMotion.matches) {
  document.querySelectorAll('.person, .gift-paper').forEach(card => {
    card.addEventListener('pointermove', event => {
      const bounds = card.getBoundingClientRect();
      card.style.setProperty('--pointer-x', (event.clientX - bounds.left) + 'px');
      card.style.setProperty('--pointer-y', (event.clientY - bounds.top) + 'px');
    });
  });
}

const reviewRows = document.querySelector('.review-rows');
const reviewDialog = document.querySelector('#review-dialog');
const reviewToggle = document.querySelector('.review-toggle');
let pauseReviews = false;
reviewRows.querySelectorAll('.review-group').forEach(group => {
  const duplicate = group.cloneNode(true);
  duplicate.setAttribute('aria-hidden', 'true');
  duplicate.querySelectorAll('button').forEach(button => { button.tabIndex = -1; });
  duplicate.classList.add('review-duplicate');
  group.after(duplicate);
});
function updateReviewMotion() {
  const moving = !pauseReviews && !reduceMotion.matches;
  reviewRows.classList.toggle('moving', moving);
  reviewToggle.hidden = reduceMotion.matches;
  reviewToggle.setAttribute('aria-pressed', String(pauseReviews));
  reviewToggle.textContent = moving ? 'Остановить движение' : 'Возобновить движение';
  reviewRows.querySelectorAll('.review-duplicate').forEach(group => { group.hidden = !moving; });
}
reviewToggle.addEventListener('click', () => {
  pauseReviews = !pauseReviews;
  updateReviewMotion();
});
reduceMotion.addEventListener('change', updateReviewMotion);
updateReviewMotion();
reviewRows.addEventListener('click', event => {
  const card = event.target.closest('[data-review]');
  if (!card) return;
  reviewDialog.querySelector('#review-title').textContent = card.querySelector('strong').textContent;
  reviewDialog.querySelector('.review-dialog-source').textContent = card.querySelector('.review-source').textContent;
  reviewDialog.querySelector('blockquote').textContent = card.querySelector('.review-quote').textContent;
  reviewDialog.querySelector('.review-context').textContent = card.dataset.review;
  reviewDialog.showModal();
});
reviewDialog.querySelector('.review-close').addEventListener('click', () => reviewDialog.close());
