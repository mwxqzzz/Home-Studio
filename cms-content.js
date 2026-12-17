const priceKeys = ['men', 'women', 'color', 'manicure', 'pedicure', 'brows'];

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function replaceText(node, text) {
  for (const child of [...node.childNodes]) {
    if (child.nodeType === Node.TEXT_NODE) child.remove();
  }
  node.append(text ?? '');
}

export function mediaPath(path) {
  if (typeof path !== 'string') return '';
  const local = path.replace(/^\/Home-Studio\//, '').replace(/^\//, '');
  return /^assets\//.test(local) ? local.split('/').map(part => encodeURIComponent(decodePart(part))).join('/') : '';
}

function decodePart(part) {
  try { return decodeURIComponent(part); } catch { return part; }
}

export function isVideo(path) {
  return /\.(mp4|webm)$/i.test(path);
}

function phoneHref(phone) {
  const number = (phone ?? '').replace(/[^+\d]/g, '');
  return /^\+?\d{5,}$/.test(number) ? 'tel:' + number : '';
}

function updateTeam({ staff = [] }) {
  const track = document.querySelector('#team-cards');
  const template = track.firstElementChild;
  const progress = document.querySelector('.team-progress');
  const works = new Map();
  const cards = staff.map((person, index) => {
    const card = template.cloneNode(true);
    const name = [person.firstName, person.lastName].filter(Boolean).join(' ');
    card.querySelector('h3').textContent = name;
    const lead = card.querySelector('.person-lead > div');
    lead.querySelector('p').textContent = person.specialty ?? '';
    const phone = phoneHref(person.phone);
    if (phone) {
      const link = element('a', 'person-phone', person.phone);
      link.href = phone;
      lead.append(link);
    }
    const avatar = card.querySelector('.person-avatar');
    const photo = mediaPath(person.photo);
    if (photo) avatar.src = photo;
    else avatar.remove();
    const portfolio = (person.works ?? []).map(work => ({
      src: mediaPath(work.file),
      caption: work.caption
    })).filter(work => work.src);
    const galleryId = 'cms-' + index;
    works.set(galleryId, portfolio);
    const sample = card.querySelector('.person-sample');
    const previews = portfolio.filter(work => !isVideo(work.src)).slice(0, 2);
    sample.replaceChildren(...previews.map(work => {
      const image = element('img');
      image.src = work.src;
      image.alt = work.caption || 'Пример работы: ' + name;
      image.loading = 'lazy';
      return image;
    }));
    if (!previews.length) sample.remove();
    const button = card.querySelector('.gallery-toggle');
    if (portfolio.length) button.dataset.teamGallery = galleryId;
    else button.remove();
    return card;
  });
  track.replaceChildren(...cards);
  progress.replaceChildren(...cards.map((card, index) => {
    const button = element('button');
    button.type = 'button';
    button.dataset.teamIndex = index;
    button.setAttribute('aria-label', card.querySelector('h3').textContent);
    if (!index) button.setAttribute('aria-current', 'true');
    return button;
  }));
  document.querySelector('.team-navigation').style.display = cards.length < 2 ? 'none' : '';
  document.querySelector('.team-section').hidden = !cards.length;
  return works;
}

function updateInterior({ photos = [] }) {
  const gallery = document.querySelector('.studio-gallery');
  const frame = gallery.querySelector('.studio-photo');
  const thumbs = gallery.querySelector('.studio-thumbs');
  const template = thumbs.firstElementChild;
  const items = photos.map(photo => ({
    src: mediaPath(photo.photo), caption: photo.caption || 'Интерьер салона'
  })).filter(photo => photo.src);
  thumbs.replaceChildren(...items.map(({ src, caption }, index) => {
    const button = template.cloneNode(true);
    button.querySelector('img').src = src;
    button.querySelector('span').textContent = caption;
    button.setAttribute('aria-label', caption + ', фото ' + (index + 1));
    button.setAttribute('aria-pressed', String(index === 0));
    return button;
  }));
  if (items.length) {
    frame.src = items[0].src;
    frame.alt = items[0].caption;
    gallery.querySelector('.studio-photo-name').textContent = items[0].caption;
    gallery.querySelector('.studio-count').textContent = '1 / ' + items.length;
  }
  if (!items.length) gallery.style.display = 'none';
  if (items.length < 2) {
    gallery.querySelector('.studio-controls').style.display = 'none';
    const next = document.querySelector('.studio-next');
    if (next) next.style.display = 'none';
  }
}

function setLink(link, value) {
  if (!link) return;
  if (/^https:\/\/\S+$/i.test(value ?? '')) link.href = value;
  else link.hidden = true;
}

function updateContacts(data) {
  const address = document.querySelector('#contacts address');
  const footer = document.querySelector('.footer a[href="#contacts"]');
  address.querySelector('span').textContent = data.address;
  footer.textContent = data.address;
  document.querySelector('.map-pin span').textContent = data.address.replace(/^Минск,\s*/i, '');
  const mapImage = document.querySelector('.map-card img');
  const mapCard = document.querySelector('.map-card');
  mapImage.alt = 'Район студии: ' + data.address;
  replaceText(document.querySelector('#contacts .hours'), data.hours);
  const note = document.querySelector('.contact-note');
  note.textContent = data.note ?? '';
  note.hidden = !data.note;

  const phones = (data.phones ?? []).filter(phoneHref);
  for (const link of document.querySelectorAll('a[href^="tel:"]:not(.person-phone)')) {
    if (!phones.length) {
      link.removeAttribute('href');
      continue;
    }
    link.href = phoneHref(phones[0]);
    if (address.contains(link) || link.closest('.footer')) replaceText(link, phones[0]);
  }
  if (phones.length > 1) {
    for (const first of [address.querySelector('a[href^="tel:"]'), document.querySelector('.footer a[href^="tel:"]')]) {
      const links = phones.slice(1).map(phone => {
        const link = first.cloneNode(true);
        link.href = phoneHref(phone);
        replaceText(link, phone);
        return link;
      });
      first.after(...links);
    }
  }
  for (const link of document.querySelectorAll('a[href^="mailto:"]')) {
    if (data.email) {
      link.href = 'mailto:' + data.email;
      replaceText(link, data.email);
    } else link.hidden = true;
  }
  setLink(document.querySelector('.contact-actions > a'), data.directions);
  for (const link of [mapCard, document.querySelector('.map-caption a')]) setLink(link, data.map);
  for (const [key, label] of [['instagram', 'Instagram'], ['telegram', 'Telegram'], ['viber', 'Viber']]) {
    setLink(document.querySelector('#contacts .social-' + key), data[key]);
    setLink([...document.querySelectorAll('.footer a')].find(link => link.textContent === label), data[key]);
  }
  setLink(document.querySelector('.header-instagram'), data.instagram);
}

function updatePrice(key, { groups = [] }) {
  const section = document.querySelector('[data-price-group="' + key + '"]');
  const templates = [...section.children];
  const icons = new Map(templates.map(group => [group.querySelector('h3').textContent.trim(), group.querySelector('svg')]));
  section.replaceChildren(...groups.map(group => {
    const sub = element('div', 'price-sub');
    const heading = element('h3');
    const icon = icons.get(group.title) || templates[0]?.querySelector('svg');
    if (icon) heading.append(icon.cloneNode(true));
    heading.append(group.title);
    const list = element('ul');
    for (const service of group.services ?? []) {
      const row = element('li');
      const details = element('div', 'price-service');
      details.append(element('span', 'price-name', service.name));
      if (service.description) details.append(element('small', 'price-description', service.description));
      row.append(details);
      if (service.price) row.append(element('strong', '', service.price.replace(/\s+/g, '\u00a0')));
      list.append(row);
    }
    sub.append(heading, list);
    return sub;
  }));
}

function updatePromotions(data) {
  const template = document.querySelector('#promotions-template');
  if (!template || !Array.isArray(data?.promotions)) return;

  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Minsk' }).format(new Date());
  const dateFormatter = new Intl.DateTimeFormat('ru-BY', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
  });
  const cleanText = value => typeof value === 'string' ? value.trim() : '';

  const section = template.content.firstElementChild.cloneNode(true);
  const grid = section.querySelector('.promotions-grid');
  for (const promotion of data.promotions) {
    const title = cleanText(promotion?.title);
    if (!title || promotion.active === false) continue;

    const endsOn = cleanText(promotion.endsOn);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(endsOn) ? new Date(endsOn + 'T00:00:00Z') : null;
    const validDate = date && !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === endsOn;
    if (validDate && endsOn < today) continue;

    const card = element('article', 'promotion-card');
    const offer = cleanText(promotion.offer);
    if (offer) card.append(element('p', 'promotion-offer', offer));
    card.append(element('h3', 'promotion-name', title));

    const description = cleanText(promotion.description);
    if (description) card.append(element('p', 'promotion-description', description));

    if (validDate) {
      const period = element('p', 'promotion-period', 'До ');
      const time = element('time', '', dateFormatter.format(date));
      time.dateTime = endsOn;
      period.append(time);
      card.append(period);
    }

    const booking = element('a', 'button promotion-book', 'Записаться');
    booking.href = 'https://dikidi.ru/1066158';
    card.append(booking);
    grid.append(card);
  }
  if (grid.childElementCount) template.replaceWith(section);
}

async function load(name, apply) {
  try {
    const response = await fetch('content/' + name + '.json', {
      cache: 'no-cache',
      signal: AbortSignal.timeout(5500)
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return apply(await response.json());
  } catch (error) {
    console.warn('Не удалось загрузить раздел CMS:', name, error);
  }
}

export async function loadCmsContent() {
  const [works, , , , ...prices] = await Promise.all([
    load('team', updateTeam),
    load('interior', updateInterior),
    load('contacts', updateContacts),
    load('promotions', updatePromotions),
    ...priceKeys.map(key => load('price-' + key, data => {
      updatePrice(key, data);
      return true;
    }))
  ]);
  return { works, priceReady: prices.every(Boolean) };
}
