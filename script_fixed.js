/* ═══════════════════════════════════════════════════════
   F L E X O R A  —  App Logic  (clean, real-API build)
   ═══════════════════════════════════════════════════════ */

'use strict';

/* ════ 1. API LAYER ════ */
const API_BASE = 'https://api.cinemind.name.ng';
const API_KEY  = 'Godszeal';

const api = {
  async get(path, params = {}) {
    try {
      const url = new URL(API_BASE + path);
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
      });
      url.searchParams.set('apikey', API_KEY);
      const res = await fetch(url.toString(), { headers: { Accept: 'application/json' } });
      if (!res.ok) { console.warn(`HTTP ${res.status} on ${path}`); return null; }
      return res.json();
    } catch(e) {
      console.warn(`api.get(${path}) error:`, e.message);
      return null;
    }
  },

  trending()        { return this.get('/api/trending', {}); },
  hotSeries()       { return this.get('/api/hot-movies-series', {}); },
  homepage()        { return this.get('/api/homepage', {}); },

  search(q, type) {
    const cap = (type || 'ALL').toUpperCase();
    return this.get('/api/search', { query: q, subjectType: cap, page: 1, perPage: 24 });
  },

  itemDetails(id)   { return this.get('/api/item-details', { subjectId: id }); },

  media(sid, path, s, e) {
    return this.get('/api/media', {
      subjectId:  sid,
      detailPath: path,
      season:     s || 0,
      episode:    e || 0,
    });
  },

  proxyUrl(u)       { return `${API_BASE}/api/proxy?url=${encodeURIComponent(u)}&apikey=${API_KEY}`; },
  proxyDownload(u, quality) { return `${API_BASE}/api/proxy-download?url=${encodeURIComponent(u)}&name=Movie&quality=${encodeURIComponent(quality)}&apikey=${API_KEY}`; },
  recs(id)          { return this.get('/api/recommendations', { subjectId: id }); },
  popular()         { return this.get('/api/popular-searches', {}); },
};

/* ════ 2. HELPERS ════ */
const $  = s => document.querySelector(s) || document.querySelector(`#${s}`);
const qs = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const esc = t => { const d = document.createElement('div'); d.textContent = t || ''; return d.innerHTML; };

// Every image URL is routed through the API proxy so the browser gets
// CORS-safe bytes.  If a calling code (or a previous pass) already injected
// a /W/H/ resolution prefix after the date folder, strip it before proxying —
// the CDN only hosts the original date-folder layout.
function imgUrl(url, w = 500) {
  const u = url || '';
  if (u.startsWith(API_BASE) || u.startsWith('data:')) return u;
  // strip any injected /digits/digits/ segment(s) that sit between the
  // date folder (/YYYY/MM/DD/) and the real filename
  const clean = u.replace(/^(https?:\/\/[^\/]+\/image\/\d{4}\/\d{2}\/\d{2})(\/\d+\/\d+)+/, '$1');
  return `${API_BASE}/api/proxy?url=${encodeURIComponent(clean)}&apikey=${API_KEY}`;
}

/* ════ 3. STORAGE ════ */
const db = {
  getWL()   { return JSON.parse(localStorage.getItem('flex_wl')   || '[]'); },
  setWL(v)  { localStorage.setItem('flex_wl',   JSON.stringify(v)); },
  getDL()   { return JSON.parse(localStorage.getItem('flex_dl')   || '[]'); },
  setDL(v)  { localStorage.setItem('flex_dl',   JSON.stringify(v)); },
  addDL(item){ const c = this.getDL(); c.unshift(item); this.setDL(c.slice(0, 300)); },
  toggleWL(id) {
    const c = this.getWL();
    const i = c.indexOf(id);
    return i > -1 ? (c.splice(i, 1), this.setWL(c), false) : (c.push(id), this.setWL(c), true);
  },
};

/* ════ 4. NOISE CANVAS ════ */
function initNoise() {
  const c = $('#noiseCanvas');
  if (!c) return;
  const ctx = c.getContext('2d');
  function draw() {
    c.width  = window.innerWidth;
    c.height = window.innerHeight;
    const id = ctx.createImageData(c.width, c.height);
    const px = id.data;
    for (let i = 0; i < px.length; i += 4) {
      px[i] = px[i+1] = px[i+2] = Math.random() * 255 | 0;
      px[i+3] = 18;
    }
    ctx.putImageData(id, 0, 0);
  }
  setInterval(draw, 80);
  draw();
  window.addEventListener('resize', draw);
}

/* ════ 5. HERO ANIMATED CANVAS ════ */
function initHeroCanvas() {
  const cv = $('#heroBg');
  if (!cv || cv.tagName !== 'CANVAS') return;
  const ctx = cv.getContext('2d');
  let W, H, t = 0;
  resize();
  window.addEventListener('resize', resize);

  function resize() {
    const r = cv.parentElement.getBoundingClientRect();
    W = cv.width  = r.width  || 1200;
    H = cv.height = r.height || 600;
  }

  function resizeLoop() {
    const r = cv.parentElement.getBoundingClientRect();
    if (W !== r.width || H !== r.height) resize();
    requestAnimationFrame(resizeLoop);
  }

  function loop() {
    t += 0.004;
    ctx.clearRect(0, 0, W, H);
    [[.28,.38,.48,[90,80,255]],[.72,.55,.38,[78,220,200]],[.5,.18,.28,[255,100,180]]].forEach(b=>{
      const dx=(b[0]+Math.sin(t*1.2+b[0])*.24)*W;
      const dy=(b[1]+Math.cos(t*.9+b[1])*.22)*H;
      const r=Math.min(W,H)*b[2];
      const g=ctx.createRadialGradient(dx,dy,0,dx,dy,r);
      g.addColorStop(0,`rgba(${b[3]},.24)`);
      g.addColorStop(.7,`rgba(${b[3]},.08)`);
      g.addColorStop(1,`rgba(${b[3]},0)`);
      ctx.fillStyle=g; ctx.beginPath(); ctx.arc(dx,dy,r,0,Math.PI*2); ctx.fill();
    });
    requestAnimationFrame(loop);
  }
  loop();
  resizeLoop();
}

/* ════ 6. HERO BACKDROP — safe setHero ════
   Image failures MUST NOT leave the DOM broken.
   If the remote cover can't load, the canvas canvas stays in place and text still renders. */
function setHero(subject) {
  if (!subject) return;
  const sid   = subject.subjectId;
  const dp    = subject.detailPath || '';
  const title = subject.title || 'Flexora';

  // ── always update text ──────────────────────────────────
  $('#heroTitle').textContent  = title;
  $('#heroSub').textContent    = `${subject.subjectType === 2 ? 'Series' : 'Movie'} · Stream · Watchlist · Download`;
  $('#heroYear').textContent   = (subject.releaseDate || '').slice(0, 4);
  $('#heroGenre').textContent  = ((subject.genre || '').split(',')[0] || '').trim();
  const rSpan = qs('#heroRating span');
  if (rSpan) rSpan.textContent = subject.imdbRatingValue || '—';

  ['heroPlayBtn','heroWatchlistBtn','heroDownloadBtn'].forEach(id => {
    const el = $(`#${id}`);
    if (el) el.disabled = false;
  });

  $('#heroPlayBtn').onclick       = () => openDetail({ subjectId: sid, detailPath: dp, title, cover: subject.cover?.url || '', subjectType: subject.subjectType, releaseDate: subject.releaseDate, imdbRatingValue: subject.imdbRatingValue, genre: subject.genre });
  $('#heroWatchlistBtn').onclick  = () => { db.toggleWL(sid); };
  $('#heroDownloadBtn').onclick   = () => showSection('downloads');

  // ── backdrop image — try: proxy → strip & proxy → blob fallback ──
  const cover = subject.cover?.url || '';
  if (!cover) return;

  // strip any injected /W/H/ segments NOW so all attempts start clean
  const bareCdn = cover.replace(/^(https?:\/\/[^\/]+\/image\/\d{4}\/\d{2}\/\d{2})(\/\d+\/\d+)+/, '$1');

  function tryLoad(img, url) {
    img.src = url;
    // onload: swap canvas for this loaded image
    img.onload  = () => { const prev = $('#heroBg'); if (prev) prev.replaceWith(img); };
    // onerror: throw so the outer try/catch hits the next fallback
    img.onerror = () => { throw new Error('img load fail'); };
  }

  try {
    const img = document.createElement('img');
    img.alt          = title;
    img.decoding     = 'async';
    img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2;filter:brightness(.55) contrast(1.1);';
    // Strategy: proxy the bare CDN url with the requested dimensions stripped
    // (dimensions are irrelevant for CDN storage — only the bare path exists).
    tryLoad(img, imgUrl(bareCdn));
    $('#heroBanner')?.prepend(img);

  } catch(e1) {
    // CDN may respond to bare path via proxy if the date folder has refreshed.
    // Try a second pass (another tryLoad invokes img.onerror → throw again here).
    try {
      const img2 = document.createElement('img');
      img2.alt          = title;
      img2.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2;filter:brightness(.55) contrast(1.1);';
      tryLoad(img2, imgUrl(bareCdn));
      $('#heroBanner')?.querySelectorAll('img[style]').forEach(el => { if (el !== img2) el.remove(); });
      $('#heroBanner')?.prepend(img2);
    } catch(e2) {
      // last resort: fetch-proxy → blob → dataURL
      loadAsBlob(cover).then(dataUrl => {
        if (!dataUrl) return;
        const img3 = document.createElement('img');
        img3.alt          = title;
        img3.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2;filter:brightness(.55) contrast(1.1);';
        img3.onload        = () => { const prev = $('#heroBg'); if (prev) prev.replaceWith(img3); };
        img3.src = dataUrl;
        $('#heroBanner')?.querySelectorAll('img[style]').forEach(el => { if (el !== img3) el.remove(); });
        $('#heroBanner')?.prepend(img3);
      });
    }
  }
}

/* ════ 7. NAVIGATION ════ */
let _currentSection = 'home';
function showSection(id) {
  _currentSection = id;
  $$('.page-section').forEach(s => s.classList.remove('active'));
  const el = $(`#section-${id}`);
  if (el) { el.classList.remove('active'); void el.offsetWidth; el.classList.add('active'); }

  $$('.nav-btn[data-section], .bnav-item').forEach(b => {
    b.classList.toggle('active', b.dataset.section === id);
  });
  if (id === 'downloads') renderDownloadsPage();
  if (id === 'watchlist')  renderWatchlistPage();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.addEventListener('click', e => {
  const btn = e.target.closest('[data-section]');
  if (btn) showSection(btn.dataset.section);
});

$('#searchInput')?.addEventListener('keydown', e => {
  if (e.key === 'Enter') doSearch(e.target.value.trim());
});

$('#searchIconBtn')?.addEventListener('click', () => {
  showSection('search');
  $('#searchInput')?.focus();
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeModal(); closePlayer(); }
});

/* ════ 8. SEARCH ════ */
async function doSearch(q) {
  if (!q?.trim()) return;
  const grid   = $('#searchResultsGrid');
  const empty  = $('#searchEmpty');
  const loader = $('#searchLoading');

  grid.innerHTML  = '';
  loader?.classList.remove('hidden');
  empty?.classList.add('hidden');

  try {
    const resultSets = await Promise.all([
      api.search(q, 'MOVIE'),
      api.search(q, 'SERIES'),
    ]);
    const items = resultSets.flat().flatMap(r => r?.data?.items || []);

    loader?.classList.add('hidden');
    if (!items.length) {
      empty.innerHTML = `<div class="empty-state"><div class="empty-icon"><svg viewBox="0 0 80 80" fill="none"><rect x="8" y="12" width="64" height="46" rx="6" stroke="#3f4060" stroke-width="2.5"/><line x1="24" y1="29" x2="56" y2="53" stroke="#ff6b6b" stroke-width="2.5"/><line x1="56" y1="29" x2="24" y2="53" stroke="#ff6b6b" stroke-width="2.5"/></svg></div><p>No results for "${esc(q)}"</p></div>`;
      empty.classList.remove('hidden');
      return;
    }
    items.forEach(s => grid.appendChild(makeCard(s)));
  } catch {
    loader?.classList.add('hidden');
    empty.innerHTML = '<div class="empty-state"><p>Search failed. Please try again.</p></div>';
    empty.classList.remove('hidden');
  }
}

/* ════ 9. CARD FACTORY ════ */
// Try to load a remote URL as a blob and paint it as a data-uri on an <img>.
// Used as a final fallback when the normal proxy path 404s in the browser.
const _blobCache = new Map();
async function loadAsBlob(url) {
  if (_blobCache.has(url)) return _blobCache.get(url);
  try {
    const res = await fetch(imgUrl(url));
    if (!res.ok) throw new Error('not ok');
    const blob = await res.blob();
    const reader = new FileReader();
    const p = new Promise((ok, fail) => { reader.onload = () => ok(reader.result); reader.onerror = fail; });
    reader.readAsDataURL(blob);
    const dataUrl = await p;
    _blobCache.set(url, dataUrl);
    return dataUrl;
  } catch(e) { return null; }
}

function makeCard(subject, opts = {}) {
  const sid    = subject.subjectId || subject.id || '';
  const dp     = subject.detailPath || '';
  const title  = subject.title || 'Untitled';
  const cover  = subject.cover?.url || '';
  const rawUrl = cover || '';
  const rating = subject.imdbRatingValue || '';
  const year   = (subject.releaseDate || '').slice(0, 4);
  const type   = subject.subjectType === 2 ? 'Series' : 'Movie';
  const inWl   = db.getWL().includes(sid);

  const card = document.createElement('article');
  card.className = 'card';
  card.setAttribute('role', 'button');
  card.setAttribute('tabindex', '0');
  card.setAttribute('aria-label', `${title} — ${type}`);

  card.innerHTML = `
    <img src="${esc(imgUrl(rawUrl))}" alt="${esc(title)}" loading="lazy" />
    <div class="card-overlay">
      <p class="card-title">${esc(title)}</p>
      <p class="card-meta">
        ${rating ? `<span class="card-imdb"><svg viewBox="0 0 12 12" fill="currentColor" style="width:12px;height:12px"><polygon points="6 1 7.5 4.2 11 4.7 8.5 7 9.3 10.3 6 8.5 2.7 10.3 3.5 7 1 4.7 4.5 4.2"/></svg> ${esc(rating)}</span>` : ''}
        ${year ? `<span>${esc(year)}</span>` : ''}
        <span>${type}</span>
      </p>
    </div>
    <button class="card-wl-btn ${inWl ? 'in-wl' : ''}" data-sid="${esc(sid)}" data-dp="${esc(dp)}"
            title="${inWl ? 'Remove from Watchlist' : 'Add to Watchlist'}">
      <svg viewBox="0 0 24 24" fill="${inWl ? 'currentColor' : 'none'}" stroke="currentColor"
           stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
      </svg>
    </button>`;

  // ── image error fallback: strip injected resolutions and retry, then blob-fetch ──
  const cardImg  = card.querySelector('img');
  const origSrc  = rawUrl;

  if (cardImg) {
    cardImg.addEventListener('error', async () => {
      if (cardImg.src !== imgUrl(origSrc)) {
        cardImg.src = imgUrl(origSrc);
        return;
      }
      const bareCdn = origSrc.replace(/^(https?:\/\/[^\/]+\/image\/\d{4}\/\d{2}\/\d{2})(\/\d+\/\d+)+/, '$1');
      try {
        const r = await fetch(imgUrl(bareCdn));
        if (r.ok) { cardImg.src = imgUrl(bareCdn); return; }
      } catch(_) {}
      const data = await loadAsBlob(origSrc);
      if (data) { cardImg.src = data; return; }
      cardImg.style.opacity = '.15';
    });

    // ── availability badge: green = streams confirmed, red = none yet ──
    (async () => {
      const has = await hasStreams(sid, dp);
      card.classList.toggle('has-streams', has);
      card.classList.toggle('no-streams', !has);
    })();
  }

  card.addEventListener('click', e => {
    if (e.target.closest('.card-wl-btn')) {
      e.stopPropagation();
      const btnEl  = card.querySelector('.card-wl-btn');
      const nowInWL = db.toggleWL(sid);
      btnEl.classList.toggle('in-wl', nowInWL);
      btnEl.querySelector('svg').setAttribute('fill', nowInWL ? 'currentColor' : 'none');
      if (_currentSection === 'watchlist') renderWatchlistPage();
      return;
    }
    openDetail({ subjectId: sid, detailPath: dp, title, cover, subjectType: subject.subjectType, releaseDate: subject.releaseDate, imdbRatingValue: rating, genre: subject.genre });
  });

  card.addEventListener('keydown', e => {
    if (e.key === 'Enter') openDetail({ subjectId: sid, detailPath: dp, title, cover, subjectType: subject.subjectType, releaseDate: subject.releaseDate, imdbRatingValue: rating, genre: subject.genre });
  });

  return card;
}

/* ════ 10. CAROUSEL ENGINE ════ */
function initCarousel(trackId) {
  const track = $(`#${trackId}`);
  if (!track) return;
  let down = false, startX, startScroll;
  const onDown = x => { down = true; startX = x - track.offsetLeft; startScroll = track.scrollLeft; };
  const onMove = x => { if (!down) return; track.scrollLeft = startScroll - (x - track.offsetLeft) * 1.5; };

  track.addEventListener('mousedown',  e => onDown(e.pageX));
  track.addEventListener('mouseleave', ()  => { down = false; });
  track.addEventListener('mouseup',    ()  => { down = false; });
  track.addEventListener('mousemove',  e  => onMove(e.pageX));

  let touchX = 0;
  track.addEventListener('touchstart', e => { touchX = e.touches[0].clientX; }, { passive: true });
  track.addEventListener('touchmove',  e => {
    const dx = touchX - e.touches[0].clientX;
    track.scrollLeft += dx;
    touchX = e.touches[0].clientX;
  }, { passive: true });

  track.addEventListener('wheel', e => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); track.scrollLeft += e.deltaY; }
  }, { passive: false });
}

function fillCarousel(innerId, subjects) {
  const inner = $(`#${innerId}`);
  if (!inner) return;
  inner.innerHTML = '';
  subjects.forEach(s => { if (s?.subjectId) inner.appendChild(makeCard(s)); });
  const track = inner.closest('.carousel-track');
  if (track) initCarousel(track.id);
}

/* ════ 11. HOME — LOAD ALL SECTIONS ════ */
// Maps each carousel to an API call + a field extractor.
// Adding a new category here = zero changes elsewhere.
const CAROUSEL_CFG = [
  { id: 'inner-trending',  label: 'Trending Now',  icon: '📈',              fetch: () => api.trending(),                        items: r => r?.data?.subjectList ?? []              },
  { id: 'inner-hot',       label: 'Hot Movies',    icon: '🔥',              fetch: () => api.hotSeries(),                       items: r => r?.data?.movie   ?? []  },
  { id: 'inner-series',    label: 'Popular Series',icon: '📺',              fetch: () => api.hotSeries(),                       items: r => r?.data?.tv       ?? []  },
  { id: 'inner-homepage',  label: 'Featured',     icon: '⭐',  homeOnly: true,  fetch: () => api.trending(),                        items: r => r?.data?.subjectList ?? []  },
  // ── extra genre categories: add more rows just like this ──────────────────────────
  { id: 'inner-action',    label: 'Action',        icon: '💥',  search: { q: 'action',     type: 'ALL' } },
  { id: 'inner-comedy',    label: 'Comedy',        icon: '😂',  search: { q: 'comedy',     type: 'ALL' } },
  { id: 'inner-horror',    label: 'Horror',        icon: '👻',  search: { q: 'horror',     type: 'ALL' } },
  { id: 'inner-scifi',     label: 'Sci-Fi',        icon: '🚀',  search: { q: 'sci-fi',     type: 'ALL' } },
  { id: 'inner-drama',     label: 'Drama',         icon: '🎭',  search: { q: 'drama',      type: 'ALL' } },
  { id: 'inner-romance',   label: 'Romance',       icon: '❤️',  search: { q: 'romance',    type: 'ALL' } },
  { id: 'inner-thriller',  label: 'Thriller',      icon: '🔪',  search: { q: 'thriller',   type: 'ALL' } },
  { id: 'inner-documentary',label:'Documentary',   icon: '🎬',  search: { q: 'documentary',type: 'ALL' } },
  { id: 'inner-animation', label: 'Animation',     icon: '✨',  search: { q: 'animation',  type: 'ALL' } },
  { id: 'inner-fantasy',   label: 'Fantasy',       icon: '🧙',  search: { q: 'fantasy',    type: 'ALL' } },
];

// Build skeleton HTML slots for every configured carousel
function initCarouselSlots() {
  const home = $('#section-home');
  if (!home) return;

  // ── sections that live on the home page right after the 3 built-in ones ──
  const afterBuiltIn = document.getElementById('homepageSection');
  const fragment = document.createDocumentFragment();

  // extra carousels that go on the home page
  CAROUSEL_CFG.slice(4).forEach(cfg => {
    const section = document.createElement('section');
    section.className = 'carousel-section';
    section.setAttribute('aria-label', cfg.label);
    section.innerHTML = `
      <div class="section-head">
        <h2 class="section-title" data-cat="${cfg.id.replace('inner-','')}">
          <span class="cat-icon" aria-hidden="true">${cfg.icon}</span>${esc(cfg.label)}
        </h2>
      </div>
        <div class="carousel-track" id="carousel-${cfg.id.replace('inner-','')}">
          <div class="carousel-inner" id="${cfg.id}"></div>
        </div>`;
    fragment.appendChild(section);
  });

  if (afterBuiltIn) afterBuiltIn.after(fragment);
}

async function initHome() {
  initCarouselSlots();

  const skeletonHTML = '<div class="card-skeleton" style="width:152px"></div>';
  CAROUSEL_CFG.forEach(cfg => {
    const el = $(`#${cfg.id}`);
    if (el) el.innerHTML = skeletonHTML.repeat(6);
  });

const hotRes = await api.hotSeries();
  const hotData = hotRes?.data || {};
  const movies = (hotData.movie || []).slice(0, 12);
  const tv = (hotData.tv || []).slice(0, 12);

  // Populate carousels from hot-movies-series
  if (movies.length) fillCarousel('inner-hot', movies);
  if (tv.length) fillCarousel('inner-series', tv);

  // Hero from TV series with good rating
  const heroPick = tv.find(s => +s.imdbRatingValue >= 8) || tv[0] || movies[0];
  if (heroPick) {
    setHero(heroPick);
    if (tv.length > 1) startHeroRotator(tv);
  }

  // Genre carousels in parallel
  await Promise.all(
    CAROUSEL_CFG.slice(2).map(async cfg => {
      if (!cfg.search) return;
      try {
        const r = await api.search(cfg.search.q, cfg.search.type);
        fillCarousel(cfg.id, (r?.data?.items || []).slice(0, 18));
      } catch(_) {}
    })
  );
}

/* ════ 12. DETAIL MODAL ════ */
let _sid = '', _dp = '', _type = 1, _cover = '';

function closeModal() {
  $('#detailModal')?.classList.remove('modal-lg');
  $('#detailModal')?.classList.add('hidden');
  document.body.style.overflow = '';
  _sid = _dp = '';
  _modalIsFS = false;
}

$('#modalCloseBtn')?.addEventListener('click', closeModal);
$('#detailModal')?.addEventListener('click', e => { if (e.target === e.currentTarget) closeModal(); });

async function openDetail({ subjectId, detailPath, title, cover, subjectType, releaseDate, imdbRatingValue, genre }) {
  if (!subjectId || !detailPath) return;
  _sid   = subjectId;
  _dp    = detailPath;
  _type  = subjectType || 1;
  _cover = cover || '';

  const modal = $('#detailModal');
  document.body.style.overflow = 'hidden';
  modal.classList.remove('hidden');
  openModalFullscreen();   // always open detail modal in fullscreen

  if ($('#mediaContent')) $('#mediaContent').innerHTML = '<div class="loading-ring-wrap"><div class="ring"></div></div>';

  // Load detail + recommendations + media in parallel
  try {
    const [detailRes, recsRes, mediaRes] = await Promise.allSettled([
      api.itemDetails(subjectId),
      api.recs(subjectId),
      api.media(subjectId, detailPath),
    ]);

    // ── DETAIL ──
    const d   = detailRes.status === 'fulfilled' && detailRes.value ? detailRes.value : {};
    const sub = d?.data?.subject || {};

    $('#modalTitle').textContent = sub.title || title || '';
    const desc = sub.description || sub.excerpt || d?.data?.introduction || 'No description available.';
    $('#modalDescription').textContent = desc;

    const yr  = sub.releaseDate?.slice(0, 4) || releaseDate?.slice(0, 4) || '';
    const dur = _type === 2 ? '' : (sub.duration ? `${Math.round(+sub.duration / 60)} min` : '');
    const typeLabel = _type === 2 ? 'TV Series' : 'Movie';
    $('#modalMeta').textContent = [yr, dur, typeLabel, sub.countryName].filter(Boolean).join('  ·  ');

    const ir = sub.imdbRatingValue || imdbRatingValue;
    qs('#modalImdbBadge span') && (qs('#modalImdbBadge span').textContent = ir ? `IMDb ${esc(ir)}` : '');
    if (!ir) qs('#modalImdbBadge')?.classList.add('hidden');
    else     qs('#modalImdbBadge')?.classList.remove('hidden');

    const gEl = $('#modalGenres'); if (gEl) gEl.innerHTML = '';
    (sub.genre || genre || '').split(',').map(g=>g.trim()).filter(Boolean).forEach(gName => {
      const chip = document.createElement('span');
      chip.className = 'genre-chip'; chip.textContent = gName;
      gEl?.appendChild(chip);
    });

    // Subtitles language string
    const subVal = sub.subtitles?.toString() || '';
    const stEl = $('#modalSubtitles');
    if (stEl) {
      stEl.textContent = subVal ? `Subtitles: ${subVal}` : '';
      stEl.classList.toggle('hidden', !subVal);
    }

    // Poster / backdrop
    const bg  = imgUrl(sub.stills?.url || sub.cover?.url || _cover || '', 1080);
    const pst = imgUrl(sub.cover?.url || _cover || '', 420);
    const mbg = $('#modalBackdropImg');
    const mpst = $('#modalPosterImg');
    if (mbg) { mbg.src = bg;  mbg.alt = sub.title || title || ''; }
    if (mpst) { mpst.src = pst; mpst.alt = sub.title || title || ''; }

    // Play button
    const pBtn = $('#detailPlayBtn');
    pBtn && (pBtn.onclick = async () => { await playMedia(subjectId, detailPath, _type === 2); });

    // Load Stream / Download tabs
    await loadMediaTabs(subjectId, detailPath, mediaRes);

    // Setup series selector if TV series
    const seriesSelector = $('#seriesSelector');
    if (seriesSelector) {
      seriesSelector.style.display = (_type === 2) ? 'block' : 'none';
      if (_type === 2) populateSeasons(subjectId, detailPath);
    }

    // Setup tab switching
    document.querySelectorAll('.detail-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.tab;
        document.querySelectorAll('.detail-tab').forEach(t => t.classList.toggle('active', t === tab));
        document.querySelectorAll('.detail-tab-panel').forEach(p => {
          p.style.display = (p.id === `tab-${target}`) ? 'block' : 'none';
        });
        if (target === 'episodes') {
          loadMediaTabs(subjectId, detailPath);
        }
      });
    });

    // ── RECOMMENDATIONS ──
    if (recsRes.status === 'fulfilled' && recsRes.value) {
      const recItems = recsRes.value?.data?.items || [];
      if (recItems.length) {
        const wrapper = $('#modalRecs');
        if (wrapper) {
          wrapper.classList.remove('hidden');
          const grid = wrapper.querySelector('.recs-grid');
          if (grid) {
            grid.innerHTML = '';
            recItems.slice(0, 12).forEach(item => {
              if (item?.subjectId) grid.appendChild(makeCard(item));
            });
          }
        }
      }
    }

  } catch(e) {
    console.error('openDetail error:', e);
    if ($('#modalDescription')) $('#modalDescription').textContent = 'Error loading details. Please try again.';
  }
}

// ── SEASON/EPISODE SELECTOR ─────────────────────────────────────
async function populateSeasons(sid, dp) {
  const seasonSelect = $('#seasonSelect');
  const episodeSelect = $('#episodeSelect');
  if (!seasonSelect || !episodeSelect) return;

  // Default 5 seasons, dynamic later if API provides season data
  seasonSelect.innerHTML = '';
  for (let i = 1; i <= 5; i++) {
    const opt = document.createElement('option');
    opt.value = i; opt.textContent = `Season ${i}`;
    seasonSelect.appendChild(opt);
  }
  populateEpisodes(1);

  seasonSelect.addEventListener('change', () => {
    populateEpisodes(seasonSelect.value);
  });
  episodeSelect.addEventListener('change', async () => {
    if (episodeSelect.value) {
      await playMedia(sid, dp, true, parseInt(seasonSelect.value), parseInt(episodeSelect.value));
    }
  });
}

function populateEpisodes(seasonNum) {
  const episodeSelect = $('#episodeSelect');
  if (!episodeSelect) return;
  episodeSelect.innerHTML = '';
  const episodes = [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,-1,-2];
  episodes.forEach(ep => {
    const opt = document.createElement('option');
    opt.value = ep;
    opt.textContent = ep > 0 ? `Episode ${ep}` : ep === -1 ? 'Specials' : 'OVA';
    episodeSelect.appendChild(opt);
  });
}

function renderCast(castList) {
  const castGrid = $('#modalCast');
  if (!castGrid) return;
  castGrid.innerHTML = '';
  (castList || []).slice(0, 12).forEach(member => {
    const div = document.createElement('div');
    div.className = 'cast-item';
    div.innerHTML = `
      <img src="${imgUrl(member.avatarUrl || '', 80)}" alt="${member.name}" loading="lazy" />
      <p class="cast-name">${member.name}</p>
      <p class="cast-char">${member.character}</p>`;
    castGrid.appendChild(div);
  });
}

// ── helpers to toggle modal between windowed / fullscreen ─────────
let _modalIsFS = false;
function openModalFullscreen() {
  if (_modalIsFS) return;
  const modal = $('#detailModal');
  if (!modal) return;
  modal.classList.add('modal-lg');
  document.body.style.overflow = 'hidden';
  _modalIsFS = true;
}
function closeModalNormal() {
  if (!_modalIsFS) return;
  const modal = $('#detailModal');
  if (modal) modal.classList.remove('modal-lg');
  document.body.style.overflow = '';
  _modalIsFS = false;
}

// ── AVAILABILITY CACHE ─────────────────────────────────────────
// Stores which subjectIds we have already inspected for stream data,
// so we don't hit /api/media twice per card in every carousel.
const _availCache = new Map();   // sid → boolean

// ─────────────────────────────────────────────────────────────────
// Returns true once we have confirmed downloads exist for this title
// (cached so every card in every carousel reuses the same result).
// Checks in order: media API → passes 0/0 so it's safe for both types.
// ─────────────────────────────────────────────────────────────────
async function hasStreams(sid, dp) {
  if (sid == null) return false;
  if (_availCache.has(sid)) return _availCache.get(sid);
  try {
    const r  = await api.media(sid, dp, 0, 0);
    const dl = r?.data?.downloads?.data?.downloads || [];
    const ok  = dl.length > 0;
    _availCache.set(sid, ok);
    return ok;
  } catch(_) { _availCache.set(sid, false); return false; }
}

/* ════ 6a. HERO ROTATOR — fade-switch every 5 s ─────────── */
// Only rotates through subjects of the SAME type (prefer series).
let _heroQueue   = [];   // current rotation list
let _heroIdx     = 0;
let _heroTimer   = null;

function startHeroRotator(seriesList) {
  // keep only series (subjectType===2), fall back to whatever was passed
  const list = seriesList.filter(s => s.subjectType === 2);
  if (!list.length) return; // nothing to rotate
  _heroQueue = list;
  _heroIdx   = 1; // start from item 2 (item 0 already shown)
  clearInterval(_heroTimer);
  _heroTimer = setInterval(() => {
    _heroIdx = (_heroIdx + 1) % _heroQueue.length;
    const next = _heroQueue[_heroIdx];
    if (next) doHeroFade(next);
  }, 5000);
}

const _heroBusy = false; // prevent overlapping fades
function doHeroFade(subject) {
  const banner = $('#heroBanner');
  if (!banner || !subject) return;

  const cover = subject.cover?.url || '';
  const bareCdn = cover.replace(/^(https?:\/\/[^\/]+\/image\/\d{4}\/\d{2}\/\d{2})(\/\d+\/\d+)+/, '$1');

  // fade out content AND existing image together
  const content = $('#heroContent');
  const oldImg = $('#heroBg');
  const allImgs = banner?.querySelectorAll('img[style*="absolute"]');
  
  if (content) { content.style.transition = 'opacity .4s ease'; content.style.opacity = '0'; }
  allImgs?.forEach(img => { img.style.transition = 'opacity .4s ease'; img.style.opacity = '0'; });

  // build new background img
  const img = document.createElement('img');
  img.crossOrigin = 'anonymous';
  img.src         = imgUrl(bareCdn);
  img.alt         = subject.title;
  img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2;filter:brightness(.55) contrast(1.1);opacity:0;transition:opacity .4s ease;';
  img.onload       = () => {
    const old = $('#heroBg');
    if (old) old.remove();
    banner?.prepend(img);
    // fade image and content back in together after load
    setTimeout(() => {
      img.style.opacity = '1';
      if (content) { content.style.opacity = '1'; }
      setHeroTextOnly(subject);
    }, 10);
  };
  img.onerror = () => {
    if (content) content.style.opacity = '1';
    setHeroTextOnly(subject);
  };
  banner?.prepend(img);
}

function setHeroTextOnly(subject) {
  if (!subject) return;
  const sid   = subject.subjectId;
  const dp    = subject.detailPath || '';
  const title = subject.title || '';

  $('#heroTitle').textContent  = title;
  $('#heroSub').textContent    = `${subject.subjectType === 2 ? 'Series' : 'Movie'} · Stream · Watchlist · Download`;
  $('#heroYear').textContent   = (subject.releaseDate || '').slice(0, 4);
  $('#heroGenre').textContent  = ((subject.genre || '').split(',')[0] || '').trim();
  const rSpan = qs('#heroRating span');
  if (rSpan) rSpan.textContent = subject.imdbRatingValue || '—';

  ['heroPlayBtn','heroWatchlistBtn','heroDownloadBtn'].forEach(id => {
    const el = $(`#${id}`);
    if (el) el.disabled = false;
  });
  $('#heroPlayBtn').onclick       = () => openDetail({ subjectId: sid, detailPath: dp, title, cover: subject.cover?.url || '', subjectType: subject.subjectType, releaseDate: subject.releaseDate, imdbRatingValue: subject.imdbRatingValue, genre: subject.genre });
  $('#heroWatchlistBtn').onclick  = () => { db.toggleWL(sid); };
  $('#heroDownloadBtn').onclick   = () => showSection('downloads');
}

/* ════ 7. NAVIGATION ════ */

/* ════ 13. MEDIA TABS ════ */
async function loadMediaTabs(sid, path, mediaRes) {
  const tabs  = $('#mediaTabs');
  const body  = $('#mediaContent');
  if (tabs) tabs.innerHTML = '';
  if (body) body.innerHTML = '<div class="empty-state" style="padding:32px"><div class="loading-ring-wrap"><div class="ring"></div></div></div>';

  let data = {};
  if (mediaRes?.status === 'fulfilled' && mediaRes.value) {
    data = mediaRes.value?.data || {};
  } else {
    const fresh = await api.media(sid, path);
    data = fresh?.data || {};
  }

  // downloads: res.data.downloads.data.downloads[]
  const dlData = data?.downloads?.data   || {};
  const downloads = dlData.downloads  || [];
  const captions  = dlData.captions   || data?.subtitles?.data?.captions || [];

  if (sid) _availCache.set(sid, downloads.length > 0);
  const badgeCard = document.querySelector(`.card[data-sid="${sid}"]`);
  if (badgeCard) badgeCard.classList.toggle('has-streams', downloads.length > 0);

  if (downloads.length) {
    const streamTab = makeMediaTab(`▶ Stream (${downloads.length} qualities)`, 'stream');
    const dlTab = makeMediaTab('↓ Download', 'download');
    tabs.appendChild(streamTab);
    tabs.appendChild(dlTab);

    function showStreamTab() {
      $$('.media-tab').forEach(t => t.classList.toggle('active', t === streamTab));
      renderStreamItems(body, sid, path, downloads);
    }
    function showDlTab() {
      $$('.media-tab').forEach(t => t.classList.toggle('active', t === dlTab));
      renderDownloadItems(body, sid, path, downloads, captions);
    }

    streamTab.addEventListener('click', showStreamTab);
    dlTab.addEventListener('click', showDlTab);
    showStreamTab();
  } else {
    body.innerHTML = '<div class="empty-state" style="padding:32px"><p>No streams or downloads available for this title yet.<br>Try another title or check back later.</p></div>';
  }
}

function makeMediaTab(label, id) {
  const btn = document.createElement('button');
  btn.className = 'media-tab';
  btn.textContent = label;
  return btn;
}

// ── STREAM TAB ───────────────────────────────────────────
function renderStreamItems(container, sid, path, downloads) {
  if (!container || !downloads.length) return;
  container.innerHTML = '<div class="media-list"></div>';
  const list = container.querySelector('.media-list');

  downloads.forEach(d => {
    const qty = d.resolution ? `${d.resolution}p` : (d.title || 'Stream');
    const size = d.size ? fmtSize(+d.size) : '';
    const item = document.createElement('div');
    item.className = 'media-item';
    item.innerHTML = `
      <div class="media-item-label">
        <p class="mi-quality">▶ ${esc(qty)}</p>
        <p class="mi-size">${esc(size)}</p>
      </div>
      <button class="stream-btn" data-surl="${esc(d.streamUrl || d.url || '')}">
        <svg viewBox="0 0 16 16" fill="currentColor"><polygon points="3 2 13 8 3 14"/></svg> Play
      </button>`;
    list.appendChild(item);
  });

  container.querySelectorAll('.stream-btn').forEach(b => {
    b.addEventListener('click', () => {
      const url = b.dataset.surl;
      if (url) openPlayerRaw(url);
    });
  });
}

// ── DOWNLOAD TAB ─────────────────────────────────────────
function renderDownloadItems(container, sid, path, downloads, captions) {
  if (!container || !downloads.length) return;
  container.innerHTML = '<div class="media-list"></div>';
  const list = container.querySelector('.media-list');

  downloads.forEach(d => {
    const qty = d.resolution ? `${d.resolution}p` : (d.title || 'Download');
    const size = d.size ? fmtSize(+d.size) : '';
    const dlUrl = d.downloadUrl || api.proxyDownload(d.url, d.resolution || 'Movie');
    const item = document.createElement('div');
    item.className = 'media-item';
    item.innerHTML = `
      <div class="media-item-label">
        <p class="mi-quality">↓ ${esc(qty)}</p>
        <p class="mi-size">${esc(size)}</p>
      </div>
      <a class="dl-btn" href="${esc(dlUrl)}" target="_blank" rel="noopener" download>
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M8 2v9m0 0-3-3m3 3 3-3"/><line x1="2" y1="14" x2="14" y2="14"/>
        </svg> Download
      </a>`;
    list.appendChild(item);

    const dlLink = item.querySelector('.dl-btn');
    dlLink?.addEventListener('click', () => {
      db.addDL({ subjectId: sid, title: $('#modalTitle')?.textContent || '', quality: qty, size, url: dlUrl, cover: _cover });
    });
  });
}

// ── SUBTITLES SECTION ────────────────────────────────────
function renderCaptionsSection(captions) {
  if (!captions?.length) return '';
  return `<h3 class="modal-section-title">${esc(`Subtitles (${captions.length} languages)`)}</h3>
    <div class="media-tabs">
      ${captions.map(c => {
        const dlUrl = api.proxyUrl(c.url || c.downloadUrl || '');
        return `<a class="dl-btn" href="${esc(dlUrl)}" target="_blank" rel="noopener" style="margin-right:6px;margin-bottom:6px">
          <span class="sub-lang-icon">🌐</span> ${esc(c.language || c.lanName || '')}
        </a>`;
      }).join('')}
    </div>`;
}

function fmtSize(bytes) {
  if (!bytes || isNaN(+bytes)) return '';
  const b = +bytes;
  if (b >= 1073741824) return (b / 1073741824).toFixed(1) + ' GB';
  return (b / 1048576).toFixed(0) + ' MB';
}

/* ════ 14. PLAYER ════ */
function closePlayer() {
  const v = $('#videoPlayer');
  if (v) { v.pause(); v.src = ''; v.removeAttribute('src'); }
  $('#playerSpinner') && ($('#playerSpinner').style.display = 'none');
  $('#playerOverlay')?.classList.add('hidden');
}

$('#playerCloseBtn')?.addEventListener('click', closePlayer);
$('#playerOverlay')?.addEventListener('click', e => { if (e.target === e.currentTarget) closePlayer(); });

function openPlayerRaw(url) {
  if (!url) return;
  const proxied = url.startsWith(API_BASE) ? url : api.proxyUrl(url);
  $('#playerOverlay')?.classList.remove('hidden');
  loadPlayer(proxied);
}

async function playMedia(sid, dp, isSeries, season = 1, episode = 1) {
  $('#playerOverlay')?.classList.remove('hidden');
  const sp = $('#playerSpinner');
  if (sp) { sp.style.cssText = 'display:flex'; }
  try {
    const res = await api.media(sid, dp, season, episode);
    const d   = res?.data || {};
    const allItems = d.downloads?.data?.downloads || [];
    if (allItems.length) {
      const best = allItems.sort((a, b) => +(b.resolution||0) - +(a.resolution||0))[0];
      loadPlayer(best.streamUrl || best.url || '');
      return;
    }
    const sp2 = $('#playerSpinner');
    if (sp2) { sp2.innerHTML = '<span style="color:#8891b8">No stream available.</span>'; }
    setTimeout(() => { const s = qs('#playerSpinner'); if (s) s.style.display = 'none'; }, 2000);
  } catch(e) {
    console.error('playMedia:', e);
    const sp2 = $('#playerSpinner');
    if (sp2) { sp2.innerHTML = '<span style="color:#8891b8">Stream unavailable.</span>'; }
    setTimeout(() => { const s = qs('#playerSpinner'); if (s) s.style.display = 'none'; }, 2000);
  }
}

function loadPlayer(src) {
  const sp = $('#playerSpinner');
  const vid  = $('#videoPlayer');
  if (!vid || !src) return;
  if (sp) { sp.style.cssText = ''; sp.innerHTML = '<div class="ring"></div><span>Loading stream…</span>'; }
  vid.src = src;
  vid.load();
  vid.oncanplay = () => { sp && (sp.style.display = 'none'); vid.play().catch(e => /* autoplay blocked */ {}); };
  vid.onerror   = () => {
    if (sp) { sp.innerHTML = '<span style="color:#8891b8">Stream unavailable — try another title.</span>'; }
    setTimeout(() => { if (sp) sp.style.display = 'none'; }, 3000);
  };
}

/* ════ 15. DOWNLOADS PAGE ════ */
function renderDownloadsPage() {
  const list  = $('#downloadsList');
  const clr   = $('#clearDownloadsBtn');
  const empty = $('#dlEmptyState');
  const dl    = db.getDL();

  clr?.classList.toggle('hidden', !dl.length);
  clr && (clr.onclick = () => { db.setDL([]); renderDownloadsPage(); });
  empty?.classList.toggle('hidden', dl.length > 0);

  list?.querySelectorAll('.dl-entry').forEach(e => e.remove());

  dl.forEach((item, idx) => {
    const el = document.createElement('div');
    el.className = 'dl-entry downloads-item';
    const coverSrc = imgUrl(item.cover || '');
    el.innerHTML = `
      <img class="dl-poster" src="${esc(coverSrc)}" alt="" loading="lazy" onerror="this.style.opacity='.3'" />
      <div class="dl-info">
        <p class="dl-title">${esc(item.title || 'Untitled')}</p>
        <p class="dl-meta">${esc([item.quality, item.date].filter(Boolean).join(' · '))}</p>
        <p class="dl-file">${esc(item.filename || item.url || '')}</p>
      </div>
      <div class="dl-actions">
        <button class="btn-dl" onclick="window.open('${esc(api.proxyUrl(item.url))}','_blank','noopener')">
          <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 2v9m0 0-3-3m3 3 3-3"/><line x1="1" y1="13" x2="13" y2="13"/></svg>
          Open
        </button>
        <button class="btn-remove" title="Remove" aria-label="Remove">
          <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
            <line x1="4" y1="4" x2="10" y2="10"/><line x1="10" y1="4" x2="4" y2="10"/>
          </svg>
        </button>
      </div>`;
    el.querySelector('.btn-remove')?.addEventListener('click', () => {
      const c = [...db.getDL()]; c.splice(idx, 1); db.setDL(c); renderDownloadsPage();
    });
    list?.appendChild(el);
  });
}

/* ════ 16. WATCHLIST PAGE ════ */
async function renderWatchlistPage() {
  const grid  = $('#watchlistGrid');
  const empty = $('#wlEmptyState');
  const clr   = $('#clearWatchlistBtn');
  const ids   = db.getWL();

  clr?.classList.toggle('hidden', !ids.length);
  clr && (clr.onclick = () => { db.setWL([]); renderWatchlistPage(); });

  if (!ids.length) {
    grid.innerHTML = '';
    empty?.classList.remove('hidden');
    return;
  }
  empty?.classList.add('hidden');
  grid.innerHTML = '';

  const settled = await Promise.allSettled(ids.map(id => api.itemDetails(id)));
  settled.forEach(r => {
    if (r.status === 'fulfilled' && r.value) {
      const sub = r.value?.data?.subject;
      if (sub?.subjectId) grid.appendChild(makeCard(sub));
    }
  });
}

/* ═══════════════════════════════════════════════════════
   INIT  —  wire everything up and load home page
═══════════════════════════════════════════════════════ */
function boot() {
  initNoise();
  initHeroCanvas();

  // init every carousel that exists in the DOM
  CAROUSEL_CFG.forEach(cfg => {
    const trackEl = $(`#carousel-${cfg.id.replace('inner-','')}`);
    if (trackEl) initCarousel(trackEl.id);
  });

  showSection('home');
  initHome();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}

