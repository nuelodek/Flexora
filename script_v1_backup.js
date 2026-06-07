/* ═══════════════════════════════════════════════════════
   F L E X O R A  —  App Logic (API-driven homepage)
   ═══════════════════════════════════════════════════════ */

'use strict';

/* ════ 1. API LAYER ════ */
const API_BASE = 'https://gzmovieboxapi.septorch.tech';
const API_KEY  = 'Godszeal';

const api = {
  async get(path, params = {}) {
    try {
      const url = new URL(API_BASE + path);
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
      });
      if (!path.includes('apikey')) url.searchParams.set('apikey', API_KEY);
      const res = await fetch(url.toString(), { headers: { Accept: 'application/json' } });
      if (!res.ok) { console.warn(`HTTP ${res.status} on ${path}`); return null; }
      return res.json();
    } catch(e) {
      console.warn(`api.get(${path}) error:`, e.message);
      return null;
    }
  },

  homepage()        { return this.get('/api/homepage'); },
  search(q, type)   { return this.get(`/api/search?query=${encodeURIComponent(q)}&subjectType=${(type || 'ALL').toUpperCase()}&page=1&perPage=24`); },
  itemDetails(id)   { return this.get(`/api/item-details?subjectId=${id}`); },
  media(sid, path, s, e) { return this.get(`/api/media?subjectId=${sid}&detailPath=${path}&season=${s || 0}&episode=${e || 0}`); },
  recs(id)          { return this.get(`/api/recommendations?subjectId=${id}`); },
};

/* ════ 2. HELPERS ════ */
const $  = s => document.querySelector(s) || document.querySelector(`#${s}`);
const qs = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const esc = t => { const d = document.createElement('div'); d.textContent = t || ''; return d.innerHTML; };

function imgUrl(url, w = 500) {
  const u = typeof url === 'string' ? url : (url?.url || '');
  if (!u || u.startsWith(API_BASE) || u.startsWith('data:')) return u;
  return `${API_BASE}/api/proxy?url=${encodeURIComponent(u)}&apikey=${API_KEY}`;
}

const proxyUrl = u => `${API_BASE}/api/proxy?url=${encodeURIComponent(u)}&apikey=${API_KEY}`;
const proxyDownload = (u, quality) => `${API_BASE}/api/proxy-download?url=${encodeURIComponent(u)}&name=Movie&quality=${encodeURIComponent(quality)}&apikey=${API_KEY}`;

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

// ── HERO BACKGROUND — setHero ═════════════════════════════════════════════════════════════
function setHero(subject) {
   if (!subject) return;
   const sid = subject.subjectId;
   const dp = subject.detailPath || '';
   const title = subject.title || 'Zynema';
   const genreList = (subject.genre || '').split(',').map(g => g.trim()).filter(g => g);
   const rating = subject.imdbRatingValue || '--';

   $('#heroTitle').textContent = title;
    $('#heroRating .rating-value').textContent = rating;
    
    // Clear and add genre chips
    const genresContainer = $('#heroGenres');
    genresContainer.innerHTML = '';
    genreList.forEach(genre => {
      const chip = document.createElement('span');
      chip.className = 'hero-genre-chip';
      chip.textContent = genre;
      genresContainer.appendChild(chip);
    });

   const playBtn = $('#heroPlayBtn');
   playBtn.disabled = false;
   const infoBtn = $('#heroInfoBtn');
   infoBtn.disabled = false;

   playBtn.onclick = () => openDetail({ subjectId: sid, detailPath: dp, title, cover: subject.cover?.url || subject.image?.url || '', subjectType: subject.subjectType, releaseDate: subject.releaseDate, imdbRatingValue: subject.imdbRatingValue, genre: subject.genre });
   infoBtn.onclick = () => openDetail({ subjectId: sid, detailPath: dp, title, cover: subject.cover?.url || subject.image?.url || '', subjectType: subject.subjectType, releaseDate: subject.releaseDate, imdbRatingValue: subject.imdbRatingValue, genre: subject.genre });

   // ── backdrop image ── Use item.image.url for hero banner
   const cover = subject.cover?.url || (typeof subject.cover === 'string' ? subject.cover : '') || subject.image?.url || (typeof subject.image === 'string' ? subject.image : '');
   if (!cover) return;

   const img = document.createElement('img');
   img.alt = title;
   img.decoding = 'async';
   img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;transform:scale(1.05);transition:transform 0.3s ease;z-index:0';
   img.onload = () => { 
     // Add slight zoom effect on load
     setTimeout(() => {
       img.style.transform = 'scale(1.05)';
     }, 100);
   };
   img.onerror = () => {
     // If image fails, keep dark background
     console.warn('Failed to load hero image:', cover);
   };
   img.src = imgUrl(cover);
   $('#heroBanner').prepend(img);
}

/* ════ 7. NAVIGATION ════ */
let _currentSection = 'home';
function showSection(id) {
  _currentSection = id;
  $$('.page-section').forEach(s => s.classList.remove('active'));
  const el = $(`#section-${id}`);
  if (el) el.classList.add('active');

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
   const seeAll = e.target.closest('.see-all');
   if (seeAll) {
     const carouselId = seeAll.dataset.carousel;
     const track = $(`#${carouselId}`);
     if (track) {
       track.scrollIntoView({ behavior: 'smooth', block: 'center' });
       track.style.outline = '2px solid var(--accent)';
       setTimeout(() => track.style.outline = '', 1500);
     }
   }
 });

$('#searchInput')?.addEventListener('keydown', e => {
  if (e.key === 'Enter') doSearch(e.target.value.trim());
});

$('#searchSubmitBtn')?.addEventListener('click', () => {
  doSearch($('#searchInput')?.value.trim());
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

function makeCard(subject, opts = {}) {
  const sid    = subject.subjectId || subject.id || '';
  const dp     = subject.detailPath || '';
  const title  = subject.title || 'Untitled';
  // Helper to extract URL string from cover/image data
  const getImageUrl = (data) => {
    if (typeof data === 'string') return data;
    if (data && typeof data === 'object') return data.url || '';
    return '';
  };
  const coverUrl = getImageUrl(subject.cover) || getImageUrl(subject.image);
  const rawUrl = coverUrl;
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

  const cardImg  = card.querySelector('img');
  if (cardImg) {
    cardImg.addEventListener('error', () => {
      cardImg.style.opacity = '.15';
    });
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
   subjects.forEach(s => {
     // Ensure proper structure for makeCard - handle both cover and image.url
     const getCoverUrl = (item) => {
       if (typeof item === 'string') return item;
       if (item?.url) return item.url;
       return '';
     };
     const mapped = {
       ...s,
       cover: s.cover?.url ? s.cover : (s.image?.url ? s.image : s.cover || s.image)
     };
     if (s?.subjectId || s?.id) inner.appendChild(makeCard(mapped));
   });
   const track = inner.closest('.carousel-track');
   if (track) initCarousel(track.id);
 }

/* ════ 11. HOME — DYNAMIC API-DRIVEN ════ */
const ICONS = {
  BANNER: '🎬', SUBJECTS_MOVIE: '🔥', FILTER: '🔍', APPOINTMENT_LIST: '📅',
  SPORT_LIVE: '⚽', CUSTOM: '⭐', SERIES: '📺', MOVIE: '🎥', HOT: '🔥',
  TRENDING: '📈', ACTION: '💥', COMEDY: '😂', HORROR: '👻', DRAMA: '🎭',
  ROMANCE: '❤️', THRILLER: '🔪', DOCUMENTARY: '🎬', ANIMATION: '✨', FANTASY: '🧙'
};

function getIcon(type, label = '') {
  return ICONS[type] || ICONS[label.toUpperCase()] || '🎬';
}

function initCarouselSlots(operatingList) {
   const home = $('#section-home');
   if (!home || !operatingList) return;

   const existingCarousels = $$('.carousel-section');
   existingCarousels.forEach(el => el.remove());

   const fragment = document.createDocumentFragment();

   operatingList.forEach((section, idx) => {
     if (section.type === 'BANNER') return; // Hero handled separately

     const label = section.title || section.type;
     const innerId = `inner-${idx}`;
     const trackId = `carousel-${idx}`;

     const secEl = document.createElement('section');
     secEl.className = 'carousel-section';
     secEl.setAttribute('aria-label', label);
     secEl.innerHTML = `
       <div class="section-head">
         <h2 class="section-title"><span class="cat-icon" aria-hidden="true">${getIcon(section.type, label)}</span>${esc(label)}</h2>
         <button class="see-all" data-carousel="${trackId}">See all →</button>
       </div>
       <div class="carousel-track" id="${trackId}">
         <div class="carousel-inner" id="${innerId}"></div>
       </div>`;
     
     // Fill the carousel with content based on section type
     let contents = [];
     if (section.type === 'FILTER') {
       // FILTER section stores data in filters array
       contents = section.filters || [];
     } else {
       // Most other sections store data in subjects array
       contents = section.subjects || [];
     }
     fillCarousel(innerId, contents);
     
     fragment.appendChild(secEl);
   });

   const heroBanner = $('#heroBanner')?.closest('.carousel-section') || $('#section-home')?.firstElementChild;
   if (heroBanner) heroBanner.after(fragment);
   else $('#section-home')?.appendChild(fragment);
 }

async function initHome() {
   const homeRes = await api.homepage();
   const operatingList = homeRes?.data?.operatingList || [];

   // Process each section - handle banner for hero, collect popular series
   let popularSeries = [];
   operatingList.forEach((section, idx) => {
     if (section.type === 'BANNER') {
       // Handle hero banner from BANNER section
       const bannerItems = section.banner?.items || [];
       if (bannerItems.length) {
         // Use the first banner item for hero (could be enhanced to rotate through multiple)
         const bannerItem = bannerItems[0];
         // Construct subject object from banner item's subject field
         const subject = bannerItem.subject || {
           subjectId: bannerItem.subjectId || bannerItem.id,
           title: bannerItem.title,
           subjectType: bannerItem.subjectType,
           imdbRatingValue: bannerItem.imdbRatingValue,
           releaseDate: bannerItem.releaseDate,
           genre: bannerItem.genre,
           cover: bannerItem.cover || bannerItem.image,
           detailPath: bannerItem.detailPath
         };
         setHero(subject);
         
         // Also collect all banner items for potential rotation
         popularSeries = bannerItems.map(item => ({
           subjectId: item.subjectId || item.id,
           title: item.title,
           subjectType: item.subjectType,
           imdbRatingValue: item.imdbRatingValue,
           releaseDate: item.releaseDate,
           genre: item.genre,
           cover: item.cover || item.image,
           detailPath: item.detailPath
         }));
       }
       return;
     }

     // Collect popular series for hero rotation
     if (section.title?.toLowerCase().includes('series') || section.title?.toLowerCase().includes('popular')) {
       popularSeries = [...(section.subjects || [])];
     }
   });

   // Render carousels dynamically (excluding BANNER sections)
   initCarouselSlots(operatingList);

// Start hero rotator with popular series
    if (popularSeries.length > 0) {
      startHeroRotator(popularSeries.map(s => ({
        subjectId: s.subjectId || s.id,
        title: s.title,
        subjectType: s.subjectType,
        imdbRatingValue: s.imdbRatingValue,
        releaseDate: s.releaseDate,
        genre: s.genre || '',
        cover: s.cover || s.image,
        detailPath: s.detailPath || ''
      })));
     }
  }
}



/* ════ 12. DETAIL MODAL ════ */
let _sid = '', _dp = '', _type = 1, _cover = '';
let _modalIsFS = false;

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
    const bg = imgUrl(sub.stills?.url || sub.cover?.url || _cover || '', 1080);
    const pst = imgUrl(sub.cover?.url || _cover || '', 420);
    const mbg = $('#modalBackdropImg');
    const mpst = $('#modalPosterImg');
    if (mbg) { mbg.src = bg; mbg.alt = sub.title || title || ''; }
    if (mpst) { mpst.src = pst; mpst.alt = sub.title || title || ''; }

    // Render screenshots if available
    renderScreenshots(d?.data?.stills || sub.stillsList || []);

    // Play button
    const pBtn = $('#detailPlayBtn');
    pBtn && (pBtn.onclick = async () => { await playMedia(subjectId, detailPath, _type === 2); });

    // Action buttons: Watch Now and Watchlist
    const watchNowBtn = $('#detailPlayBtn2');
    watchNowBtn && (watchNowBtn.onclick = async () => { await playMedia(_sid, _dp, _type === 2); });

    const wlBtn = $('#detailWLBtn');
    const inWL = db.getWL().includes(_sid);
    if (wlBtn) {
      wlBtn.innerHTML = inWL ? `
        <svg viewBox="0 0 20 20" fill="currentColor"><path d="M17 2H3a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4"/></svg> In Watchlist` : `
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M17 2H3a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4"/></svg> Watchlist`;
      wlBtn.classList.toggle('in-wl', inWL);
      wlBtn.onclick = () => {
        const now = db.toggleWL(_sid);
        wlBtn.innerHTML = now ? `
          <svg viewBox="0 0 20 20" fill="currentColor"><path d="M17 2H3a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4"/></svg> In Watchlist` : `
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M17 2H3a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4"/></svg> Watchlist`;
        wlBtn.classList.toggle('in-wl', now);
      };
    }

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
        if (target === 'cast') {
          renderCast(detailRes.status === 'fulfilled' && detailRes.value ? detailRes.value?.data?.stars : []);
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

     // Render cast initially
    renderCast(detailRes.status === 'fulfilled' && detailRes.value ? detailRes.value?.data?.stars : []);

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

function renderScreenshots(stills) {
  const stillsWrap = $('#modalStills');
  const stillsContainer = $('#modalStillsWrap');
  if (!stillsWrap) return;
  stillsWrap.innerHTML = '';
  if (!stills || !stills.length) {
    stillsContainer?.classList.add('hidden');
    return;
  }
  stillsContainer?.classList.remove('hidden');
  stills.slice(0, 6).forEach(s => {
    const img = document.createElement('img');
    img.src = imgUrl(s.url || s.image || '', 300);
    img.alt = 'Screenshot';
    img.loading = 'lazy';
    stillsWrap.appendChild(img);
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

/* ════ 7. NAVIGATION ════ */

/* ════ 12. MEDIA TABS ════ */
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

  const dlData = data?.downloads?.data   || {};
  const downloads = dlData.downloads  || [];
  const captions  = dlData.captions   || [];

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
      if (url) openPlayerRaw(proxyUrl(url));
    });
  });
}

function renderDownloadItems(container, sid, path, downloads, captions) {
  if (!container || !downloads.length) return;
  container.innerHTML = '<div class="media-list"></div>';
  const list = container.querySelector('.media-list');

  downloads.forEach(d => {
    const qty = d.resolution ? `${d.resolution}p` : (d.title || 'Download');
    const size = d.size ? fmtSize(+d.size) : '';
    const dlUrl = d.downloadUrl ? proxyDownload(d.downloadUrl, d.resolution || 'Movie') : proxyUrl(d.url);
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

function renderCaptionsSection(captions) {
  if (!captions?.length) return '';
  return `<h3 class="modal-section-title">${esc(`Subtitles (${captions.length} languages)`)}</h3>
    <div class="media-tabs">
      ${captions.map(c => {
        const dlUrl = proxyUrl(c.url || c.downloadUrl || '');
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
   $('#playerOverlay')?.classList.remove('hidden');
   loadPlayer(url);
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
      loadPlayer(proxyUrl(best.streamUrl || best.url || ''));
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
        <button class="btn-dl" onclick="window.open('${esc(proxyUrl(item.url))}','_blank','noopener')">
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

/* ════ 6a. HERO ROTATOR — fade-switch every 5 s ═══════════════════════════════════ */
let _heroQueue = [];
let _heroIdx = 0;
let _heroTimer = null;

function updateHeroIndicators() {
  const indicatorsContainer = $('#heroIndicators');
  if (!indicatorsContainer || !_heroQueue.length) return;
  
  indicatorsContainer.innerHTML = '';
  _heroQueue.forEach((item, index) => {
    const indicator = document.createElement('button');
    indicator.className = `hero-indicator${index === _heroIdx ? ' active' : ''}`;
    indicator.dataset.index = index;
    indicator.setAttribute('aria-label', `Go to slide ${index + 1}`);
    indicator.onclick = () => {
      _heroIdx = index;
      doHeroFade(_heroQueue[_heroIdx]);
      updateHeroIndicators();
    };
    indicatorsContainer.appendChild(indicator);
  });
}

function startHeroRotator(seriesList) {
   const list = seriesList.filter(s => s?.title && (s.cover?.url || s.image?.url));
   if (!list.length || list.length === 1) {
     // Show single indicator for static hero
     if (list.length === 1) {
       const indicatorsContainer = $('#heroIndicators');
       if (indicatorsContainer) {
         indicatorsContainer.innerHTML = '<button class="hero-indicator active" aria-label="Current slide"></button>';
       }
     }
     return;
   }
   _heroQueue = list;
   _heroIdx = 0;
   updateHeroIndicators();
   clearInterval(_heroTimer);
   _heroTimer = setInterval(() => {
     _heroIdx = (_heroIdx + 1) % _heroQueue.length;
     const next = _heroQueue[_heroIdx];
     if (next) doHeroFade(next);
     updateHeroIndicators();
   }, 5000);
 }

function doHeroFade(subject) {
   const banner = $('#heroBanner');
   if (!banner || !subject) return;

   const cover = subject.cover?.url || subject.image?.url || '';
   if (!cover) {
     setHeroTextOnly(subject);
     return;
   }

   const content = $('#heroContent');
   const allImgs = banner?.querySelectorAll('img');

   if (content) {
     content.style.transition = 'opacity .4s ease';
     content.style.opacity = '0';
   }
   allImgs?.forEach(img => {
     img.style.transition = 'opacity .4s ease';
     img.style.opacity = '0';
   });

   const img = document.createElement('img');
   img.crossOrigin = 'anonymous';
   img.src = imgUrl(cover);
   img.alt = subject.title;
   img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;transform:scale(1.05);opacity:0;transition:opacity .4s ease;';
   img.onload = () => {
     // Remove any existing images
     const existingImgs = banner.querySelectorAll('img');
     existingImgs.forEach(existingImg => {
       if (existingImg !== img) {
         existingImg.remove();
       }
     });
     
     setTimeout(() => {
       img.style.opacity = '1';
       if (content) content.style.opacity = '1';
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
  const sid = subject.subjectId;
  const dp = subject.detailPath || '';
  const title = subject.title || '';
  const genreList = (subject.genre || '').split(',').map(g => g.trim()).filter(g => g);
  const rating = subject.imdbRatingValue || '--';

  $('#heroTitle').textContent = title;
  $('#heroRating .rating-value').textContent = rating;
  
    // Clear and add genre chips
    const genresContainer = $('#heroGenres');
    genresContainer.innerHTML = '';
    genreList.forEach(genre => {
      const chip = document.createElement('span');
      chip.className = 'hero-genre-chip';
      chip.textContent = genre;
      genresContainer.appendChild(chip);
    });

  const playBtn = $('#heroPlayBtn');
  playBtn.disabled = false;
  const infoBtn = $('#heroInfoBtn');
  infoBtn.disabled = false;

  playBtn.onclick = () => openDetail({ subjectId: sid, detailPath: dp, title, cover: subject.cover?.url || subject.image?.url || '', subjectType: subject.subjectType, releaseDate: subject.releaseDate, imdbRatingValue: subject.imdbRatingValue, genre: subject.genre });
  infoBtn.onclick = () => openDetail({ subjectId: sid, detailPath: dp, title, cover: subject.cover?.url || subject.image?.url || '', subjectType: subject.subjectType, releaseDate: subject.releaseDate, imdbRatingValue: subject.imdbRatingValue, genre: subject.genre });
}

/* ═══════════════════════════════════════════════════════
   INIT — wire everything up and load home page
 ═══════════════════════════════════════════════════════ */
function boot() {
   initNoise();
   // initHeroCanvas(); // Removed - using image backgrounds instead
   showSection('home');
   initHome();
}

if (document.readyState === 'loading') {
   document.addEventListener('DOMContentLoaded', boot);
} else {
   boot();
}
