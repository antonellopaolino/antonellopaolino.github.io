const printButton = document.querySelector('#print-cv');
if (printButton) {
  printButton.hidden = false;
  printButton.addEventListener('click', () => window.print());
}

const menuToggle = document.querySelector('.menu-toggle');
if (menuToggle) {
  const header = menuToggle.closest('.site-header');
  const menu = header.querySelector('.header-menu');
  const compactMenu = window.matchMedia('(max-width: 1000px)');
  const setOpen = (open, restoreFocus = false) => {
    menu.classList.toggle('is-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    if (restoreFocus && compactMenu.matches) menuToggle.focus({ preventScroll: true });
  };
  menuToggle.hidden = false;
  header.classList.add('has-menu-toggle');
  menuToggle.addEventListener('click', () => setOpen(menuToggle.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', (event) => {
    if (event.target.closest('a')) setOpen(false, true);
  });
  // CSS can hide the focused element before the media-query callback runs.
  menu.addEventListener('focusout', (event) => {
    if (compactMenu.matches && !menu.classList.contains('is-open') && !event.relatedTarget) {
      menuToggle.focus({ preventScroll: true });
    }
  });
  menuToggle.addEventListener('focusout', (event) => {
    if (!compactMenu.matches && !event.relatedTarget) {
      header.querySelector('.wordmark').focus({ preventScroll: true });
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && compactMenu.matches && menu.classList.contains('is-open')) {
      setOpen(false, true);
    }
  });
  document.addEventListener('click', (event) => {
    if (menu.classList.contains('is-open') && !header.contains(event.target)) setOpen(false);
  });
  compactMenu.addEventListener('change', () => {
    setOpen(false, menu.contains(document.activeElement));
    if (!compactMenu.matches && document.activeElement === menuToggle) {
      header.querySelector('.wordmark').focus({ preventScroll: true });
    }
  });
}

for (const gallery of document.querySelectorAll('.research-gallery')) {
  const track = gallery.querySelector('.research-track');
  const slides = [...track.querySelectorAll('.research-figure')];
  const dotGroup = gallery.querySelector('.gallery-dots');
  const dots = [...dotGroup.querySelectorAll('.gallery-dot')];
  const status = gallery.querySelector('.gallery-status');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const stillInterval = 8000;
  let current = 0;
  let advanceTimer;
  let scrollTimer;
  let scrolling = false;
  let visible = false;
  let hovered = false;
  let scrubPointer = null;
  let touchPointer = null;
  let width = track.clientWidth;
  let wheelDistance = 0;
  let lastWheelTime = 0;
  let wheelLockedUntil = 0;

  const media = slides.map((slide) => {
    const image = slide.querySelector('img');
    const item = {
      image,
      poster: image.getAttribute('src'),
      animation: image.dataset.animation,
      duration: Number(image.dataset.duration),
      error: slide.querySelector('.animation-error'),
      failed: false,
    };
    image.addEventListener('load', () => {
      if (item === media[current]) queueAdvance();
    });
    image.addEventListener('error', () => {
      if (item.animation && image.getAttribute('src') === item.animation) {
        console.error(`Unable to load research animation: ${item.animation}`);
        item.failed = true;
        item.error.hidden = false;
        image.src = item.poster;
        queueAdvance();
      }
    });
    return item;
  });

  function queueAdvance() {
    clearTimeout(advanceTimer);
    const item = media[current];
    const rotating = visible && !document.hidden && !reducedMotion.matches && !hovered
      && !gallery.matches(':focus-within') && scrubPointer === null && touchPointer === null
      && !scrolling && item.image.complete && item.image.naturalWidth > 0;
    status.setAttribute('aria-live', rotating ? 'off' : 'polite');
    if (!rotating || slides.length < 2) return;
    const delay = item.animation && !item.failed ? Math.max(stillInterval, item.duration) : stillInterval;
    advanceTimer = setTimeout(() => {
      const next = (current + 1) % slides.length;
      goTo(next, next === 0 ? 'instant' : 'auto');
    }, delay);
  }

  function updatePlayback() {
    media.forEach((item, index) => {
      const playing = item.animation && index === current && visible
        && !document.hidden && !reducedMotion.matches && !item.failed;
      const source = playing ? item.animation : item.poster;
      if (item.image.getAttribute('src') !== source) item.image.src = source;
    });
    queueAdvance();
  }

  const offset = (index) => slides[index].offsetLeft - slides[0].offsetLeft;
  const select = (index) => {
    if (index !== current) {
      media[index].failed = false;
      if (media[index].error) media[index].error.hidden = true;
    }
    current = index;
    dots.forEach((dot, position) => dot.setAttribute('aria-current', String(position === current)));
    status.textContent = `${current + 1} of ${slides.length}`;
    updatePlayback();
  };
  const settleScroll = () => {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => {
      const nearest = slides.reduce((best, slide, index) =>
        Math.abs(offset(index) - track.scrollLeft) < Math.abs(offset(best) - track.scrollLeft) ? index : best, 0);
      scrolling = false;
      select(nearest);
    }, 120);
  };
  const goTo = (index, behavior = 'auto') => {
    scrolling = true;
    select(Math.max(0, Math.min(index, slides.length - 1)));
    track.scrollTo({ left: offset(current), behavior });
    settleScroll();
  };

  dots.forEach((dot, index) => dot.addEventListener('click', (event) => {
    // Pointer activation is handled on press so dragging can scrub across dots.
    if (event.detail === 0) goTo(index);
  }));
  const scrub = (clientX) => {
    const centers = dots.map((dot) => {
      const rect = dot.getBoundingClientRect();
      return rect.left + rect.width / 2;
    });
    const index = centers.reduce((best, center, position) =>
      Math.abs(center - clientX) < Math.abs(centers[best] - clientX) ? position : best, 0);
    if (index !== current) goTo(index);
  };
  dotGroup.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    scrubPointer = event.pointerId;
    dotGroup.setPointerCapture(event.pointerId);
    scrub(event.clientX);
    queueAdvance();
  });
  dotGroup.addEventListener('pointermove', (event) => {
    if (event.pointerId === scrubPointer) scrub(event.clientX);
  });
  const endScrub = (event) => {
    if (event.pointerId !== scrubPointer) return;
    scrubPointer = null;
    if (event.type === 'pointerup') dots[current].focus({ preventScroll: true });
    queueAdvance();
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    dotGroup.addEventListener(type, endScrub);
  }

  track.addEventListener('keydown', (event) => {
    if (event.target !== track || event.altKey || event.ctrlKey || event.metaKey) return;
    const targets = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: slides.length - 1 };
    if (!(event.key in targets)) return;
    event.preventDefault();
    goTo(targets[event.key]);
  });
  track.addEventListener('wheel', (event) => {
    if (event.ctrlKey || !event.target.closest('.research-image-link')) return;
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (!delta) return;
    const now = performance.now();
    const atEdge = (delta < 0 && current === 0) || (delta > 0 && current === slides.length - 1);
    if (atEdge && now >= wheelLockedUntil) return;
    event.preventDefault();
    if (now < wheelLockedUntil) return;
    if (now - lastWheelTime > 180 || Math.sign(wheelDistance) !== Math.sign(delta)) wheelDistance = 0;
    lastWheelTime = now;
    wheelDistance += delta * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? track.clientWidth : 1);
    if (Math.abs(wheelDistance) < 35) return;
    goTo(current + Math.sign(wheelDistance));
    wheelDistance = 0;
    wheelLockedUntil = now + 450;
  }, { passive: false });
  track.addEventListener('scroll', () => {
    scrolling = true;
    clearTimeout(advanceTimer);
    settleScroll();
  }, { passive: true });

  gallery.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'touch') {
      hovered = true;
      queueAdvance();
    }
  });
  gallery.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'touch') {
      hovered = false;
      queueAdvance();
    }
  });
  gallery.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch' && event.isPrimary) {
      touchPointer = event.pointerId;
      queueAdvance();
    }
  });
  for (const type of ['pointerup', 'pointercancel']) {
    gallery.addEventListener(type, (event) => {
      if (event.pointerId === touchPointer) {
        touchPointer = null;
        queueAdvance();
      }
    });
  }
  gallery.addEventListener('focusin', queueAdvance);
  gallery.addEventListener('focusout', () => queueMicrotask(queueAdvance));
  document.addEventListener('visibilitychange', updatePlayback);
  reducedMotion.addEventListener('change', updatePlayback);
  new ResizeObserver(() => {
    if (track.clientWidth !== width) {
      width = track.clientWidth;
      goTo(current, 'instant');
    }
  }).observe(track);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= 0.5;
    updatePlayback();
  }, { threshold: [0, 0.5] }).observe(track);

  gallery.setAttribute('aria-roledescription', 'carousel');
  dotGroup.hidden = false;
  status.hidden = false;
  gallery.querySelector('.gallery-help').textContent = 'Swipe, drag across the dots, or scroll over an image to explore. Hover or focus to hold a figure; arrow keys also work.';
  select(0);
}
