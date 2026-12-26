(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasIO = 'IntersectionObserver' in window;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  window.__summit = true;
  root.classList.add('js');

  /* nav: solid after scroll + mobile sheet */
  const nav = $('#nav');
  const onScroll = () => nav.classList.toggle('is-stuck', window.scrollY > 12);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const burger = $('#burger');
  const setMenu = (open) => {
    document.body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
  };
  burger.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  $$('#sheet a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  window.matchMedia('(min-width: 900px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });

  /* headlines: split into words that slide up one by one */
  const splitEls = $$('.display, .h2, .maker blockquote');
  if (!reduce) {
    splitEls.forEach((el) => {
      const text = el.textContent.trim().replace(/\s+/g, ' ');
      el.setAttribute('aria-label', text);
      el.classList.add('split');
      el.classList.remove('reveal');
      el.textContent = '';
      text.split(' ').forEach((word, i, arr) => {
        const w = document.createElement('span'); w.className = 'w'; w.setAttribute('aria-hidden', 'true');
        const inner = document.createElement('span'); inner.style.setProperty('--i', i); inner.textContent = word;
        w.appendChild(inner); el.appendChild(w);
        if (i < arr.length - 1) el.appendChild(document.createTextNode(' '));
      });
    });
  }

  /* reveal on view */
  const targets = [...$$('.reveal'), ...$$('.split')];
  if (hasIO && !reduce) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
    targets.forEach((el) => io.observe(el));
  } else {
    targets.forEach((el) => el.classList.add('in'));
  }

  /* number count-up */
  const run = (el) => {
    const end = Number(el.dataset.count), suffix = el.dataset.suffix || '';
    if (reduce) { el.textContent = end + suffix; return; }
    const t0 = performance.now(), dur = 1600;
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      el.textContent = Math.round(end * e) + (p === 1 ? suffix : '');
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if (hasIO) {
    const co = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { run(en.target); co.unobserve(en.target); } });
    }, { threshold: 0.6 });
    $$('[data-count]').forEach((el) => co.observe(el));
  }

  /* scroll-linked motion driven by visibility ratio, so it also works when scrollY is unavailable */
  if (hasIO && !reduce) {
    const thresholds = Array.from({ length: 51 }, (_, i) => i / 50);
    const hero = $('.hero');
    if (hero) {
      new IntersectionObserver((entries) => {
        const r = entries[entries.length - 1].intersectionRatio;
        hero.style.setProperty('--p', Math.max(0, Math.min(1, (1 - r) * 1.4)).toFixed(3));
      }, { threshold: thresholds }).observe(hero);
    }
    const cardIO = new IntersectionObserver((entries) => {
      entries.forEach((en) => en.target.style.setProperty('--r', Math.min(1, en.intersectionRatio * 1.5).toFixed(3)));
    }, { threshold: thresholds });
    $$('.card').forEach((c) => cardIO.observe(c));
  }

  /* tabbed tour: click, swipe, keys, and a gentle auto-advance while in view */
  const tour = $('#tour');
  if (tour) {
    const tabs = $$('.tour__tab', tour);
    const imgs = $$('#stack img');
    let cur = 0, auto = !reduce, inView = false;
    const set = (i, user) => {
      cur = (i + tabs.length) % tabs.length;
      tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === cur)); t.tabIndex = k === cur ? 0 : -1; t.classList.toggle('done', k < cur); });
      imgs.forEach((im, k) => { if (k === cur && im.loading === 'lazy') im.loading = 'eager'; im.classList.toggle('on', k === cur); });
      if (user) { auto = false; tour.classList.remove('is-auto'); }
      else if (auto) { tour.classList.remove('is-auto'); void tour.offsetWidth; tour.classList.add('is-auto'); }
    };
    tabs.forEach((t, k) => {
      t.addEventListener('click', () => set(k, true));
      t.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); set(cur + 1, true); tabs[cur].focus(); }
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); set(cur - 1, true); tabs[cur].focus(); }
      });
    });
    let x0 = null;
    const ph = $('.tour__phone', tour);
    ph.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    ph.addEventListener('touchend', (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) set(cur + (dx < 0 ? 1 : -1), true);
    }, { passive: true });
    tour.addEventListener('animationend', (e) => { if (auto && e.animationName === 'tourfill') set(cur + 1, false); });
    const pause = () => tour.classList.toggle('is-paused', !inView || tour.matches(':hover') || tour.matches(':focus-within'));
    tour.addEventListener('mouseenter', pause); tour.addEventListener('mouseleave', pause);
    tour.addEventListener('focusin', pause); tour.addEventListener('focusout', pause);
    if (hasIO) {
      new IntersectionObserver((entries) => {
        inView = entries[0].isIntersecting;
        if (inView && auto && !tour.classList.contains('is-auto')) tour.classList.add('is-auto');
        pause();
      }, { threshold: 0.4 }).observe(tour);
    }
  }
})();
