/* ═══════════════════════════════════════════════════════
   Z Y N E M A  —  Professional Streaming Platform
   Custom Video Player + Hero Carousel + Complete API Integration
   ═══════════════════════════════════════════════════════ */

'use strict';

/* ════ 1. CONFIG ════ */
const API_BASE = 'https://gzmovieboxapi.septorch.tech';
const API_KEY  = 'Godszeal';
const HERO_ROTATION_INTERVAL = 8000;

/* ════ 2. API LAYER ════ */
const api = {
  async get(path, params = {}) {
    try {
      const url = new URL(API_BASE + path);
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
      });
      if (!path.includes('apikey')) url.searchParams.set('apikey', API_KEY);
      const res = await fetch(url.toString(), { headers: { Accept: 'application/json' } });
      if (!res.ok) {
        console.warn(`API Error: HTTP ${res.status} on ${path}`);
        return null;
      }
      return res.json();
    } catch(e) {
      console.error(`api.get(${path}) error:`, e);
      return null;
    }
  },
  homepage()        { return this.get('/api/homepage'); },
  search(q, type)   { return this.get(`/api/search?query=${encodeURIComponent(q)}&subjectType=${(type || 'ALL').toUpperCase()}&page=1&perPage=24`); },
  itemDetails(id)   { return this.get(`/api/item-details?subjectId=${id}`); },
  media(sid, path, s, e) { return this.get(`/api/media?subjectId=${sid}&detailPath=${path}&season=${s || 0}&episode=${e || 0}`); },
  recs(id)          { return this.get(`/api/recommendations?subjectId=${id}`); },
};

/* ════ 3. HELPERS ════ */
const $ = s => {
  if (!s) return null;
  const result = document.querySelector(s);
  if (result) return result;
  // Only try with # prefix if s doesn't already start with # or another selector
  if (!s.startsWith('#') && !s.startsWith('.') && !s.startsWith('[')) {
    return document.querySelector(`#${s}`);
  }
  return null;
};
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

const fmtSize = (bytes) => {
  if (!bytes || isNaN(+bytes)) return '';
  const b = +bytes;
  if (b >= 1073741824) return (b / 1073741824).toFixed(1) + ' GB';
  return (b / 1048576).toFixed(0) + ' MB';
};

/* ════ 4. STORAGE ════ */
const db = {
  getWL()   { return JSON.parse(localStorage.getItem('zynema_wl')   || '[]'); },
  setWL(v)  { localStorage.setItem('zynema_wl',   JSON.stringify(v)); },
  getDL()   { return JSON.parse(localStorage.getItem('zynema_dl')   || '[]'); },
  setDL(v)  { localStorage.setItem('zynema_dl',   JSON.stringify(v)); },
  addDL(item){ const c = this.getDL(); c.unshift(item); this.setDL(c.slice(0, 300)); },
  toggleWL(id) {
    const c = this.getWL();
    const i = c.indexOf(id);
    return i > -1 ? (c.splice(i, 1), this.setWL(c), false) : (c.push(id), this.setWL(c), true);
  },
};

/* ════ 5. NOISE CANVAS ════ */
function initNoise() {
  const c = $('#noiseCanvas');
  if (!c) return;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  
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

/* ════ 6. HERO SECTION WITH CAROUSEL ROTATION ════ */
let heroRotatorTimer = null;
let currentHeroIndex = 0;
let heroItems = [];

function setHero(subject) {
  if (!subject) return;
  const sid = subject.subjectId;
  const dp = subject.detailPath || '';
  const title = subject.title || 'Zynema';
  const genreList = (subject.genre || '').split(',').map(g => g.trim()).filter(g => g);
  const rating = subject.imdbRatingValue || '--';

  $('#heroTitle').textContent = title;
  $('#heroRating .rating-value').textContent = rating;
  
  const genresContainer = $('#heroGenres');
  if (genresContainer) {
    genresContainer.innerHTML = '';
    genreList.forEach(genre => {
      const chip = document.createElement('span');
      chip.className = 'hero-genre-chip';
      chip.textContent = genre;
      genresContainer.appendChild(chip);
    });
  }

  const playBtn = $('#heroPlayBtn');
  const infoBtn = $('#heroInfoBtn');
  if (playBtn) playBtn.disabled = false;
  if (infoBtn) infoBtn.disabled = false;

  if (playBtn) playBtn.onclick = () => openDetail({ subjectId: sid, detailPath: dp, title, cover: subject.cover?.url || subject.image?.url || '', subjectType: subject.subjectType, releaseDate: subject.releaseDate, imdbRatingValue: subject.imdbRatingValue, genre: subject.genre });
  if (infoBtn) infoBtn.onclick = () => openDetail({ subjectId: sid, detailPath: dp, title, cover: subject.cover?.url || subject.image?.url || '', subjectType: subject.subjectType, releaseDate: subject.releaseDate, imdbRatingValue: subject.imdbRatingValue, genre: subject.genre });

  const cover = subject.cover?.url || (typeof subject.cover === 'string' ? subject.cover : '') || subject.image?.url || (typeof subject.image === 'string' ? subject.image : '');
  if (cover) {
    const oldImg = $('#heroBanner')?.querySelector('img[data-hero-bg]');
    if (oldImg) oldImg.remove();

    const img = document.createElement('img');
    img.alt = title;
    img.dataset.heroBg = 'true';
    img.decoding = 'async';
    img.loading = 'lazy';
    img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;z-index:0;opacity:0;transition:opacity 0.6s ease;';
    img.onload = () => {
      setTimeout(() => img.style.opacity = '1', 50);
    };
    img.onerror = () => {
      console.warn('Hero image failed:', cover);
    };
    img.src = imgUrl(cover);
    const heroBanner = $('#heroBanner');
    if (heroBanner) {
      heroBanner.prepend(img);
    }
  }

  updateHeroIndicators();
}

function startHeroRotator(subjects) {
  if (!subjects || subjects.length === 0) return;
  heroItems = subjects;
  currentHeroIndex = 0;
  setHero(heroItems[0]);

  if (heroRotatorTimer) clearInterval(heroRotatorTimer);

  if (heroItems.length > 1) {
    heroRotatorTimer = setInterval(() => {
      currentHeroIndex = (currentHeroIndex + 1) % heroItems.length;
      setHero(heroItems[currentHeroIndex]);
    }, HERO_ROTATION_INTERVAL);
  }
}

function updateHeroIndicators() {
  const indicatorsContainer = $('#heroIndicators');
  if (!indicatorsContainer || heroItems.length <= 1) return;

  indicatorsContainer.innerHTML = '';
  heroItems.forEach((_, idx) => {
    const btn = document.createElement('button');
    btn.className = `hero-indicator ${idx === currentHeroIndex ? 'active' : ''}`;
    btn.onclick = () => {
      currentHeroIndex = idx;
      if (heroRotatorTimer) clearInterval(heroRotatorTimer);
      setHero(heroItems[currentHeroIndex]);
      if (heroItems.length > 1) {
        heroRotatorTimer = setInterval(() => {
          currentHeroIndex = (currentHeroIndex + 1) % heroItems.length;
          setHero(heroItems[currentHeroIndex]);
        }, HERO_ROTATION_INTERVAL);
      }
    };
    indicatorsContainer.appendChild(btn);
  });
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
  if (btn) {
    e.preventDefault();
    showSection(btn.dataset.section);
  }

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
  if (e.key === 'Escape') {
    closeModal();
    closePlayer();
  }
});

/* ════ 8. SEARCH ════ */
async function doSearch(q) {
  if (!q?.trim()) return;
  const grid   = $('#searchResultsGrid');
  const empty  = $('#searchEmpty');
  const loader = $('#searchLoading');

  grid.innerHTML = '';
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
  } catch(e) {
    console.error('Search error:', e);
    loader?.classList.add('hidden');
    empty.innerHTML = '<div class="empty-state"><p>Search failed. Please try again.</p></div>';
    empty.classList.remove('hidden');
  }
}

function makeCard(subject, opts = {}) {
  const sid    = subject.subjectId || subject.id || '';
  const dp     = subject.detailPath || '';
  const title  = subject.title || 'Untitled';
  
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

  const cardImg = card.querySelector('img');
  if (cardImg) {
    cardImg.addEventListener('error', () => {
      cardImg.style.opacity = '.15';
    });
  }

  card.addEventListener('click', e => {
    if (e.target.closest('.card-wl-btn')) {
      e.stopPropagation();
      const btnEl = card.querySelector('.card-wl-btn');
      const nowInWL = db.toggleWL(sid);
      btnEl.classList.toggle('in-wl', nowInWL);
      btnEl.querySelector('svg').setAttribute('fill', nowInWL ? 'currentColor' : 'none');
      if (_currentSection === 'watchlist') renderWatchlistPage();
      return;
    }
    openDetail({ subjectId: sid, detailPath: dp, title, cover: coverUrl, subjectType: subject.subjectType, releaseDate: subject.releaseDate, imdbRatingValue: rating, genre: subject.genre });
  });

  card.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      openDetail({ subjectId: sid, detailPath: dp, title, cover: coverUrl, subjectType: subject.subjectType, releaseDate: subject.releaseDate, imdbRatingValue: rating, genre: subject.genre });
    }
  });

  return card;
}

/* ════ 9. CAROUSEL ENGINE ════ */
function initCarousel(trackId) {
  const track = $(`#${trackId}`);
  if (!track) return;
  
  let down = false, startX, startScroll;
  const onDown = x => { down = true; startX = x - track.offsetLeft; startScroll = track.scrollLeft; };
  const onMove = x => { if (!down) return; track.scrollLeft = startScroll - (x - track.offsetLeft) * 1.5; };

  track.addEventListener('mousedown', e => onDown(e.pageX));
  track.addEventListener('mouseleave', () => { down = false; });
  track.addEventListener('mouseup', () => { down = false; });
  track.addEventListener('mousemove', e => onMove(e.pageX));

  let touchX = 0;
  track.addEventListener('touchstart', e => { touchX = e.touches[0].clientX; }, { passive: true });
  track.addEventListener('touchmove', e => {
    const dx = touchX - e.touches[0].clientX;
    track.scrollLeft += dx;
    touchX = e.touches[0].clientX;
  }, { passive: true });

  track.addEventListener('wheel', e => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      track.scrollLeft += e.deltaY;
    }
  }, { passive: false });
}

function fillCarousel(innerId, subjects) {
  const inner = $(`#${innerId}`);
  if (!inner) return;
  inner.innerHTML = '';
  
  subjects.forEach(s => {
    const getCoverUrl = (item) => {
      if (typeof item === 'string') return item;
      if (item?.url) return item.url;
      return '';
    };
    
    const mapped = {
      ...s,
      cover: s.cover?.url ? s.cover : (s.image?.url ? s.image : s.cover || s.image)
    };
    
    if (s?.subjectId || s?.id) {
      inner.appendChild(makeCard(mapped));
    }
  });
  
  const track = inner.closest('.carousel-track');
  if (track) initCarousel(track.id);
}

/* ════ 10. HOME — DYNAMIC API-DRIVEN ════ */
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
    if (section.type === 'BANNER') return;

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
    
    let contents = [];
    if (section.type === 'FILTER') {
      contents = section.filters || [];
    } else {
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

  let popularSeries = [];
  operatingList.forEach((section, idx) => {
    if (section.type === 'BANNER') {
      const bannerItems = section.banner?.items || [];
      if (bannerItems.length) {
        const bannerItem = bannerItems[0];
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

    if (section.title?.toLowerCase().includes('series') || section.title?.toLowerCase().includes('popular')) {
      popularSeries = [...(section.subjects || [])];
    }
  });

  initCarouselSlots(operatingList);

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

/* ════ 11. DETAIL MODAL ════ */
let _sid = '', _dp = '', _type = 1, _cover = '';
let _modalIsFS = false;
let _player = null;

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
  
  _sid = subjectId;
  _dp = detailPath;
  _type = subjectType || 1;
  _cover = cover || '';

  const modal = $('#detailModal');
  document.body.style.overflow = 'hidden';
  modal.classList.remove('hidden');
  openModalFullscreen();

  if ($('#mediaContent')) $('#mediaContent').innerHTML = '<div class="loading-ring-wrap"><div class="ring"></div></div>';

  try {
    const [detailRes, recsRes, mediaRes] = await Promise.allSettled([
      api.itemDetails(subjectId),
      api.recs(subjectId),
      api.media(subjectId, detailPath),
    ]);

    const d = detailRes.status === 'fulfilled' && detailRes.value ? detailRes.value : {};
    const sub = d?.data?.subject || {};

    $('#modalTitle').textContent = sub.title || title || '';
    const desc = sub.description || sub.excerpt || d?.data?.introduction || 'No description available.';
    $('#modalDescription').textContent = desc;

    const yr = sub.releaseDate?.slice(0, 4) || releaseDate?.slice(0, 4) || '';
    const dur = _type === 2 ? '' : (sub.duration ? `${Math.round(+sub.duration / 60)} min` : '');
    const typeLabel = _type === 2 ? 'TV Series' : 'Movie';
    $('#modalMeta').textContent = [yr, dur, typeLabel, sub.countryName].filter(Boolean).join('  ·  ');

    const ir = sub.imdbRatingValue || imdbRatingValue;
    const imdbBadge = qs('#modalImdbBadge');
    if (imdbBadge) {
      const span = imdbBadge.querySelector('span');
      if (span) span.textContent = ir ? `IMDb ${esc(ir)}` : '';
      imdbBadge.classList.toggle('hidden', !ir);
    }

    const gEl = $('#modalGenres');
    if (gEl) {
      gEl.innerHTML = '';
      (sub.genre || genre || '').split(',').map(g => g.trim()).filter(Boolean).forEach(gName => {
        const chip = document.createElement('span');
        chip.className = 'genre-chip';
        chip.textContent = gName;
        gEl.appendChild(chip);
      });
    }

    const subVal = sub.subtitles?.toString() || '';
    const stEl = $('#modalSubtitles');
    if (stEl) {
      stEl.textContent = subVal ? `Subtitles: ${subVal}` : '';
      stEl.classList.toggle('hidden', !subVal);
    }

    const bg = imgUrl(sub.stills?.url || sub.cover?.url || _cover || '', 1080);
    const pst = imgUrl(sub.cover?.url || _cover || '', 420);
    const mbg = $('#modalBackdropImg');
    const mpst = $('#modalPosterImg');
    if (mbg) { mbg.src = bg; mbg.alt = sub.title || title || ''; }
    if (mpst) { mpst.src = pst; mpst.alt = sub.title || title || ''; }

    renderScreenshots(d?.data?.stills || sub.stillsList || []);

    const pBtn = $('#detailPlayBtn');
    const pBtn2 = $('#detailPlayBtn2');
    if (pBtn) pBtn.onclick = async () => { await playMedia(subjectId, detailPath, _type === 2); };
    if (pBtn2) pBtn2.onclick = async () => { await playMedia(_sid, _dp, _type === 2); };

    const wlBtn = $('#detailWLBtn');
    const inWL = db.getWL().includes(_sid);
    if (wlBtn) {
      wlBtn.innerHTML = inWL ? `<svg viewBox="0 0 20 20" fill="currentColor"><path d="M17 2H3a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4"/></svg> In Watchlist` : `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M17 2H3a2 2 0 0 0 0 4v14a2 2 0 0 0 2-2h14a2 2 0 0 0 0-2V4a2 2 0 0 0-2-2z"/></svg> Watchlist`;
      wlBtn.classList.toggle('in-wl', inWL);
      wlBtn.onclick = () => {
        const now = db.toggleWL(_sid);
        wlBtn.innerHTML = now ? `<svg viewBox="0 0 20 20" fill="currentColor"><path d="M17 2H3a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4"/></svg> In Watchlist` : `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M17 2H3a2 2 0 0 0 0 4v14a2 2 0 0 0 2-2h14a2 2 0 0 0 0-2V4a2 2 0 0 0-2-2z"/></svg> Watchlist`;
        wlBtn.classList.toggle('in-wl', now);
      };
    }

    await loadMediaTabs(subjectId, detailPath, mediaRes);

    const seriesSelector = $('#seriesSelector');
    if (seriesSelector) {
      seriesSelector.style.display = (_type === 2) ? 'block' : 'none';
      if (_type === 2) populateSeasons(subjectId, detailPath);
    }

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

    renderCast(detailRes.status === 'fulfilled' && detailRes.value ? detailRes.value?.data?.stars : []);

  } catch(e) {
    console.error('openDetail error:', e);
    if ($('#modalDescription')) $('#modalDescription').textContent = 'Error loading details. Please try again.';
  }
}

async function populateSeasons(sid, dp) {
  const seasonSelect = $('#seasonSelect');
  const episodeSelect = $('#episodeSelect');
  if (!seasonSelect || !episodeSelect) return;

  seasonSelect.innerHTML = '';
  for (let i = 1; i <= 5; i++) {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = `Season ${i}`;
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
      <p class="cast-char">${member.character || ''}</p>`;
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

/* ════ 12. MEDIA TABS ════ */
async function loadMediaTabs(sid, path, mediaRes) {
  const tabs = $('#mediaTabs');
  const body = $('#mediaContent');
  if (tabs) tabs.innerHTML = '';
  if (body) body.innerHTML = '<div class="empty-state" style="padding:32px"><div class="loading-ring-wrap"><div class="ring"></div></div></div>';

  let data = {};
  if (mediaRes?.status === 'fulfilled' && mediaRes.value) {
    data = mediaRes.value?.data || {};
  } else {
    const fresh = await api.media(sid, path);
    data = fresh?.data || {};
  }

  const dlData = data?.downloads?.data || {};
  const downloads = dlData.downloads || [];
  const captions = dlData.captions || [];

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

/* ════ 13. PLAYER ════ */
function closePlayer() {
  if (_player) {
    _player.destroy();
    _player = null;
  }
  $('#playerOverlay')?.classList.add('hidden');
}

function openPlayerRaw(url) {
  if (!url) return;
  $('#playerOverlay')?.classList.remove('hidden');
  loadPlayer(url);
}

async function playMedia(sid, dp, isSeries, season = 1, episode = 1) {
  $('#playerOverlay')?.classList.remove('hidden');
  try {
    const res = await api.media(sid, dp, season, episode);
    const d = res?.data || {};
    const allItems = d.downloads?.data?.downloads || [];
    if (allItems.length) {
      const best = allItems.sort((a, b) => +(b.resolution||0) - +(a.resolution||0))[0];
      loadPlayer(proxyUrl(best.streamUrl || best.url || ''));
      return;
    }
    const modal = $('#playerOverlay');
    if (modal) {
      const wrapper = modal.querySelector('#playerWrap');
      if (wrapper) {
        wrapper.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:500px;color:#8891b8">No streams available for this title.<br>Try another movie or check back later.</div>';
      }
    }
  } catch(e) {
    console.error('playMedia:', e);
    const modal = $('#playerOverlay');
    if (modal) {
      const wrapper = modal.querySelector('#playerWrap');
      if (wrapper) {
        wrapper.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:500px;color:#8891b8">Stream unavailable. Please try another quality.</div>';
      }
    }
  }
}

function loadPlayer(src) {
  if (!src) return;
  const playerWrap = $('#playerWrap');
  if (!playerWrap) return;

  playerWrap.innerHTML = '<video id="videoPlayer" playsinline preload="metadata"></video>';
  const video = $('#videoPlayer');
  if (!video) return;

  _player = new ZynemaPlayer('videoPlayer', { autoplay: true });

  // Fetch as blob to handle CORS and proxy properly
  fetch(src, { mode: 'cors', credentials: 'omit' })
    .then(res => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.blob();
    })
    .then(blob => {
      const objectUrl = URL.createObjectURL(blob);
      _player.load(objectUrl);
      // Clean up object URL when video changes/unloads
      const cleanup = () => URL.revokeObjectURL(objectUrl);
      video.addEventListener('loadedmetadata', cleanup, { once: true });
    })
    .catch(e => {
      console.error('Player load error:', e);
      // Fallback: try direct load
      _player.load(src);
    });
}

/* ════ 14. DOWNLOADS PAGE ════ */
function renderDownloadsPage() {
  const list = $('#downloadsList');
  const clr = $('#clearDownloadsBtn');
  const empty = $('#dlEmptyState');
  const dl = db.getDL();

  clr?.classList.toggle('hidden', !dl.length);
  if (clr) clr.onclick = () => { db.setDL([]); renderDownloadsPage(); };

  if (!dl.length) {
    list.innerHTML = '';
    list.appendChild(empty);
    return;
  }

  list.innerHTML = '';
  dl.forEach((item, idx) => {
    const div = document.createElement('div');
    div.className = 'downloads-item';
    div.innerHTML = `
      <img class="dl-poster" src="${esc(imgUrl(item.cover || '', 100))}" alt="${esc(item.title)}" />
      <div class="dl-info">
        <p class="dl-title">${esc(item.title)}</p>
        <p class="dl-meta">${esc(item.quality)} · ${esc(item.size)}</p>
        <p class="dl-file">📄 ${esc(item.title)}.mp4</p>
      </div>
      <div class="dl-actions">
        <a class="btn-dl" href="${esc(item.url)}" target="_blank" download>
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M8 2v9m0 0-3-3m3 3 3-3"/><line x1="2" y1="14" x2="14" y2="14"/>
          </svg> Download
        </a>
        <button class="btn-remove" onclick="event.stopPropagation(); db.setDL(db.getDL().filter((_, i) => i !== ${idx})); renderDownloadsPage();" title="Remove">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
            <line x1="2" y1="8" x2="14" y2="8"/>
          </svg>
        </button>
      </div>`;
    list.appendChild(div);
  });
}

/* ════ 15. WATCHLIST PAGE ════ */
function renderWatchlistPage() {
  const grid = $('#watchlistGrid');
  const empty = $('#wlEmptyState');
  const wl = db.getWL();

  if (!grid) return;

  if (!wl.length) {
    grid.style.display = 'none';
    empty.style.display = 'flex';
    return;
  }

  grid.style.display = 'grid';
  empty.style.display = 'none';
}

/* ════ INIT ════ */
document.addEventListener('DOMContentLoaded', async () => {
  initNoise();
  initHome();
  renderDownloadsPage();
  renderWatchlistPage();
});

window.showSection = showSection;
window.openDetail = openDetail;
window.closeModal = closeModal;
window.closePlayer = closePlayer;
window.db = db;
window.renderDownloadsPage = renderDownloadsPage;
window.renderWatchlistPage = renderWatchlistPage;
