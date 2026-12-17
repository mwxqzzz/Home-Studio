import { isVideo, loadCmsContent } from './cms-content.js?v=promotions-1';
import { setupMobile } from './mobile.js?v=cms-1';

const { works: cmsWorks, priceReady } = await loadCmsContent();
const pricePdfButtons = document.querySelectorAll('[data-preview-price], [data-download-price]');
const pricePdfStatus = document.querySelector('#price-pdf-status');
if (!priceReady) pricePdfStatus.textContent = 'Прайс в PDF временно недоступен. Обновите страницу.';
pricePdfButtons.forEach(button => {
  button.disabled = !priceReady;
  button.addEventListener('click', async () => {
    const preview = button.hasAttribute('data-preview-price');
    const tab = preview ? window.open('about:blank', '_blank') : null;
    if (preview && !tab) {
      pricePdfStatus.textContent = 'Разрешите открытие новой вкладки или скачайте PDF.';
      return;
    }
    if (tab) tab.opener = null;
    pricePdfButtons.forEach(control => { control.disabled = true; });
    pricePdfStatus.textContent = 'Готовим PDF…';
    try {
      const { createPricePdf } = await import('./price-pdf.js?v=2');
      const pdf = await createPricePdf();
      if (tab && !tab.closed) tab.location.replace(pdf.output('bloburl'));
      if (!preview) pdf.save('Home-Studio-price-list.pdf');
      pricePdfStatus.textContent = '';
    } catch (error) {
      tab?.close();
      console.error(error);
      pricePdfStatus.textContent = 'Не удалось подготовить PDF. Попробуйте ещё раз.';
    } finally {
      pricePdfButtons.forEach(control => { control.disabled = false; });
    }
  });
});

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const phoneLayout = matchMedia('(max-width: 690px)');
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
  let name = id === 'booking' ? 'Онлайн-запись' : id === 'promotions' ? 'Акции' : '';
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
function selectPriceCategory(category) {
  priceCategory = category;
  priceFilters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.priceFilter === category)));
  resetPricePreview();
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
    const priceSection = document.querySelector('#choose');
    if (phoneLayout.matches) {
      priceSection.tabIndex = -1;
      priceSection.focus({ preventScroll: true });
      priceSection.scrollIntoView({ behavior: reduceMotion.matches ? 'instant' : 'smooth' });
    } else {
      priceQuery.focus({ preventScroll: true });
      priceSection.scrollIntoView({ behavior: 'instant' });
    }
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
    if (event.detail && phoneLayout.matches) {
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
  women: ['map-women-1', 'olga-2', 'olga-4', 'tomasheva-1', 'tomasheva-5', 'tomasheva-6', 'map-women-2', 'map-women-3', 'map-women-4', 'map-women-5'],
  color: ['elena-5', ...series('elena', 4), 'olga-3', 'olga-5', 'tomasheva-2', 'tomasheva-3', 'tomasheva-4', 'tomasheva-7', ...series('map-color', 5)],
  manicure: ['natalia-10', ...[1, 2, 3, 5, 9].map(index => 'natalia-' + index), 'map-manicure-1'],
  pedicure: [4, 6, 7, 8].map(index => 'natalia-' + index),
  brows: ['olga-1', ...series('brows', 10)],
  elena: series('elena', 5),
  natalia: series('natalia', 22),
  olga: series('olga', 22),
  tomasheva: series('tomasheva', 23)
};

document.querySelectorAll('.inline-gallery').forEach(root => {
  const photos = galleries[root.dataset.gallery];
  const stage = root.querySelector('.gallery-stage');
  const controls = root.querySelector('.gallery-controls');
  const count = controls.querySelector('span');
  let current = 0;
  let touchX;
  let touchY;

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
    if (!offset && root.closest('[hidden]')) image.loading = 'lazy';
    image.src = 'assets/gallery/' + photos[index] + '.jpg';
    image.alt = subject + ', фото ' + (index + 1);
    image.style.setProperty('--photo-offset', offset < 0 ? '-14px' : '14px');

    function displayPhoto() {
      if (latestPhoto !== image) return;
      if (image.naturalWidth) fitStage(image);
      stage.replaceChildren(image);
      count.textContent = (index + 1) + ' / ' + photos.length;
    }

    if (offset) {
      image.decode().then(displayPhoto, () => {});
    } else {
      displayPhoto();
      if (!image.naturalWidth) {
        image.addEventListener('load', () => {
          if (latestPhoto === image) fitStage(image);
        }, { once: true });
      }
    }
  }

  controls.hidden = photos.length < 2;
  showPhoto();
  controls.addEventListener('click', event => {
    const direction = event.target.closest('[data-photo]')?.dataset.photo;
    if (direction) showPhoto(Number(direction));
  });
  root.addEventListener('keydown', event => {
    if (photos.length < 2 || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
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
  if (!teamCards.length) return;
  const left = teamTrack.getBoundingClientRect().left;
  const distances = teamCards.map(card => Math.abs(card.getBoundingClientRect().left - left));
  const visibleSlide = distances.indexOf(Math.min(...distances));
  teamSlide = visibleSlide;
  teamSteps.forEach((button, index) => {
    if (index === teamSlide) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  });
  teamArrows[0].disabled = teamSlide === 0;
  teamArrows[1].disabled = teamSlide === teamCards.length - 1;
}

function scrollToTeamCard(index) {
  if (!teamCards[index]) return;
  teamTrack.scrollTo({
    left: teamTrack.scrollLeft + teamCards[index].getBoundingClientRect().left - teamTrack.getBoundingClientRect().left,
    behavior: reduceMotion.matches ? 'instant' : 'smooth'
  });
}

teamTrack.addEventListener('scroll', updateTeamSlide, { passive: true });
teamSteps.forEach(button => button.addEventListener('click', () => scrollToTeamCard(Number(button.dataset.teamIndex))));
teamArrows.forEach(button => button.addEventListener('click', () => scrollToTeamCard(teamSlide + Number(button.dataset.teamStep))));

const teamViewer = document.querySelector('#team-viewer');
const teamViewerTitle = teamViewer.querySelector('h3');
const teamViewerStage = teamViewer.querySelector('.team-viewer-stage');
const teamViewerCount = teamViewer.querySelector('.team-viewer-progress span');
const teamViewerPreviews = teamViewer.querySelectorAll('[data-team-preview]');
const teamViewerClose = teamViewer.querySelector('.team-viewer-close');
let activeTeamGallery;
let teamPhoto = 0;
let teamPhotoRequest = 0;

function swapTeamPhoto(slot, image, direction) {
  const previous = slot.lastElementChild;
  previous?.querySelector('video')?.pause();
  const frame = document.createElement('div');
  frame.className = 'team-photo-frame';
  frame.append(image);
  const isCenter = slot === teamViewerStage;
  if (isCenter && image instanceof HTMLImageElement) frame.style.setProperty('--team-work', 'url("' + image.src + '")');
  slot.replaceChildren(frame);
  if (!previous || !direction || reduceMotion.matches) return;

  previous.setAttribute('aria-hidden', 'true');
  slot.prepend(previous);
  const travel = isCenter ? 10 : 7;
  const options = { duration: 560, easing: 'cubic-bezier(.22, 1, .36, 1)' };
  const from = { opacity: 0, transform: 'translateX(' + direction * travel + '%) scale(.97)' };
  const to = { opacity: 1, transform: 'translateX(0) scale(1)' };
  if (isCenter) {
    from.filter = 'blur(4px)';
    to.filter = 'blur(0px)';
  }
  frame.animate([from, to], options);
  previous.animate([
    { opacity: 1, transform: 'translateX(0) scale(1)' },
    { opacity: 0, transform: 'translateX(' + -direction * travel + '%) scale(.97)' }
  ], options).finished.then(() => previous.remove(), () => previous.remove());
}

async function renderTeamPhoto(offset = 0) {
  const trigger = activeTeamGallery;
  if (!trigger) return;
  const gallery = trigger.dataset.teamGallery;
  const photos = cmsWorks?.get(gallery) ?? fallbackTeamWorks(trigger, gallery);
  if (!photos.length) return;
  const indexAt = index => (index + photos.length) % photos.length;
  teamPhoto = indexAt(teamPhoto + offset);
  const index = teamPhoto;
  const request = ++teamPhotoRequest;
  async function loadPhoto(photoIndex, active) {
    const { src, caption } = photos[indexAt(photoIndex)];
    if (isVideo(src)) {
      if (!active) {
        const preview = document.createElement('span');
        preview.textContent = 'Видео';
        return preview;
      }
      const video = document.createElement('video');
      video.src = src;
      video.controls = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.setAttribute('aria-label', caption || teamViewerTitle.textContent + ', видео');
      return video;
    }
    const photo = new Image();
    photo.src = src;
    photo.alt = active ? caption || teamViewerTitle.textContent + ', фото ' + (index + 1) : '';
    try { await photo.decode(); } catch { return null; }
    return photo;
  }
  const [image, ...neighbors] = await Promise.all([
    loadPhoto(index, true),
    ...Array.from(teamViewerPreviews, slot => loadPhoto(index + Number(slot.dataset.teamPreview)))
  ]);
  if (!image || request !== teamPhotoRequest || activeTeamGallery !== trigger) return;
  const direction = Math.sign(offset);
  swapTeamPhoto(teamViewerStage, image, direction);
  teamViewerCount.textContent = String(index + 1).padStart(2, '0') + ' / ' + String(photos.length).padStart(2, '0');
  teamViewerPreviews.forEach((slot, i) => {
    const neighbor = neighbors[i];
    if (!neighbor) { slot.replaceChildren(); return; }
    swapTeamPhoto(slot, neighbor, direction);
  });
}

function fallbackTeamWorks(trigger, gallery) {
  const works = galleries[gallery] ?? [];
  const previews = [...trigger.closest('.person').querySelectorAll('.person-sample img')]
    .map(image => image.src.split('/').at(-1).replace(/\.jpg$/, ''))
    .filter(photo => works.includes(photo));
  return [...new Set([...previews, ...works])].map(photo => ({ src: 'assets/gallery/' + photo + '.jpg' }));
}

function closeTeamViewer(restoreFocus) {
  const trigger = activeTeamGallery;
  if (!trigger) return;
  teamViewerStage.querySelector('video')?.pause();
  teamViewer.inert = true;
  trigger.setAttribute('aria-expanded', 'false');
  activeTeamGallery = undefined;
  if (restoreFocus) {
    if (phoneLayout.matches) {
      trigger.focus({ preventScroll: true });
      trigger.scrollIntoView({ behavior: reduceMotion.matches ? 'instant' : 'smooth', block: 'nearest' });
    } else {
      trigger.focus();
    }
  }
}

teamTrack.querySelectorAll('[data-team-gallery]').forEach(trigger => {
  const card = trigger.closest('.person');
  card.addEventListener('click', event => {
    const control = event.target.closest('button, a');
    if (control && control !== trigger) return;
    if (activeTeamGallery === trigger) {
      closeTeamViewer(false);
      return;
    }
    closeTeamViewer(false);
    activeTeamGallery = trigger;
    teamPhoto = 0;
    trigger.setAttribute('aria-expanded', 'true');
    teamViewerTitle.textContent = card.querySelector('h3').textContent;
    teamViewerStage.replaceChildren();
    teamViewerPreviews.forEach(preview => preview.replaceChildren());
    teamViewerCount.textContent = '';
    teamViewer.inert = false;
    renderTeamPhoto();
    teamViewerClose.focus({ preventScroll: true });
    teamViewer.scrollIntoView({ behavior: reduceMotion.matches ? 'instant' : 'smooth', block: 'nearest' });
  });
});
teamViewerClose.addEventListener('click', () => closeTeamViewer(true));
teamViewer.querySelectorAll('[data-team-photo]').forEach(button => {
  button.addEventListener('click', () => renderTeamPhoto(Number(button.dataset.teamPhoto)));
});
teamViewer.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    closeTeamViewer(true);
  } else if (event.target.tagName !== 'VIDEO' && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault();
    renderTeamPhoto(event.key === 'ArrowLeft' ? -1 : 1);
  }
});
let teamSwipe;
teamViewerStage.addEventListener('touchstart', event => {
  const touch = event.changedTouches[0];
  teamSwipe = { x: touch.clientX, y: touch.clientY };
}, { passive: true });
teamViewerStage.addEventListener('touchend', event => {
  if (!teamSwipe) return;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - teamSwipe.x;
  if (Math.abs(dx) > Math.max(36, Math.abs(touch.clientY - teamSwipe.y))) renderTeamPhoto(dx > 0 ? -1 : 1);
  teamSwipe = undefined;
}, { passive: true });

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
  if (studioThumbs.length < 2) return;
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

const reviewRows = document.querySelector('.review-rows');
const reviewDialog = document.querySelector('#review-dialog');
reviewRows.querySelectorAll('.review-group').forEach(group => {
  const duplicate = group.cloneNode(true);
  duplicate.setAttribute('aria-hidden', 'true');
  duplicate.querySelectorAll('button').forEach(button => { button.tabIndex = -1; });
  duplicate.classList.add('review-duplicate');
  group.after(duplicate);
  const reserve = duplicate.cloneNode(true);
  reserve.classList.add('review-duplicate-extra');
  duplicate.after(reserve);
});
function updateReviewMotion() {
  const moving = !reduceMotion.matches;
  reviewRows.classList.toggle('moving', moving);
  reviewRows.querySelectorAll('.review-duplicate').forEach(group => { group.hidden = !moving; });
}
reduceMotion.addEventListener('change', updateReviewMotion);
updateReviewMotion();
reviewRows.addEventListener('click', event => {
  const card = event.target.closest('[data-review]');
  if (!card) return;
  reviewDialog.querySelector('#review-title').textContent = card.querySelector('strong').textContent;
  reviewDialog.querySelector('.initials').textContent = card.querySelector('.initials').textContent;
  reviewDialog.querySelector('.review-dialog-source').textContent = card.querySelector('.review-source').textContent;
  reviewDialog.querySelector('blockquote').textContent = card.querySelector('.review-quote').textContent;
  reviewDialog.querySelector('.review-context').textContent = card.dataset.review;
  reviewDialog.showModal();
});
reviewDialog.querySelector('.review-close').addEventListener('click', () => reviewDialog.close());

const pointerInput = matchMedia('(hover: hover) and (pointer: fine)');
const desktopLayout = matchMedia('(min-width: 691px)');
const surfaces = '.service-tab, .service-panel, .price-results, .price-sub li, .gift-paper, .person, .team-viewer-card, .faq-card, .studio-thumb, .map-card, .studio-view';
document.querySelectorAll(surfaces).forEach(surface => {
  surface.classList.add('pointer-surface');
  const sheen = document.createElement('span');
  sheen.className = 'pointer-sheen';
  sheen.setAttribute('aria-hidden', 'true');
  surface.append(sheen);
});

const heroScene = document.querySelector('.hero-scene');
const heroSection = heroScene.closest('.hero');
const heroLight = document.querySelector('#hero-pointer-light');
const heroWarp = document.querySelector('#hero-ribbon-warp feDisplacementMap');
const heroFlow = document.querySelector('#hero-ribbon-warp feTurbulence');
const heroLetters = [...heroScene.querySelectorAll('#hero-metal-cut path')];
const metalProximity = [[-24, 0], [24, 0], [0, -24], [0, 24], [-17, -17], [17, -17], [-17, 17], [17, 17]];
const petals = document.querySelector('.hero-petals');
const desktopArt = heroScene.querySelectorAll('[data-desktop-art]');
let loadingDesktopArt = false;

async function loadDesktopArt() {
  if (!desktopLayout.matches || loadingDesktopArt) return;
  loadingDesktopArt = true;
  const image = new Image();
  image.src = desktopArt[0].dataset.desktopArt;
  try {
    await image.decode();
    desktopArt.forEach(layer => layer.setAttribute('href', image.src));
    heroScene.classList.add('layers-ready');
  } catch {
    loadingDesktopArt = false;
  }
}

const silk = [
  [[982,529,529],[1001,384,463],[1084,327,407],[1184,312,390],[1300,349,417],[1415,368,430],[1515,345,415],[1550,330,396],[1578,316,318]],
  [[1437,640,640],[1517,608,638],[1619,580,622],[1736,522,587],[1841,480,557],[1936,476,550],[2034,502,578],[2085,538,576],[2114,551,551]]
].map((anchors, index) => {
  const group = document.querySelector(index ? '.hero-satin-front' : '.hero-satin-back');
  return { anchors, group, surface: group.querySelector('path'), weave: group.querySelector('.hero-satin-weave'),
    fold: group.querySelector('.hero-satin-fold'), edges: group.querySelector('.hero-satin-edges'),
    strength: 0, target: 0, center: .5, targetCenter: .5, lift: 0, targetLift: 0 };
});
let silkFrame;
let silkTick;
let silkPointer;
let bouquetVisible = false;
let petalTimer;

function silkCurve(points) {
  return points.slice(1).map(([x, y], index) => {
    const [xa, ya] = points[index];
    const [xb, yb] = points[Math.max(0, index - 1)];
    const [xc, yc] = points[Math.min(points.length - 1, index + 2)];
    return 'C' + [xa + (x - xb) / 6, ya + (y - yb) / 6, x - (xc - xa) / 6, y - (yc - ya) / 6, x, y].map(n => n.toFixed(1)).join(' ');
  }).join('');
}

function drawSilk(ribbon, front) {
  const top = [];
  const bottom = [];
  const fold = [];
  ribbon.anchors.forEach(([x, high, low], index) => {
    const u = index / (ribbon.anchors.length - 1);
    const loose = front ? .35 + .65 * u : Math.pow(1 - u, 1.6);
    const distance = u - ribbon.center;
    const local = Math.exp(-Math.pow(distance * 3.4, 2));
    const bend = ribbon.strength * loose * local * (ribbon.lift + 20 * Math.sin(distance * 5));
    const drift = ribbon.strength * loose * local * 18 * (ribbon.center - .5);
    const twist = ribbon.strength * loose * local * Math.sin(distance * 6);
    const spread = (low - high) * .16 * twist;
    top.push([x + drift, high + bend - spread]);
    bottom.push([x + drift, low + bend + spread]);
    fold.push([x + drift, high + bend + (low - high) * (.37 + .16 * twist)]);
  });
  const reverse = bottom.slice().reverse();
  const upper = 'M' + top[0].join(' ') + silkCurve(top);
  const lower = 'M' + reverse[0].join(' ') + silkCurve(reverse);
  const outline = upper + lower.replace('M', 'L') + 'Z';
  ribbon.surface.setAttribute('d', outline);
  ribbon.weave.setAttribute('d', outline);
  ribbon.fold.setAttribute('d', 'M' + fold[0].join(' ') + silkCurve(fold));
  ribbon.edges.setAttribute('d', upper + lower);
}

function animateSilk(time) {
  const dt = silkTick === undefined ? 16 : Math.min(40, time - silkTick);
  silkTick = time;
  let moving = false;
  silk.forEach((ribbon, index) => {
    const ease = 1 - Math.exp(-dt / (ribbon.target ? 85 : 170));
    for (const [key, target, tolerance] of [
      ['strength', ribbon.target, .004], ['center', ribbon.targetCenter, .002], ['lift', ribbon.targetLift, .15]
    ]) {
      const delta = target - ribbon[key];
      if (Math.abs(delta) <= tolerance) ribbon[key] = target;
      else {
        ribbon[key] += delta * ease;
        moving = true;
      }
    }
    drawSilk(ribbon, index === 1);
  });
  silkFrame = moving ? requestAnimationFrame(animateSilk) : undefined;
  if (silkFrame === undefined) silkTick = undefined;
}

function updateSilkTargets() {
  if (!desktopLayout.matches || reduceMotion.matches || !heroScene.classList.contains('layers-ready')) return;
  const bounds = heroSection.getBoundingClientRect();
  const scroll = bounds.bottom > 0 ? limitedUnit(-bounds.top / bounds.height) : 0;
  const { u, v } = silkPointer ?? { u: .5, v: .5 };
  silk.forEach((ribbon, index) => {
    ribbon.target = silkPointer ? 1 : Math.min(1, scroll * 3);
    ribbon.targetCenter = limitedUnit(.18 + u * .64 + scroll * .16);
    ribbon.targetLift = (v - .5) * 55 + scroll * (index ? 29 : -29);
  });
  if (silkFrame === undefined && silk.some(ribbon => ribbon.target || ribbon.strength)) {
    silkFrame = requestAnimationFrame(animateSilk);
  }
}

function dropPetals(y) {
  const blooms = [[1997,237], [2044,193], [2085,224], [1950,340], [2027,355], [2109,370], [2150,271]];
  blooms.sort((a, b) => Math.abs(a[1] - y) - Math.abs(b[1] - y)).slice(0, 2).forEach(([x, top], index) => {
    const petal = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    petal.setAttribute('d', 'M0 0C-3 -2 -5 1 -3 4S3 7 5 3C4 0 2 -1 0 0Z');
    petal.setAttribute('fill', ['#fff4df', '#f9e3cd', '#ffe8d9'][index % 3]);
    petal.style.transform = 'translate(' + x + 'px,' + top + 'px)';
    petals.append(petal);
    petal.animate([
      { opacity: 0, transform: 'translate(' + x + 'px,' + top + 'px) rotate(0deg)' },
      { opacity: .9, offset: .16 },
      { opacity: .75, offset: .68, transform: 'translate(' + (x - 19 - index * 5) + 'px,' + (top + 82) + 'px) rotate(126deg)' },
      { opacity: 0, transform: 'translate(' + (x + 12 - index * 6) + 'px,' + (top + 169 + index * 12) + 'px) rotate(255deg)' }
    ], { duration: 2050 + index * 180, delay: index * 115, easing: 'linear' }).finished.then(() => petal.remove(), () => petal.remove());
  });
}

function syncPetals() {
  const play = bouquetVisible && desktopLayout.matches && !reduceMotion.matches && !document.hidden;
  if (play && petalTimer === undefined) {
    petalTimer = window.setInterval(() => {
      if (heroScene.classList.contains('layers-ready')) dropPetals(175 + Math.random() * 210);
    }, 2400);
  } else if (!play && petalTimer !== undefined) {
    window.clearInterval(petalTimer);
    petalTimer = undefined;
    petals.replaceChildren();
  }
}

new IntersectionObserver(([entry]) => {
  bouquetVisible = entry.isIntersecting;
  syncPetals();
}).observe(heroScene);
document.addEventListener('visibilitychange', syncPetals);
desktopLayout.addEventListener('change', syncPetals);
reduceMotion.addEventListener('change', syncPetals);

function moveHeroLayers(x, y) {
  const point = new DOMPoint(x, y);
  const canLightMetal = x >= 1250 && x <= 1825 && y >= 130 && y <= 585 && !silk[1].surface.isPointInFill(point);
  const onMetal = canLightMetal && heroLetters.some(letter => letter.isPointInFill(point));
  const nearMetal = canLightMetal && !onMetal && metalProximity.some(([dx, dy]) => {
    const nearby = new DOMPoint(x + dx, y + dy);
    return heroLetters.some(letter => letter.isPointInFill(nearby));
  });
  heroScene.classList.toggle('metal-hover', onMetal);
  heroScene.classList.toggle('metal-near', nearMetal);
  if (onMetal || nearMetal) {
    heroLight.setAttribute('cx', x.toFixed(1));
    heroLight.setAttribute('cy', y.toFixed(1));
  }
  heroScene.classList.toggle('bouquet-hover', x > 1875 && x < 2172 && y > 155 && y < 452);
}

silk.forEach((ribbon, index) => drawSilk(ribbon, index === 1));
loadDesktopArt();
const limitedUnit = value => Math.min(1, Math.max(0, value));
let pointerSection;
let pointerSurface;
let pointerPosition;
let pointerFrame;

function paintPointer() {
  pointerFrame = undefined;
  const { x, y, surface, section } = pointerPosition;
  if (pointerSection !== section) {
    pointerSection?.classList.remove('pointer-in');
    pointerSection = section;
  }
  if (pointerSurface !== surface) {
    if (pointerSurface?.classList.contains('gift-paper')) resetSatinTilt(pointerSurface);
    pointerSurface?.classList.remove('pointer-lit');
    pointerSurface = surface;
  }
  const bounds = section.getBoundingClientRect();
  const u = limitedUnit((x - bounds.left) / bounds.width);
  const v = limitedUnit((y - bounds.top) / bounds.height);
  section.style.setProperty('--decor-x', (100 * u).toFixed(2) + '%');
  section.style.setProperty('--decor-y', (100 * v).toFixed(2) + '%');
  section.style.setProperty('--drift-x', ((u - .5) * 36).toFixed(2) + 'px');
  section.style.setProperty('--drift-y', ((v - .5) * 24).toFixed(2) + 'px');
  section.classList.add('pointer-in');
  if (surface) {
    if (surface.classList.contains('gift-paper')) {
      const card = surface.getBoundingClientRect();
      const xRatio = limitedUnit((x - card.left) / card.width);
      const yRatio = limitedUnit((y - card.top) / card.height);
      surface.style.setProperty('--satin-tilt-x', ((.5 - yRatio) * 13).toFixed(1) + 'deg');
      surface.style.setProperty('--satin-tilt-y', ((xRatio - .5) * 15).toFixed(1) + 'deg');
      surface.style.setProperty('--satin-x', (xRatio * 100).toFixed(1) + '%');
      surface.style.setProperty('--satin-y', (yRatio * 100).toFixed(1) + '%');
    }
    if (!desktopLayout.matches) {
      const card = surface.getBoundingClientRect();
      surface.style.setProperty('--surface-x', (x - card.left) + 'px');
      surface.style.setProperty('--surface-y', (y - card.top) + 'px');
    }
    surface.classList.add('pointer-lit');
  }
  if (section.classList.contains('hero')) {
    const art = heroScene.getBoundingClientRect();
    const artX = (x - art.left) / art.width;
    const artY = (y - art.top) / art.height;
    if (desktopLayout.matches) {
      if (heroScene.classList.contains('layers-ready')) {
        silkPointer = { u, v };
        updateSilkTargets();
        moveHeroLayers(artX * 2172, artY * 724);
      }
    }
    else {
      heroWarp.setAttribute('scale', (6 + 10 * u + 7 * v).toFixed(1));
      heroFlow.setAttribute('baseFrequency', (.004 + u * .005).toFixed(4) + ' ' + (.012 + v * .005).toFixed(4));
    }
  }
}

function resetSatinTilt(card) {
  card.style.removeProperty('--satin-tilt-x');
  card.style.removeProperty('--satin-tilt-y');
}

function clearPointer() {
  if (pointerFrame !== undefined) cancelAnimationFrame(pointerFrame);
  pointerFrame = undefined;
  pointerSection?.classList.remove('pointer-in');
  if (pointerSurface?.classList.contains('gift-paper')) resetSatinTilt(pointerSurface);
  pointerSurface?.classList.remove('pointer-lit');
  pointerSection = undefined;
  pointerSurface = undefined;
  silkPointer = undefined;
  silk.forEach(ribbon => { ribbon.target = 0; });
  updateSilkTargets();
  if (silkFrame === undefined && silk.some(ribbon => ribbon.strength)) silkFrame = requestAnimationFrame(animateSilk);
  heroScene.classList.remove('metal-hover', 'metal-near');
  heroScene.classList.remove('bouquet-hover');
}

document.querySelectorAll('main > section').forEach(section => {
  if (!section.matches('.hero, .review-section')) {
    const filament = document.createElement('span');
    filament.className = 'section-filament';
    filament.setAttribute('aria-hidden', 'true');
    section.prepend(filament);
  }
  section.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !pointerInput.matches || reduceMotion.matches) return;
    pointerPosition = { x: event.clientX, y: event.clientY, surface: event.target.closest('.pointer-surface'), section };
    if (pointerFrame === undefined) pointerFrame = requestAnimationFrame(paintPointer);
  }, { passive: true });
  section.addEventListener('pointerleave', clearPointer);
});
pointerInput.addEventListener('change', clearPointer);
reduceMotion.addEventListener('change', clearPointer);
desktopLayout.addEventListener('change', clearPointer);
desktopLayout.addEventListener('change', loadDesktopArt);
window.addEventListener('scroll', updateSilkTargets, { passive: true });

function setupGiftCarousel() {
  const slider = document.querySelector('.gift-slider');
  if (!slider) return;

  const track = slider.querySelector('.gift-track');
  const slides = [...track.children];
  const previous = slider.querySelector('.gift-arrow-prev');
  const next = slider.querySelector('.gift-arrow-next');
  const pagination = document.querySelector('.gift-dots');
  let visible = 0;
  let active = 0;
  let pending;
  let stops = [];

  function selectStop(index) {
    active = index;
    [...pagination.children].forEach((dot, dotIndex) => {
      if (dotIndex === active) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
    previous.setAttribute('aria-disabled', String(active === 0));
    next.setAttribute('aria-disabled', String(active === stops.length - 1));
  }

  function goTo(index) {
    const target = Math.max(0, Math.min(index, stops.length - 1));
    const left = stops[target];
    if (target === pending) return;
    if (reduceMotion.matches || Math.abs(track.scrollLeft - left) < 1) {
      track.scrollTo({ left, behavior: 'instant' });
      pending = undefined;
      selectStop(target);
      return;
    }
    pending = target;
    track.scrollTo({ left, behavior: 'smooth' });
  }

  function updateLayout() {
    const count = Number(getComputedStyle(track).getPropertyValue('--gift-visible'));
    const start = visible === 0 && count === 1 ? 1 : pending ?? active;
    pending = undefined;
    const limit = track.scrollWidth - track.clientWidth;
    const origin = slides[0].offsetLeft;
    stops = slides.slice(0, slides.length - count + 1)
      .map(slide => Math.min(limit, slide.offsetLeft - origin));

    if (count !== visible) {
      visible = count;
      const focusedStop = [...pagination.children].indexOf(document.activeElement);
      pagination.replaceChildren(...stops.map((_, index) => {
        const dot = document.createElement('button');
        const first = slides[index].querySelector('.gift-value').firstChild.textContent.trim();
        const last = slides[index + visible - 1].querySelector('.gift-value').firstChild.textContent.trim();
        dot.type = 'button';
        dot.className = 'gift-dot';
        dot.setAttribute('aria-label', visible === 1 ? `Сертификат ${first} BYN` : `Сертификаты от ${first} до ${last} BYN`);
        dot.setAttribute('aria-controls', track.id);
        dot.addEventListener('click', () => goTo(index));
        return dot;
      }));
      if (focusedStop >= 0) pagination.children[Math.min(focusedStop, stops.length - 1)].focus({ preventScroll: true });
    }

    selectStop(Math.min(start, stops.length - 1));
    track.scrollTo({ left: stops[active], behavior: 'instant' });
  }

  previous.addEventListener('click', () => goTo((pending ?? active) - 1));
  next.addEventListener('click', () => goTo((pending ?? active) + 1));

  function clearPending() {
    pending = undefined;
  }

  track.addEventListener('pointerdown', clearPending, { passive: true });
  track.addEventListener('wheel', clearPending, { passive: true });
  track.addEventListener('scrollend', clearPending);
  track.addEventListener('scroll', () => {
    const left = track.scrollLeft;
    const index = stops.reduce((closest, stop, candidate) =>
      Math.abs(left - stop) < Math.abs(left - stops[closest]) ? candidate : closest, 0);
    if (index !== active) selectStop(index);
    if (pending !== undefined && Math.abs(left - stops[pending]) < 1) clearPending();
  }, { passive: true });
  track.addEventListener('keydown', event => {
    const current = pending ?? active;
    const destinations = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: stops.length - 1 };
    if (!Object.hasOwn(destinations, event.key)) return;
    event.preventDefault();
    goTo(destinations[event.key]);
  });

  slider.classList.add('is-ready');
  previous.hidden = false;
  next.hidden = false;
  pagination.hidden = false;
  updateLayout();
  new ResizeObserver(updateLayout).observe(track);
}

setupGiftCarousel();
setupMobile(reduceMotion, stepStudioPhoto);
