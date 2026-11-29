// Capylumei album viewer: click a photo to enlarge it; arrows, swipe and Esc work.
// Without JavaScript every photo is a plain link to its large image.
(() => {
  const dialog = document.querySelector('.viewer');
  const links = Array.from(document.querySelectorAll('.tile > a'));
  if (!dialog || typeof dialog.showModal !== 'function' || links.length === 0) return;

  const stage = dialog.querySelector('.viewer__stage');
  const image = dialog.querySelector('.viewer__img');
  const count = dialog.querySelector('.viewer__count');
  const caption = dialog.querySelector('.viewer__caption');
  const original = dialog.querySelector('.viewer__orig');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const items = links.map((link) => {
    const figure = link.closest('figure');
    const text = Array.from(figure.querySelector('figcaption').childNodes)
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent)
      .join('')
      .trim();
    return {
      id: figure.id,
      link,
      src: link.getAttribute('href'),
      still: link.dataset.still || '',
      original: link.dataset.original || link.getAttribute('href'),
      download: link.dataset.download || '',
      max: Number(link.dataset.max) || 0,
      alt: link.querySelector('img').alt,
      caption: text,
    };
  });

  const total = items.length;
  const pad = (n) => String(n).padStart(2, '0');
  let index = 0;
  let suppressClick = false;

  image.draggable = false;
  image.addEventListener('load', () => image.classList.remove('is-loading'));
  image.addEventListener('error', () => image.classList.remove('is-loading'));

  function sourceOf(item) {
    return reduceMotion.matches && item.still ? item.still : item.src;
  }

  function preload(item) {
    const img = new Image();
    img.src = sourceOf(item);
  }

  function show(i) {
    index = (i + total) % total;
    const item = items[index];
    const src = sourceOf(item);
    if (image.getAttribute('src') !== src) {
      image.classList.add('is-loading');
      image.src = src;
      if (image.complete && image.naturalWidth) image.classList.remove('is-loading');
    }
    image.alt = item.alt;
    image.style.maxWidth = item.max ? `min(100%, ${item.max}px)` : '';
    count.textContent = `${pad(index + 1)} / ${pad(total)}`;
    caption.textContent = item.caption;
    original.href = item.original;
    original.setAttribute('download', item.download);
    preload(items[(index + 1) % total]);
    preload(items[(index - 1 + total) % total]);
  }

  function setHash(push) {
    const url = `${location.pathname}${location.search}#${encodeURIComponent(items[index].id)}`;
    if (push) history.pushState({ viewer: true }, '', url);
    else history.replaceState(history.state, '', url);
  }

  function open(i, push) {
    show(i);
    if (!dialog.open) dialog.showModal();
    setHash(push);
  }

  function step(delta) {
    show(index + delta);
    setHash(false);
  }

  function hide() {
    if (!dialog.open) return;
    dialog.close();
    items[index].link.focus();
  }

  function requestClose() {
    if (history.state && history.state.viewer) {
      history.back(); // popstate hides the viewer, so the phone's back button also closes it
    } else {
      hide();
      history.replaceState(null, '', `${location.pathname}${location.search}`);
    }
  }

  function indexFromHash() {
    let id = '';
    try {
      id = decodeURIComponent(location.hash.slice(1));
    } catch (error) {
      return -1;
    }
    return items.findIndex((item) => item.id === id);
  }

  links.forEach((link, i) => {
    link.addEventListener('click', (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      open(i, true);
    });
  });

  dialog.querySelector('.viewer__prev').addEventListener('click', () => step(-1));
  dialog.querySelector('.viewer__next').addEventListener('click', () => step(1));
  dialog.querySelector('.viewer__close').addEventListener('click', requestClose);

  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    requestClose();
  });

  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      step(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      step(-1);
    }
  });

  // Tapping the dark area around the photo closes the viewer.
  stage.addEventListener('click', (event) => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    if (event.target === stage) requestClose();
  });

  // Horizontal swipe on touch screens.
  let startX = null;
  let startY = 0;
  stage.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' || !event.isPrimary) return;
    startX = event.clientX;
    startY = event.clientY;
  });
  stage.addEventListener('pointerup', (event) => {
    if (startX === null) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    startX = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 400);
      step(dx < 0 ? 1 : -1);
    }
  });
  stage.addEventListener('pointercancel', () => { startX = null; });

  window.addEventListener('popstate', () => {
    const i = indexFromHash();
    if (i >= 0) {
      show(i);
      if (!dialog.open) dialog.showModal();
    } else {
      hide();
    }
  });

  // A link to a single photo (capylumei.com/#snow-slide) opens it directly.
  const initial = indexFromHash();
  if (initial >= 0) open(initial, false);
})();
