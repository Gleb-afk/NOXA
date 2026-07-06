if ("scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}

function forcePageToTop() {
  const html = document.documentElement;
  const previousScrollBehavior = html.style.scrollBehavior;

  html.style.scrollBehavior = "auto";

  window.scrollTo({
    top: 0,
    left: 0,
    behavior: "auto",
  });

  window.requestAnimationFrame(() => {
    html.style.scrollBehavior = previousScrollBehavior;
  });
}

forcePageToTop();

window.addEventListener("pageshow", () => {
  forcePageToTop();
});

window.addEventListener("beforeunload", () => {
  window.scrollTo(0, 0);
});

const $ = (selector, scope = document) => {
  return scope.querySelector(selector);
};

const $$ = (selector, scope = document) => {
  return [...scope.querySelectorAll(selector)];
};

const clamp = (value, minimum, maximum) => {
  return Math.min(maximum, Math.max(minimum, value));
};

const tracks = [
  {
    title: "Afterlight",
    artist: "Astra Vale",
    duration: 222,
    cover: "cover-one",
  },
  {
    title: "Velvet Static",
    artist: "Astra Vale",
    duration: 246,
    cover: "cover-two",
  },
  {
    title: "Slow Gravity",
    artist: "Astra Vale",
    duration: 198,
    cover: "cover-three",
  },
  {
    title: "Glass Pulse",
    artist: "Oro Nova",
    duration: 174,
    cover: "cover-four",
  },
];

/*
 * Тайминги основной анимации входа в винил.
 */
const ENTRY_TIMING = {
  coverStart: 1450,
  jump: 2050,
  uncoverDelay: 140,
  finishDelay: 650,
};

/*
 * До 140 px страница прокручивается свободно.
 * Винил постепенно увеличивается.
 */
const ENTRY_TRIGGER_SCROLL = 140;

/*
 * Максимальный масштаб перед запуском основной анимации.
 * 1.09 = увеличение на 9%.
 */
const ENTRY_PREVIEW_MAX_SCALE = 1.09;

const body = document.body;
const root = document.documentElement;

const header = $(".site-header");
const recordCore = $("#record-core");
const cursorGlow = $(".cursor-glow");
const playerBar = $("#player-bar");
const discoverSection = $("#discover");

let currentTrack = 0;
let currentSeconds = 27;
let isPlaying = false;
let timer = null;

let entryPlayed = false;
let entryRunning = false;
let entryTriggerPending = false;
let entryPreviewFrame = null;

let touchStartY = 0;
let touchLastY = 0;

let playerRequestedVisible = false;
let lockedScrollY = 0;

function formatTime(seconds) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = String(safeSeconds % 60).padStart(2, "0");

  return `${minutes}:${remainingSeconds}`;
}

function createSpectrum() {
  const ring = $("#spectrum-ring");

  if (!ring || ring.children.length > 0) {
    return;
  }

  const barsCount = 52;

  for (let index = 0; index < barsCount; index += 1) {
    const bar = document.createElement("span");

    const angle = (360 / barsCount) * index;
    const height = 8 + Math.random() * 22;
    const speed = 0.48 + Math.random() * 0.55;
    const delay = Math.random() * -1;

    bar.className = "spectrum-bar";

    bar.style.setProperty("--bar-angle", `${angle}deg`);
    bar.style.setProperty("--bar-height", `${height}px`);
    bar.style.setProperty("--bar-speed", `${speed}s`);
    bar.style.setProperty("--bar-delay", `${delay}s`);

    ring.appendChild(bar);
  }
}

function createArtistEqualizer() {
  const equalizer = $("#artist-eq");

  if (!equalizer || equalizer.children.length > 0) {
    return;
  }

  const heights = [38, 70, 110, 160, 210, 260, 310, 260, 210, 160, 110, 70, 38];

  heights.forEach((height) => {
    const bar = document.createElement("i");

    bar.style.setProperty("--eq-height", `${height}px`);

    equalizer.appendChild(bar);
  });
}

function updateProgress() {
  const track = tracks[currentTrack];

  const ratio = clamp(currentSeconds / track.duration, 0, 1);

  const percentage = `${ratio * 100}%`;

  const playerProgressFill = $("#player-progress-fill");
  const playerProgressThumb = $("#player-progress-thumb");
  const heroProgress = $("#hero-progress");

  if (playerProgressFill) {
    playerProgressFill.style.width = percentage;
  }

  if (playerProgressThumb) {
    playerProgressThumb.style.left = percentage;
  }

  if (heroProgress) {
    heroProgress.style.width = percentage;
  }

  const playerCurrent = $("#player-current");
  const heroCurrent = $("#hero-current");
  const playerDuration = $("#player-duration");
  const heroDuration = $("#hero-duration");

  if (playerCurrent) {
    playerCurrent.textContent = formatTime(currentSeconds);
  }

  if (heroCurrent) {
    heroCurrent.textContent = formatTime(currentSeconds);
  }

  if (playerDuration) {
    playerDuration.textContent = formatTime(track.duration);
  }

  if (heroDuration) {
    heroDuration.textContent = formatTime(track.duration);
  }
}

function setPlaying(nextState) {
  isPlaying = nextState;

  body.classList.toggle("playing", isPlaying);

  playerRequestedVisible = true;

  syncFrequencyState();
  updatePlayerVisibility();

  window.clearInterval(timer);

  if (!isPlaying) {
    return;
  }

  timer = window.setInterval(() => {
    currentSeconds += 1;

    if (currentSeconds >= tracks[currentTrack].duration) {
      applyTrack(currentTrack + 1, true);
      return;
    }

    updateProgress();
  }, 1000);
}

function removeCoverClasses(element) {
  if (!element) {
    return;
  }

  tracks.forEach((track) => {
    element.classList.remove(track.cover);
  });
}

function applyTrack(index, autoplay = true) {
  currentTrack = (index + tracks.length) % tracks.length;

  const track = tracks[currentTrack];

  currentSeconds = Math.round(track.duration * 0.12);

  const playerTitle = $("#player-title");
  const playerArtist = $("#player-artist");
  const heroTitle = $("#hero-title");
  const heroArtist = $("#hero-artist");

  if (playerTitle) {
    playerTitle.textContent = track.title;
  }

  if (playerArtist) {
    playerArtist.textContent = track.artist;
  }

  if (heroTitle) {
    heroTitle.textContent = track.title;
  }

  if (heroArtist) {
    heroArtist.textContent = track.artist;
  }

  const playerCover = $("#player-cover");
  const nowCover = $("#now-cover");
  const albumLabel = $("#album-label");

  [playerCover, nowCover, albumLabel].forEach((element) => {
    if (!element) {
      return;
    }

    removeCoverClasses(element);
    element.classList.add(track.cover);
  });

  $$(".artist-track, .track-row").forEach((element) => {
    element.classList.toggle(
      "active",
      Number(element.dataset.track) === currentTrack,
    );
  });

  updateProgress();

  syncFrequencyState();

  playerRequestedVisible = true;
  updatePlayerVisibility();

  if (autoplay) {
    setPlaying(true);
  }
}

function updatePlayerVisibility() {
  if (!playerBar) {
    return;
  }

  const farEnoughFromHero =
    window.scrollY > Math.min(240, window.innerHeight * 0.3);

  const shouldShow =
    playerRequestedVisible &&
    farEnoughFromHero &&
    !entryRunning &&
    !entryTriggerPending;

  playerBar.classList.toggle("visible", shouldShow);
}

function syncFrequencyState() {
  const items = $$(".frequency-item");

  items.forEach((item) => {
    const matchesTrack = Number(item.dataset.track) === currentTrack;

    const itemIsPlaying = matchesTrack && isPlaying;

    item.classList.toggle("is-current", matchesTrack);

    item.classList.toggle("is-playing", itemIsPlaying);

    const playButton = $(".frequency-center-play", item);

    if (playButton) {
      playButton.setAttribute(
        "aria-label",
        itemIsPlaying ? "Pause playlist" : "Play playlist",
      );
    }
  });
}

/*
 * Рассчитывает промежуточный масштаб винила
 * в зависимости от прокрутки страницы.
 */
function updateEntryPreview() {
  if (entryPlayed || entryRunning) {
    return;
  }

  const progress = clamp(window.scrollY / ENTRY_TRIGGER_SCROLL, 0, 1);

  const scale = 1 + (ENTRY_PREVIEW_MAX_SCALE - 1) * progress;

  root.style.setProperty("--record-preview-scale", scale.toFixed(4));

  root.style.setProperty("--record-preview-progress", progress.toFixed(4));
}

function resetEntryPreview() {
  root.style.setProperty("--record-preview-scale", "1");

  root.style.setProperty("--record-preview-progress", "0");
}

function lockPageForEntry() {
  lockedScrollY = window.scrollY;

  const scrollbarWidth =
    window.innerWidth - document.documentElement.clientWidth;

  body.style.setProperty("--entry-lock-top", `${-lockedScrollY}px`);

  body.style.setProperty("--entry-scrollbar-width", `${scrollbarWidth}px`);

  body.classList.add("entry-scroll-lock");
}

function unlockPageAtDiscover() {
  if (!discoverSection) {
    return;
  }

  const previousScrollBehavior = root.style.scrollBehavior;

  const discoverPosition = Math.max(0, discoverSection.offsetTop - 72);

  root.style.scrollBehavior = "auto";

  body.classList.remove("entry-scroll-lock");

  body.style.removeProperty("--entry-lock-top");

  body.style.removeProperty("--entry-scrollbar-width");

  window.scrollTo({
    top: discoverPosition,
    left: 0,
    behavior: "auto",
  });

  window.requestAnimationFrame(() => {
    root.style.scrollBehavior = previousScrollBehavior;
  });
}

function resetInteractiveTransforms() {
  if (recordCore) {
    recordCore.style.transform = "";
  }

  $$(".magnetic").forEach((element) => {
    element.style.transform = "";
  });
}

/*
 * Основная анимация входа в винил.
 * Она запускается из текущего увеличенного состояния.
 */
function runEntryTransition() {
  if (entryPlayed || entryRunning) {
    return;
  }

  entryTriggerPending = false;
  entryRunning = true;

  lockPageForEntry();
  resetInteractiveTransforms();

  body.classList.add("entry-running");

  updatePlayerVisibility();

  window.setTimeout(() => {
    body.classList.add("entry-cover-on");
  }, ENTRY_TIMING.coverStart);

  window.setTimeout(() => {
    body.classList.add("entry-jump-lock");

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        unlockPageAtDiscover();

        entryPlayed = true;

        body.classList.remove("entry-running");

        /*
         * Затемнение уже закрывает страницу,
         * поэтому можно незаметно вернуть Hero
         * к исходному масштабу.
         */
        resetEntryPreview();

        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            window.setTimeout(() => {
              body.classList.remove("entry-cover-on");
            }, ENTRY_TIMING.uncoverDelay);

            window.setTimeout(() => {
              body.classList.remove("entry-jump-lock", "entry-running");

              entryRunning = false;
              entryTriggerPending = false;

              updatePlayerVisibility();
            }, ENTRY_TIMING.finishDelay);
          });
        });
      });
    });
  }, ENTRY_TIMING.jump);
}

/*
 * Фиксирует страницу точно на пороге,
 * чтобы сильная прокрутка тачпада
 * не перебросила пользователя дальше.
 */
function startEntryAtThreshold() {
  if (entryPlayed || entryRunning || entryTriggerPending) {
    return;
  }

  entryTriggerPending = true;

  const previousScrollBehavior = root.style.scrollBehavior;

  root.style.scrollBehavior = "auto";

  window.scrollTo({
    top: ENTRY_TRIGGER_SCROLL,
    left: 0,
    behavior: "auto",
  });

  updateEntryPreview();
  updatePlayerVisibility();

  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      root.style.scrollBehavior = previousScrollBehavior;

      runEntryTransition();
    });
  });
}

/*
 * Перехватывает только тот импульс,
 * который пересекает порог запуска.
 */
function handleFirstWheel(event) {
  if (entryPlayed) {
    return;
  }

  if (entryTriggerPending || entryRunning) {
    event.preventDefault();
    return;
  }

  if (event.deltaY <= 0) {
    return;
  }

  const projectedScroll = window.scrollY + event.deltaY;

  if (projectedScroll < ENTRY_TRIGGER_SCROLL) {
    return;
  }

  event.preventDefault();

  startEntryAtThreshold();
}

function handleTouchStart(event) {
  touchStartY = event.touches[0]?.clientY ?? 0;

  touchLastY = touchStartY;
}

function handleTouchMove(event) {
  if (entryTriggerPending || entryRunning) {
    event.preventDefault();
    return;
  }

  if (entryPlayed) {
    return;
  }

  const currentTouchY = event.touches[0]?.clientY ?? touchLastY;

  const deltaY = touchLastY - currentTouchY;

  touchLastY = currentTouchY;

  if (deltaY <= 0) {
    return;
  }

  const projectedScroll = window.scrollY + deltaY;

  if (projectedScroll < ENTRY_TRIGGER_SCROLL) {
    return;
  }

  event.preventDefault();

  startEntryAtThreshold();
}

function handleEntryKeydown(event) {
  const downwardKeys = ["ArrowDown", "PageDown", " ", "End"];

  if (entryTriggerPending || entryRunning) {
    if (downwardKeys.includes(event.key)) {
      event.preventDefault();
    }

    return;
  }

  if (entryPlayed || !downwardKeys.includes(event.key)) {
    return;
  }

  let projectedScroll = window.scrollY;

  if (event.key === "ArrowDown") {
    projectedScroll += 50;
  }

  if (event.key === "PageDown" || event.key === " ") {
    projectedScroll += window.innerHeight * 0.85;
  }

  if (event.key === "End") {
    projectedScroll = document.documentElement.scrollHeight;
  }

  if (projectedScroll < ENTRY_TRIGGER_SCROLL) {
    return;
  }

  event.preventDefault();

  startEntryAtThreshold();
}

function updateNavigation() {
  const sections = $$("section[id]");

  let activeSection = "home";

  sections.forEach((section) => {
    if (window.scrollY >= section.offsetTop - 260) {
      activeSection = section.id;
    }
  });

  $$(".main-nav a").forEach((link) => {
    link.classList.toggle(
      "active",
      link.getAttribute("href") === `#${activeSection}`,
    );
  });
}

function setupReveal() {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) {
          return;
        }

        entry.target.classList.add("visible");

        observer.unobserve(entry.target);
      });
    },
    {
      threshold: 0.12,
    },
  );

  $$(".reveal").forEach((element, index) => {
    element.style.transitionDelay = `${Math.min(index % 4, 3) * 80}ms`;

    observer.observe(element);
  });
}

function setupControls() {
  $$(".js-play").forEach((button) => {
    button.addEventListener("click", () => {
      setPlaying(!isPlaying);
    });
  });

  $$(".next-track").forEach((button) => {
    button.addEventListener("click", () => {
      applyTrack(currentTrack + 1, true);
    });
  });

  $$(".previous-track").forEach((button) => {
    button.addEventListener("click", () => {
      applyTrack(currentTrack - 1, true);
    });
  });

  $$(".artist-track, .track-row").forEach((button) => {
    button.addEventListener("click", () => {
      applyTrack(Number(button.dataset.track), true);
    });
  });

  $$(".playlist-card").forEach((card) => {
    const playButton = $(".playlist-play", card);

    if (!playButton) {
      return;
    }

    playButton.addEventListener("click", (event) => {
      event.stopPropagation();

      const selectedTrack = Number(card.dataset.track);
      const isCurrentTrack = selectedTrack === currentTrack;

      if (isCurrentTrack) {
        setPlaying(!isPlaying);
        return;
      }

      applyTrack(selectedTrack, true);
    });
  });

  $$(".like-button").forEach((button) => {
    button.addEventListener("click", () => {
      button.classList.toggle("liked");
    });
  });

  $$("[data-scroll]").forEach((button) => {
    button.addEventListener("click", () => {
      const target = $(button.dataset.scroll);

      if (!target) {
        return;
      }

      entryPlayed = true;
      entryTriggerPending = false;

      resetEntryPreview();

      target.scrollIntoView({
        behavior: "smooth",
      });
    });
  });

  $$('.main-nav a[href^="#"]').forEach((link) => {
    link.addEventListener("click", () => {
      if (link.getAttribute("href") !== "#home") {
        entryPlayed = true;
        entryTriggerPending = false;

        resetEntryPreview();
      }
    });
  });

  const enterButton = $("#enter-button");

  if (enterButton) {
    enterButton.addEventListener("click", startEntryAtThreshold);
  }

  const progressBar = $("#player-progress");

  if (progressBar) {
    progressBar.addEventListener("click", (event) => {
      const rectangle = event.currentTarget.getBoundingClientRect();

      const ratio = clamp(
        (event.clientX - rectangle.left) / rectangle.width,
        0,
        1,
      );

      currentSeconds = Math.round(tracks[currentTrack].duration * ratio);

      updateProgress();
    });
  }
}

function setupMouseEffects() {
  const supportsFinePointer = window.matchMedia("(pointer: fine)").matches;

  if (!supportsFinePointer) {
    return;
  }

  window.addEventListener("mousemove", (event) => {
    if (cursorGlow) {
      cursorGlow.style.left = `${event.clientX}px`;

      cursorGlow.style.top = `${event.clientY}px`;
    }

    if (entryRunning || entryTriggerPending) {
      return;
    }

    if (recordCore) {
      const rotateY = (event.clientX / window.innerWidth - 0.5) * 11;

      const rotateX = (event.clientY / window.innerHeight - 0.5) * -11;

      recordCore.style.transform = `
          rotateY(${rotateY}deg)
          rotateX(${rotateX}deg)
        `;
    }
  });

  $$(".magnetic").forEach((element) => {
    element.addEventListener("mousemove", (event) => {
      if (entryRunning || entryTriggerPending) {
        return;
      }

      const rectangle = element.getBoundingClientRect();

      const isMainButton = element.matches(
        ".primary-button, .secondary-button",
      );

      const strength = isMainButton ? 0.035 : 0.09;

      const translateX =
        (event.clientX - rectangle.left - rectangle.width / 2) * strength;

      const translateY =
        (event.clientY - rectangle.top - rectangle.height / 2) * strength;

      element.style.transform = `
          translate(
            ${translateX}px,
            ${translateY}px
          )
        `;
    });

    element.addEventListener("mouseleave", () => {
      element.style.transform = "translate(0, 0)";
    });
  });

  $$(".playlist-card:not(.frequency-item)").forEach((card) => {
    card.addEventListener("mousemove", (event) => {
      const rectangle = card.getBoundingClientRect();

      const rotateY =
        ((event.clientX - rectangle.left) / rectangle.width - 0.5) * 6;

      const rotateX =
        ((event.clientY - rectangle.top) / rectangle.height - 0.5) * -6;

      card.style.transform = `
          perspective(900px)
          rotateX(${rotateX}deg)
          rotateY(${rotateY}deg)
          translateY(-4px)
        `;
    });

    card.addEventListener("mouseleave", () => {
      card.style.transform = "";
    });
  });
}

function handleScroll() {
  if (header) {
    header.classList.toggle("scrolled", window.scrollY > 40);
  }

  updateNavigation();
  updatePlayerVisibility();

  if (entryPlayed || entryRunning || entryTriggerPending) {
    return;
  }

  if (entryPreviewFrame) {
    window.cancelAnimationFrame(entryPreviewFrame);
  }

  entryPreviewFrame = window.requestAnimationFrame(() => {
    updateEntryPreview();

    /*
     * Резервный запуск для полосы прокрутки,
     * клавиатуры и других способов навигации.
     */
    if (window.scrollY >= ENTRY_TRIGGER_SCROLL) {
      startEntryAtThreshold();
    }

    entryPreviewFrame = null;
  });
}

function setupFrequencySection() {
  const items = $$(".frequency-item");

  if (!items.length) {
    return;
  }

  const closeTimers = new WeakMap();

  const clearCloseTimer = (item) => {
    const timer = closeTimers.get(item);

    if (!timer) {
      return;
    }

    window.clearTimeout(timer);
    closeTimers.delete(item);
  };

  const openItem = (item) => {
    clearCloseTimer(item);

    item.classList.add("is-active");
    item.setAttribute("aria-expanded", "true");

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        item.classList.add("details-visible");
      });
    });
  };

  const closeItem = (item, onClosed) => {
    clearCloseTimer(item);

    item.classList.remove("details-visible");
    item.setAttribute("aria-expanded", "false");

    const timer = window.setTimeout(() => {
      item.classList.remove("is-active");
      closeTimers.delete(item);

      if (onClosed) {
        onClosed();
      }
    }, 300);

    closeTimers.set(item, timer);
  };

  const setActiveItem = (selectedItem, forceOpen = false) => {
    const openedItem = items.find((item) =>
      item.classList.contains("is-active"),
    );

    const selectedIsOpen =
      selectedItem.classList.contains("is-active") &&
      selectedItem.classList.contains("details-visible");

    if (openedItem === selectedItem) {
      if (forceOpen || !selectedIsOpen) {
        openItem(selectedItem);
      } else {
        closeItem(selectedItem);
      }

      return;
    }

    if (openedItem) {
      closeItem(openedItem, () => {
        openItem(selectedItem);
      });

      return;
    }

    openItem(selectedItem);
  };

  items.forEach((item) => {
    item.addEventListener("click", (event) => {
      if (event.target.closest(".playlist-play")) {
        return;
      }

      setActiveItem(item);
    });

    item.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") {
        return;
      }

      if (event.target.closest(".playlist-play")) {
        return;
      }

      event.preventDefault();
      setActiveItem(item);
    });

    const playButton = $(".playlist-play", item);

    if (playButton) {
      playButton.addEventListener("click", () => {
        setActiveItem(item, true);
      });
    }
  });

  syncFrequencyState();
}

function initialise() {
  forcePageToTop();
  resetEntryPreview();

  createSpectrum();
  createArtistEqualizer();

  setupReveal();
  setupControls();
  setupFrequencySection();
  setupMouseEffects();

  updateProgress();
  syncFrequencyState();
  handleScroll();

  window.addEventListener("scroll", handleScroll, {
    passive: true,
  });

  window.addEventListener("wheel", handleFirstWheel, {
    passive: false,
    capture: true,
  });

  window.addEventListener("touchstart", handleTouchStart, {
    passive: true,
  });

  window.addEventListener("touchmove", handleTouchMove, {
    passive: false,
    capture: true,
  });

  window.addEventListener("keydown", handleEntryKeydown, {
    capture: true,
  });
}

initialise();
