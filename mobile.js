export function setupMobile(reduceMotion, stepStudioPhoto) {
  const mobile = matchMedia('(max-width: 690px)');
  const reviewRows = document.querySelector('.review-rows');
  const animatedSections = [document.querySelector('.hero'), reviewRows];
  const visibility = new IntersectionObserver(entries => {
    entries.forEach(({ target, isIntersecting }) => {
      target.classList.toggle('mobile-offscreen', mobile.matches && !isIntersecting);
    });
  });
  let scrollLink;
  let reviewLane;
  let reviewToggle;
  let reviewCards;
  let priceFrame;
  let priceFade;
  const priceResults = document.querySelector('#price-results');

  document.querySelector('.price-categories').addEventListener('click', event => {
    if (!mobile.matches || !event.target.closest('[data-price-filter]')) return;
    const root = document.documentElement;
    // Keep the browser from anchoring to content below the results while their height changes.
    root.classList.add('mobile-price-updating');
    cancelAnimationFrame(priceFrame);
    priceFrame = requestAnimationFrame(() => {
      priceFade?.cancel();
      if (mobile.matches && !reduceMotion.matches) {
        priceFade = priceResults.animate([{ opacity: .76 }, { opacity: 1 }], {
          duration: 260,
          easing: 'ease-out'
        });
      }
      priceFrame = requestAnimationFrame(() => root.classList.remove('mobile-price-updating'));
    });
  }, { capture: true });

  function createReviewLane() {
    reviewLane = document.createElement('div');
    reviewLane.className = 'review-row mobile-review-row';
    reviewLane.setAttribute('aria-label', 'Отзывы клиентов');
    const track = document.createElement('div');
    track.className = 'review-track';
    const group = document.createElement('div');
    group.className = 'review-group';
    reviewCards = Array.from(reviewRows.querySelectorAll('.review-group:not(.review-duplicate) > .review-card'),
      card => ({ card, originalGroup: card.parentElement }));

    const copy = document.createElement('div');
    copy.className = 'review-group mobile-review-copy';
    reviewCards.forEach(({ card }) => copy.append(card.cloneNode(true)));
    copy.setAttribute('aria-hidden', 'true');
    copy.querySelectorAll('button').forEach(button => { button.tabIndex = -1; });
    track.append(group, copy);
    reviewLane.append(track);
    reviewLane.style.setProperty('--mobile-review-duration', reviewCards.length * 6.5 + 's');

    reviewToggle = document.createElement('button');
    reviewToggle.className = 'button mobile-review-toggle';
    reviewToggle.type = 'button';
    reviewToggle.textContent = 'Приостановить ленту';
    reviewToggle.addEventListener('click', () => {
      const paused = reviewLane.classList.toggle('is-paused');
      reviewToggle.textContent = paused ? 'Продолжить прокрутку' : 'Приостановить ленту';
    });
  }

  function syncMobileLayout() {
    if (!mobile.matches) {
      priceFade?.cancel();
      visibility.disconnect();
      animatedSections.forEach(section => section.classList.remove('mobile-offscreen'));
      reviewCards?.forEach(({ card, originalGroup }) => originalGroup.append(card));
      scrollLink?.remove();
      reviewLane?.remove();
      reviewToggle?.remove();
      reviewRows.classList.remove('mobile-reviews-ready');
      return;
    }

    if (!scrollLink) {
      scrollLink = document.createElement('a');
      scrollLink.className = 'hero-scroll';
      scrollLink.href = '#services';
      scrollLink.setAttribute('aria-label', 'Перейти к услугам');
      scrollLink.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 5 7 6 7-6"/><path d="m5 12 7 6 7-6"/></svg>';
      scrollLink.addEventListener('click', event => {
        event.preventDefault();
        const services = document.querySelector('#services');
        if (location.hash !== scrollLink.hash) history.pushState(null, '', scrollLink.hash);
        services.tabIndex = -1;
        services.focus({ preventScroll: true });
        services.scrollIntoView({ behavior: reduceMotion.matches ? 'instant' : 'smooth', block: 'start' });
      });
    }
    if (!reviewLane) createReviewLane();
    const group = reviewLane.querySelector('.review-group');
    reviewCards.forEach(({ card }) => group.append(card));
    document.querySelector('.hero-layout').append(scrollLink);
    reviewRows.append(reviewLane, reviewToggle);
    reviewRows.classList.add('mobile-reviews-ready');
    animatedSections.forEach(section => visibility.observe(section));
  }

  const studioView = document.querySelector('#studio-view');
  let studioSwipe;
  studioView.addEventListener('touchstart', event => {
    if (!mobile.matches || event.touches.length !== 1 || event.target.closest('button, a')) {
      studioSwipe = undefined;
      return;
    }
    const touch = event.changedTouches[0];
    studioSwipe = { id: touch.identifier, x: touch.clientX, y: touch.clientY };
  }, { passive: true });
  studioView.addEventListener('touchend', event => {
    if (!studioSwipe || !mobile.matches) return;
    const touch = Array.from(event.changedTouches).find(item => item.identifier === studioSwipe.id);
    const start = studioSwipe;
    studioSwipe = undefined;
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) >= 30 && Math.abs(dx) > Math.abs(dy) * 1.2) stepStudioPhoto(dx < 0 ? 1 : -1);
  }, { passive: true });
  studioView.addEventListener('touchcancel', () => { studioSwipe = undefined; });

  mobile.addEventListener('change', syncMobileLayout);
  syncMobileLayout();
}
