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
  window.addEventListener('blur', () => {
    if (!menu.classList.contains('is-open')) return;
    requestAnimationFrame(() => {
      const focused = document.activeElement;
      if (focused?.tagName === 'IFRAME' && !header.contains(focused)) setOpen(false);
    });
  });
  compactMenu.addEventListener('change', () => {
    setOpen(false, menu.contains(document.activeElement));
    if (!compactMenu.matches && document.activeElement === menuToggle) {
      header.querySelector('.wordmark').focus({ preventScroll: true });
    }
  });
}

const featuredVideo = document.querySelector('.featured-video');
if (featuredVideo) {
  const card = featuredVideo.closest('.video-featured');
  const status = card.querySelector('.featured-status');
  const error = card.querySelector('.featured-error');
  const poster = featuredVideo.querySelector('img');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let player;
  let ready = false;
  let requested = false;
  let visible = false;
  let failed = false;
  let userStopped = false;
  let pausedByCode = false;
  let readyTimeout;

  const showError = (message) => {
    if (failed) return;
    clearTimeout(readyTimeout);
    failed = true;
    ready = false;
    if (player) {
      player.destroy();
      player = undefined;
    }
    featuredVideo.replaceChildren(poster);
    status.hidden = true;
    error.textContent = message;
    error.hidden = false;
    console.error(message);
  };
  const syncPlayback = () => {
    if (!ready || failed) return;
    const state = player.getPlayerState();
    if (!visible || document.hidden || reducedMotion.matches) {
      if (!pausedByCode && (state === window.YT.PlayerState.PLAYING || state === window.YT.PlayerState.BUFFERING)) {
        pausedByCode = true;
        player.pauseVideo();
      }
    } else if (!userStopped && state !== window.YT.PlayerState.PLAYING && state !== window.YT.PlayerState.BUFFERING) {
      player.playVideo();
    }
  };
  const createPlayer = () => {
    if (player || failed) return;
    if (typeof window.YT?.Player !== 'function') {
      showError('The YouTube player could not be initialized. Use the YouTube link to watch the video.');
      return;
    }
    const url = new URL(`https://www.youtube-nocookie.com/embed/${encodeURIComponent(featuredVideo.dataset.videoId)}`);
    url.search = new URLSearchParams({
      enablejsapi: '1', origin: window.location.origin, playsinline: '1', rel: '0', autoplay: '0',
      start: featuredVideo.dataset.startSeconds,
    }).toString();
    const iframe = document.createElement('iframe');
    iframe.id = 'featured-video-player';
    iframe.title = `${featuredVideo.dataset.videoTitle} - YouTube player`;
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.src = url.href;
    featuredVideo.replaceChildren(iframe);
    player = new window.YT.Player(iframe, {
      events: {
        onReady(event) {
          if (failed) return;
          clearTimeout(readyTimeout);
          player = event.target;
          ready = true;
          failed = false;
          error.hidden = true;
          player.mute();
          status.textContent = reducedMotion.matches
            ? 'Automatic playback is disabled by your reduced-motion preference. Press Play to watch here.'
            : '';
          status.hidden = !reducedMotion.matches;
          syncPlayback();
        },
        onStateChange(event) {
          if (failed) return;
          if (event.data === window.YT.PlayerState.PLAYING) {
            userStopped = false;
            pausedByCode = false;
            status.hidden = true;
            if (!visible || document.hidden) syncPlayback();
          } else if (event.data === window.YT.PlayerState.PAUSED) {
            if (!pausedByCode && visible && !document.hidden) userStopped = true;
            pausedByCode = false;
          } else if (event.data === window.YT.PlayerState.ENDED) {
            userStopped = true;
          } else if (event.data === window.YT.PlayerState.BUFFERING && (!visible || document.hidden)) {
            syncPlayback();
          }
        },
        onAutoplayBlocked() {
          if (failed) return;
          userStopped = true;
          status.textContent = 'Your browser blocked automatic playback. Press Play in the player to watch here.';
          status.hidden = false;
        },
        onError(event) {
          showError(`The embedded video is unavailable (YouTube error ${event.data}). Use the YouTube link to watch it.`);
        },
      },
    });
  };
  const loadPlayer = () => {
    if (requested) return;
    requested = true;
    status.textContent = 'Loading video...';
    status.hidden = false;
    readyTimeout = setTimeout(() => showError('The embedded video did not become ready. Use the YouTube link to watch it.'), 20000);
    if (typeof window.YT?.Player === 'function') {
      createPlayer();
    } else {
      const previousReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        createPlayer();
        if (typeof previousReady === 'function') previousReady();
      };
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.referrerPolicy = 'strict-origin-when-cross-origin';
      script.onerror = () => showError('The YouTube player could not be loaded. Use the YouTube link to watch the video.');
      document.head.append(script);
    }
  };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= 0.5;
    if (visible) loadPlayer();
    syncPlayback();
  }, { threshold: [0, 0.5] }).observe(featuredVideo);
  document.addEventListener('visibilitychange', syncPlayback);
  reducedMotion.addEventListener('change', () => {
    if (ready && !failed) {
      if (reducedMotion.matches) {
        status.textContent = 'Automatic playback is disabled by your reduced-motion preference. Press Play to watch here.';
        status.hidden = false;
      } else if (!userStopped) {
        status.hidden = true;
      }
      syncPlayback();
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
