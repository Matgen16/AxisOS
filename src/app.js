/* ============================================
   AXIS OS v0.5 — App Logic
   ============================================ */

// ── Pins ──────────────────────────────────────
// Stored as: [{ id, type:'steam'|'app', name, artwork, launchUrl }]
function getPins() {
  try { return JSON.parse(localStorage.getItem('axis-pins') || '[]'); } catch { return []; }
}
function savePins(pins) {
  try { localStorage.setItem('axis-pins', JSON.stringify(pins)); } catch {}
}
function isPinned(id) { return getPins().some(p => p.id === id); }

function addPin(pin) {
  const pins = getPins();
  if (!pins.find(p => p.id === pin.id)) {
    pins.push(pin);
    savePins(pins);
    rebuildCarousel();
    showToast(`Pinned "${pin.name}"`);
  }
}
function removePin(id) {
  const pin = getPins().find(p => p.id === id);
  savePins(getPins().filter(p => p.id !== id));
  rebuildCarousel();
  if (pin) showToast(`Unpinned "${pin.name}"`);
}
function togglePin(pin) { isPinned(pin.id) ? removePin(pin.id) : addPin(pin); }

// ── Carousel ──────────────────────────────────
// Fixed base sections (always present, in order)
const BASE_SECTIONS = ['youtube', 'steam', 'apps', 'settings'];
const SECTION_LABELS = {
  home: 'Home', youtube: 'YouTube', steam: 'Steam',
  apps: 'Apps', settings: 'Settings',
};

let currentIndex = 0;
let panelOpen = false;
const CARD_W = 520;
const CARD_GAP = 40;
const STEP = CARD_W + CARD_GAP;

// Live list of carousel items — rebuilt whenever pins change
let items = [];
let sections = []; // parallel to items, section id for each

function getSlotStyle(dist) {
  const d = Math.abs(dist);
  if (d === 0) return { scale: 1,    opacity: 1,    blur: 0,   z: 10 };
  if (d === 1) return { scale: 0.78, opacity: 0.55, blur: 1.5, z: 5  };
  if (d === 2) return { scale: 0.64, opacity: 0.30, blur: 3,   z: 2  };
  return              { scale: 0.55, opacity: 0.12, blur: 5,   z: 1  };
}

function positionItems(idx) {
  items.forEach((item, i) => {
    const dist = i - idx;
    const { scale, opacity, blur, z } = getSlotStyle(dist);
    item.style.transform = `translateX(${dist * STEP}px) scale(${scale})`;
    item.style.opacity   = opacity;
    item.style.filter    = blur > 0 ? `blur(${blur}px)` : 'none';
    item.style.zIndex    = z;
    item.classList.remove('active', 'adjacent');
    if (dist === 0) item.classList.add('active');
    else if (Math.abs(dist) === 1) item.classList.add('adjacent');
  });
}

function buildDots() {
  const dotsEl = document.getElementById('carouselDots');
  dotsEl.innerHTML = '';
  sections.forEach((_, i) => {
    const d = document.createElement('div');
    d.className = 'carousel-dot' + (i === currentIndex ? ' active' : '');
    d.addEventListener('click', () => goTo(i));
    dotsEl.appendChild(d);
  });
}

function goTo(idx) {
  idx = Math.max(0, Math.min(sections.length - 1, idx));
  currentIndex = idx;
  positionItems(idx);
  document.querySelectorAll('.carousel-dot').forEach((d, i) =>
    d.classList.toggle('active', i === idx));

  const section = sections[idx];
  document.getElementById('sectionLabel').textContent =
    SECTION_LABELS[section] || section.replace('pin_', '');

  document.getElementById('arrowLeft').style.opacity  = idx === 0 ? '0.2' : '1';
  document.getElementById('arrowRight').style.opacity = idx === sections.length - 1 ? '0.2' : '1';
}

// Build/rebuild the carousel (called on init and whenever pins change)
function rebuildCarousel() {
  const viewport = document.getElementById('carouselViewport');

  // Remove any previously injected pin items
  viewport.querySelectorAll('.carousel-item-pin').forEach(el => el.remove());

  const pins = getPins();

  // Insert pin items after Home (index 0 = home card)
  const homeCard = viewport.querySelector('[data-section="home"]');
  pins.forEach(pin => {
    const el = document.createElement('div');
    el.className = 'carousel-item carousel-item-pin';
    el.dataset.section = 'pin_' + pin.id;

    const artStyle = pin.artwork
      ? `background-image:url('${pin.artwork}'); background-size:cover; background-position:center;`
      : `background:linear-gradient(135deg,#1a1f2e,#0d1220);`;

    el.innerHTML = `
      <div class="c-card pin-card">
        <div class="c-card-bg" style="${artStyle}"></div>
        <div class="c-card-content pin-card-content">
          <div class="pin-type-badge">
            <span class="icon">${pin.type === 'steam' ? 'sports_esports' : 'apps'}</span>
          </div>
          <p class="c-brand-name">${pin.name}</p>
          <p class="c-sub">${pin.type === 'steam' ? 'Steam Game' : 'Application'}</p>
        </div>
        <div class="pin-badge"><span class="icon">push_pin</span></div>
        <div class="c-card-shine"></div>
        <div class="c-open-hint"><span class="icon" style="font-size:12px">rocket_launch</span> Launch</div>
      </div>`;
    homeCard.insertAdjacentElement('afterend', el);
  });

  // Rebuild live arrays
  items    = Array.from(viewport.querySelectorAll('.carousel-item'));
  sections = items.map(el => el.dataset.section);

  // Re-attach click listeners
  items.forEach((item, i) => {
    item.onclick = () => {
      if (i === currentIndex) activateSection(sections[i]);
      else goTo(i);
    };
  });

  // Clamp currentIndex and refresh
  currentIndex = Math.min(currentIndex, items.length - 1);
  positionItems(currentIndex);
  buildDots();

  document.getElementById('arrowLeft').style.opacity  = currentIndex === 0 ? '0.2' : '1';
  document.getElementById('arrowRight').style.opacity = currentIndex === sections.length - 1 ? '0.2' : '1';
}

function activateSection(section) {
  if (section === 'home') return;
  if (section.startsWith('pin_')) {
    // Direct launch for pinned items
    const id  = section.replace('pin_', '');
    const pin = getPins().find(p => p.id === id);
    if (pin) {
      launchApp(pin.launchUrl);
      showToast(`Launching ${pin.name}…`);
    }
    return;
  }
  openSection(section);
}

function openSection(section) {
  const panel = document.getElementById('panel-' + section);
  if (!panel) return;
  panelOpen = true;
  panel.classList.add('open');
  if (section === 'apps')  loadApps();
  if (section === 'steam') loadSteamGames();
  if (section === 'youtube') initYouTube();
}

function closePanel() {
  document.querySelectorAll('.panel.open').forEach(p => p.classList.remove('open'));
  panelOpen = false;
  setYouTubeHUD(false);
}

// Arrow buttons
document.getElementById('arrowLeft').addEventListener('click',  () => goTo(currentIndex - 1));
document.getElementById('arrowRight').addEventListener('click', () => goTo(currentIndex + 1));

// Back buttons (all panels)
document.querySelectorAll('.panel-back').forEach(btn => {
  btn.addEventListener('click', closePanel);
});

// ── Settings nav ────────────────────────────
document.querySelectorAll('.settings-nav-item').forEach(navItem => {
  navItem.addEventListener('click', () => {
    const page = navItem.dataset.page;
    document.querySelectorAll('.settings-nav-item').forEach(n => n.classList.remove('active'));
    document.querySelectorAll('.settings-page').forEach(p => p.classList.remove('active'));
    navItem.classList.add('active');
    const pageEl = document.getElementById('page-' + page);
    if (pageEl) pageEl.classList.add('active');
  });
});

// ── Deadzone slider ──────────────────────────
const deadzoneSlider = document.getElementById('deadzoneSlider');
const deadzoneVal    = document.getElementById('deadzoneVal');
if (deadzoneSlider) {
  deadzoneSlider.addEventListener('input', () => {
    deadzoneVal.textContent = (deadzoneSlider.value / 100).toFixed(2);
  });
}

// ── Generic toggles ──────────────────────────
['hapticToggle','animToggle','particleToggle','overscanToggle'].forEach(id => {
  const el = document.getElementById(id);
  if (el) el.addEventListener('click', () => el.classList.toggle('on'));
});

// ── Volume ────────────────────────────────────
let currentVolume = 50;
let isMuted = false;

async function initVolume() {
  if (!window.axisAPI) return;
  currentVolume = await window.axisAPI.getVolume();
  updateVolumeUI();
}

function updateVolumeUI() {
  const pct = currentVolume + '%';
  document.getElementById('volBarFill').style.width      = pct;
  document.getElementById('volLabel').textContent        = currentVolume;
  document.getElementById('settingVolFill').style.width  = pct;
  document.getElementById('settingVolLabel').textContent = currentVolume + '%';
  const icon = isMuted ? 'volume_off' : currentVolume === 0 ? 'volume_mute'
             : currentVolume < 50 ? 'volume_down' : 'volume_up';
  document.getElementById('volumeIcon').textContent = icon;
  document.getElementById('muteToggle').classList.toggle('on', isMuted);
}

async function changeVolume(delta) {
  if (!window.axisAPI) return;
  currentVolume = await window.axisAPI.setVolume(currentVolume + delta);
  updateVolumeUI();
}

async function toggleMute() {
  if (!window.axisAPI) return;
  isMuted = await window.axisAPI.toggleMute();
  updateVolumeUI();
  showToast(isMuted ? 'Muted' : 'Unmuted');
}

document.getElementById('volUp').addEventListener('click',   () => changeVolume(5));
document.getElementById('volDown').addEventListener('click', () => changeVolume(-5));
document.getElementById('muteRow').addEventListener('click', toggleMute);

// ── Apps ──────────────────────────────────────
let appsLoaded = false;

async function loadApps() {
  if (appsLoaded) return;
  appsLoaded = true;

  const grid    = document.getElementById('appsGrid');
  const loading = document.getElementById('appsLoading');

  if (!window.axisAPI) {
    loading.innerHTML = '<span class="icon">warning</span> App listing requires Electron';
    return;
  }

  const apps = await window.axisAPI.listApps();
  loading.style.display = 'none';

  if (!apps.length) {
    loading.textContent = 'No apps found in /Applications';
    loading.style.display = 'flex';
    return;
  }

  const fallbackIcons = {
    Safari:'public', Chrome:'travel_explore', Firefox:'travel_explore',
    Spotify:'music_note', Discord:'chat', Slack:'chat_bubble',
    Steam:'sports_esports', Xcode:'code', Terminal:'terminal',
    Mail:'mail', Messages:'sms', FaceTime:'videocam',
    Photos:'photo_library', Music:'music_note', Finder:'folder',
    'Visual Studio Code':'code', 'VS Code':'code',
    'System Preferences':'settings', 'System Settings':'settings',
  };

  apps.forEach(({ name, path, icon }) => {
    const item = document.createElement('div');
    item.className = 'app-icon-item';

    if (icon) {
      item.innerHTML = `<img class="app-icon-img" src="${icon}" alt="${name}" /><span class="app-icon-name">${name}</span>`;
    } else {
      const fallback = fallbackIcons[name] || 'apps';
      item.innerHTML = `<div class="app-icon-fallback"><span class="icon">${fallback}</span></div><span class="app-icon-name">${name}</span>`;
    }

    // Pin button
    const pinBtn = makePinButton(
      { id: 'app_' + path, type: 'app', name, artwork: icon || null, launchUrl: path },
      item
    );
    item.appendChild(pinBtn);

    item.addEventListener('click', (e) => {
      if (e.target.closest('.pin-btn')) return;
      launchApp(path);
    });
    grid.appendChild(item);
  });
}

async function launchApp(appPath) {
  if (window.axisAPI) {
    const res = await window.axisAPI.launchApp(appPath);
    if (!res.ok) showToast('Could not launch: ' + appPath.split('/').pop());
  } else {
    showToast('Launching requires Electron');
  }
}

// ── Steam ─────────────────────────────────────
let steamGamesLoaded = false;

async function loadSteamGames() {
  if (steamGamesLoaded) return;
  steamGamesLoaded = true;

  const grid    = document.getElementById('steamGameGrid');
  const loading = document.getElementById('steamLoading');
  const empty   = document.getElementById('steamEmpty');

  if (!window.axisAPI) {
    loading.innerHTML = '<span class="icon">warning</span> Requires Electron';
    return;
  }

  const games = await window.axisAPI.getSteamGames();
  loading.style.display = 'none';

  if (!games.length) {
    empty.style.display = 'flex';
    return;
  }

  for (const { appid, name, header } of games) {
    const tile = document.createElement('div');
    tile.className = 'steam-game-tile';
    tile.title = name;

    const img = document.createElement('img');
    img.className = 'steam-game-art';
    img.alt = name;
    img.loading = 'lazy';
    img.onerror = () => { img.style.display = 'none'; tile.querySelector('.steam-game-fallback').style.display = 'flex'; };
    img.src = header;

    const fallback = document.createElement('div');
    fallback.className = 'steam-game-fallback';
    fallback.style.display = 'none';
    fallback.innerHTML = `<span class="icon">sports_esports</span>`;

    const label = document.createElement('span');
    label.className = 'steam-game-label';
    label.textContent = name;

    const pinData = { id: 'steam_' + appid, type: 'steam', name, artwork: header, launchUrl: `steam://rungameid/${appid}` };
    const pinBtn  = makePinButton(pinData, tile);

    tile.append(img, fallback, label, pinBtn);

    tile.addEventListener('click', (e) => {
      if (e.target.closest('.pin-btn')) return;
      launchApp(`steam://rungameid/${appid}`);
      showToast(`Launching ${name}…`);
    });

    grid.appendChild(tile);
  }
}

// ── Pin button helper ─────────────────────────
function makePinButton(pinData, parentEl) {
  const btn = document.createElement('button');
  btn.className = 'pin-btn' + (isPinned(pinData.id) ? ' pinned' : '');
  btn.title = isPinned(pinData.id) ? 'Unpin from carousel' : 'Pin to carousel';
  btn.innerHTML = `<span class="icon">${isPinned(pinData.id) ? 'push_pin' : 'keep'}</span>`;
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    togglePin(pinData);
    const pinned = isPinned(pinData.id);
    btn.classList.toggle('pinned', pinned);
    btn.title = pinned ? 'Unpin from carousel' : 'Pin to carousel';
    btn.querySelector('.icon').textContent = pinned ? 'push_pin' : 'keep';
  });
  return btn;
}

// ── YouTube — webview ─────────────────────────
let ytReady = false;

function initYouTube() {
  if (ytReady) return;
  ytReady = true;
  setYouTubeHUD(true);

  const view = document.getElementById('ytWebview');

  // Chrome bar buttons
  document.getElementById('yt-go-back').onclick   = () => view.canGoBack()    && view.goBack();
  document.getElementById('yt-go-fwd').onclick    = () => view.canGoForward() && view.goForward();
  document.getElementById('yt-btn-home').onclick   = () => view.loadURL('https://www.youtube.com');
  document.getElementById('yt-btn-shorts').onclick = () => view.loadURL('https://www.youtube.com/shorts');
  document.getElementById('yt-btn-subs').onclick   = () => view.loadURL('https://www.youtube.com/feed/subscriptions');
  document.getElementById('yt-btn-search').onclick = () => ytFocusSearch();

  // Auto-dismiss modal dialogs YouTube might throw up
  view.addEventListener('dom-ready', () => {
    view.insertCSS(`
      /* Hide cookie/sign-in nag banners that block content */
      ytd-consent-bump-v2-lightbox, tp-yt-paper-dialog[aria-label*="cookie"],
      .ytd-popup-container { display:none !important; }
    `);
  });
}

// Inject a keydown into the YouTube webview
function ytKey(key, opts = {}) {
  const view = document.getElementById('ytWebview');
  if (!view) return;
  view.executeJavaScript(`
    (function() {
      const el = document.activeElement || document.body;
      el.dispatchEvent(new KeyboardEvent('keydown', ${JSON.stringify({ key, bubbles: true, ...opts })}));
    })();
  `).catch(() => {});
}

// Scroll the webview page
function ytScroll(dy, dx = 0) {
  const view = document.getElementById('ytWebview');
  if (!view) return;
  view.executeJavaScript(`window.scrollBy(${dx}, ${dy})`).catch(() => {});
}

// Focus YouTube's search box (YouTube opens it on pressing '/')
function ytFocusSearch() {
  const view = document.getElementById('ytWebview');
  if (!view) return;
  view.executeJavaScript(`
    (function() {
      // Try clicking the search button first
      const btn = document.querySelector('button#search-icon-legacy, #search-icon-legacy, ytd-searchbox');
      if (btn) { btn.click(); return; }
      // Fallback: dispatch the '/' shortcut
      document.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true }));
    })();
  `).catch(() => {});
}

function setYouTubeHUD(active) {
  document.getElementById('hud-default').classList.toggle('hud-hidden', active);
  document.getElementById('hud-youtube').classList.toggle('hud-hidden', !active);
}

// ── Theme ─────────────────────────────────────
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  document.querySelectorAll('.theme-swatch-btn').forEach(s =>
    s.classList.toggle('active', s.dataset.theme === theme));
  try { localStorage.setItem('axis-theme', theme); } catch(e) {}
}
document.querySelectorAll('.theme-swatch-btn').forEach(s =>
  s.addEventListener('click', () => applyTheme(s.dataset.theme)));
applyTheme(localStorage.getItem('axis-theme') || 'cyan');

// ── Clock ─────────────────────────────────────
function updateClock() {
  const now = new Date();
  document.getElementById('clock').textContent =
    now.getHours().toString().padStart(2,'0') + ':' +
    now.getMinutes().toString().padStart(2,'0');
}
updateClock(); setInterval(updateClock, 10000);

// ── Greeting ─────────────────────────────────
const h = new Date().getHours();
document.getElementById('timeOfDay').textContent = h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening';

// ── Toast ─────────────────────────────────────
function showToast(msg) {
  let t = document.getElementById('axisToast');
  if (!t) { t = document.createElement('div'); t.id = 'axisToast'; document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove('show'), 2200);
}

// ── Controller ────────────────────────────────
const ctrl = window.AxisController;

ctrl.on('connected', ({ id }) => {
  const s = document.getElementById('controllerStatus');
  s.classList.add('connected');
  s.querySelector('.status-label').textContent = id.includes('DualSense') ? 'DualSense' : 'Controller';
  document.getElementById('settingController').textContent = id.slice(0, 42);
  showToast('Controller connected');
});
ctrl.on('disconnected', () => {
  const s = document.getElementById('controllerStatus');
  s.classList.remove('connected');
  s.querySelector('.status-label').textContent = 'No controller';
});

// Detect if YouTube panel is open
function isYouTubeOpen() {
  return document.getElementById('panel-youtube').classList.contains('open');
}

ctrl.on('nav', ({ dir }) => {
  if (window.AxisOSK && window.AxisOSK.isActive()) {
    window.dispatchEvent(new CustomEvent('osk-nav', { detail: { dir } }));
    return;
  }

  // YouTube panel: pass navigation into the webview
  if (isYouTubeOpen()) {
    const scrollAmt = 180;
    if (dir === 'up')    ytScroll(-scrollAmt);
    if (dir === 'down')  ytScroll(scrollAmt);
    if (dir === 'left')  ytKey('ArrowLeft');
    if (dir === 'right') ytKey('ArrowRight');
    return;
  }

  if (panelOpen) return;
  if (dir === 'left')  goTo(currentIndex - 1);
  if (dir === 'right') goTo(currentIndex + 1);
});

ctrl.on('select', () => {
  if (window.AxisOSK && window.AxisOSK.isActive()) { window.dispatchEvent(new Event('osk-select')); return; }

  // YouTube: A = click the focused element
  if (isYouTubeOpen()) {
    ytKey('Enter');
    return;
  }

  if (panelOpen) return;
  activateSection(sections[currentIndex]);
});

ctrl.on('back', () => {
  if (window.AxisOSK && window.AxisOSK.isActive()) { window.dispatchEvent(new Event('osk-back')); return; }
  if (isYouTubeOpen()) {
    // Try browser back; if nothing to go back to, close panel
    const view = document.getElementById('ytWebview');
    if (view && view.canGoBack()) { view.goBack(); return; }
    closePanel();
    return;
  }
  if (panelOpen) { closePanel(); return; }
});

ctrl.on('y', () => {
  if (isYouTubeOpen()) { ytFocusSearch(); return; }
  toggleMute();
});

// LB/RB: browser back/fwd in YouTube, or tab nav in panels
ctrl.on('tab', ({ dir }) => {
  if (isYouTubeOpen()) {
    const view = document.getElementById('ytWebview');
    if (dir === -1 && view.canGoBack())    view.goBack();
    if (dir ===  1 && view.canGoForward()) view.goForward();
    return;
  }
});

ctrl.on('rt', () => changeVolume(5));
ctrl.on('lt', () => changeVolume(-5));

// ── Keyboard fallback ─────────────────────────
window.addEventListener('keydown', e => {
  if (document.activeElement.tagName === 'INPUT') return;
  if (e.key === 'ArrowLeft')  goTo(currentIndex - 1);
  if (e.key === 'ArrowRight') goTo(currentIndex + 1);
  if (e.key === 'Enter') {
    if (panelOpen) return;
    activateSection(sections[currentIndex]);
  }
  if (e.key === 'Escape') closePanel();
});

// ── Init ──────────────────────────────────────
rebuildCarousel();
goTo(0);
initVolume();
