/* home-extras.js — lógica de los paneles Códigos (y base para Eventos).
   Se carga como módulo (cumple script-src 'self').
   Edita CODES para definir tus códigos válidos y su premio. */

const CODES = {
    HOYO2026: 'Capa exclusiva',
    BIENVENIDO: 'Kit inicial',
};

const STORAGE_KEY = 'redeemed-codes';

function getRedeemed() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
    catch { return []; }
}

function setMessage(el, text, type) {
    el.textContent = text;
    el.className = 'code-message ' + (type || '');
}

export function initHomeExtras(root = document) {
    initNav(root);
    initSearch(root);
    initNotice(root);

    const input = root.querySelector('.code-input');
    const button = root.querySelector('.code-redeem');
    const message = root.querySelector('.code-message');
    if (!input || !button || !message) return;

    const redeem = () => {
        const code = input.value.trim().toUpperCase();
        if (!code) return setMessage(message, 'Escribe un código.', 'err');
        if (!(code in CODES)) return setMessage(message, 'Código inválido.', 'err');
        const done = getRedeemed();
        if (done.includes(code)) return setMessage(message, 'Ya canjeaste este código.', 'err');
        done.push(code);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(done));
        input.value = '';
        setMessage(message, '¡Canjeado! Recibiste: ' + CODES[code], 'ok');
    };

    button.addEventListener('click', redeem);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') redeem(); });
}

/* ---------- Barra lateral, ventana de códigos, buscador y aviso ---------- */
function openCodes(open) {
    const modal = document.querySelector('.codes-modal');
    if (!modal) return;
    modal.classList.toggle('open', open);
    const input = modal.querySelector('.code-input');
    const message = modal.querySelector('.code-message');
    if (open) { if (message) setMessage(message, '', ''); if (input) setTimeout(() => input.focus(), 50); }
}

function setActiveNav(name) {
    document.querySelectorAll('.home-nav .nav-item').forEach((b) => b.classList.toggle('active', b.dataset.nav === name));
}

function initNav(root) {
    const scroller = root.querySelector('.new-tab.store');

    root.querySelectorAll('.home-nav .nav-item').forEach((btn) => {
        btn.addEventListener('click', () => {
            const target = btn.dataset.nav;
            if (target === 'codes') return openCodes(true);
            if (target === 'settings') {
                const s = root.querySelector('.settings-btn');
                if (s) s.click();
                return;
            }
            setActiveNav(target);
            if (!scroller) return;
            if (target === 'top') return scroller.scrollTo({ top: 0, behavior: 'smooth' });
            const sec = root.querySelector(target === 'instances' ? '#home-sec-instances' : '#home-sec-news');
            if (sec) scroller.scrollTo({ top: Math.max(0, sec.offsetTop - scroller.offsetTop - 6), behavior: 'smooth' });
        });
    });

    const modal = root.querySelector('.codes-modal');
    if (modal) {
        modal.addEventListener('click', (e) => { if (e.target === modal) openCodes(false); });
        const close = modal.querySelector('.codes-close');
        if (close) close.addEventListener('click', () => openCodes(false));
    }
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') openCodes(false); });
}

function initSearch(root) {
    const input = root.querySelector('.home-search-input');
    if (!input) return;
    input.addEventListener('input', applySearch);
}

function applySearch() {
    const input = document.querySelector('.home-search-input');
    const q = (input ? input.value : '').trim().toLowerCase();
    const grid = document.querySelector('.store-tiles:not(.recent-tiles)');
    if (!grid) return;
    let visible = 0;
    grid.querySelectorAll('.tile').forEach((t) => {
        const match = !q || (t.dataset.name || '').toLowerCase().includes(q);
        t.hidden = !match;
        if (match) visible++;
    });
    let none = grid.querySelector('.tile-empty.no-results');
    if (q && !visible) {
        if (!none) {
            none = document.createElement('div');
            none.className = 'tile-empty no-results';
            grid.append(none);
        }
        none.textContent = `No hay instancias que coincidan con "${input.value.trim()}".`;
    } else if (none) none.remove();
}

function initNotice(root) {
    const notice = root.querySelector('.home-notice');
    const close = root.querySelector('.notice-close');
    if (close && notice) close.addEventListener('click', () => { notice.hidden = true; notice.dataset.dismissed = '1'; });
}

/* ============================================================
   Instancias en el inicio (mosaicos + destacado)
   Uso desde home.js:
       import { initHomeExtras, renderInstances } from './home-extras.js';
       renderInstances(instancesList, { onSelect: (inst) => { ... } });
   `instancesList` puede ser la lista de tu launcher (array con .name)
   o el objeto del instances.json ({ "Nombre": {...} }).
   ============================================================ */

const FALLBACK_COLORS = ['#2e7d32', '#1565c0', '#c2410c', '#7b1fa2', '#00838f', '#b8860b'];

function normalize(list) {
    const arr = Array.isArray(list)
        ? list
        : Object.entries(list || {}).map(([name, data]) => ({ name, ...data }));
    return arr.map((i) => {
        const loader = i.loadder || i.loader || {};
        return {
            raw: i,
            name: String(i.name || ''),
            mc: loader.minecraft_version || i.version || '',
            loader: loader.loadder_type || loader.loader_type || 'none',
            ui: i.ui || {},
        };
    }).filter((i) => i.name);
}

function safeColor(c, i) {
    return /^#[0-9a-f]{6}$/i.test(c || '') ? c : FALLBACK_COLORS[i % FALLBACK_COLORS.length];
}

function safeUrl(u) {
    if (!u) return null;
    try {
        const url = new URL(u, document.baseURI);
        return ['http:', 'https:', 'file:'].includes(url.protocol) ? url.href.replace(/"/g, '%22') : null;
    } catch { return null; }
}

function paintArt(el, ui, index) {
    const color = safeColor(ui.color, index);
    const img = safeUrl(ui.image);
    el.style.backgroundImage = img
        ? `linear-gradient(to top, rgba(0,0,0,.35), rgba(0,0,0,0)), url("${img}")`
        : `linear-gradient(135deg, ${color}, #0b0b0f)`;
}

const loaderLabel = (l) => (l && l !== 'none' ? l.charAt(0).toUpperCase() + l.slice(1) : 'Vanilla');

const VIDEO_EXT = /\.(mp4|webm|ogv)(\?.*)?$/i;
const isMediaUrl = (u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim());

function setMedia(box, url) {
    const prev = box.querySelector('.instance-bg');
    if (prev && prev.dataset.src === (url || '')) return;
    const drop = (el) => { el.classList.remove('show'); setTimeout(() => el.remove(), 700); };
    if (!url) { if (prev) drop(prev); return; }

    const isVideo = VIDEO_EXT.test(url);
    const el = document.createElement(isVideo ? 'video' : 'img');
    el.className = 'instance-bg';
    el.dataset.src = url;
    if (isVideo) { el.muted = true; el.loop = true; el.autoplay = true; el.playsInline = true; }
    const ready = () => {
        requestAnimationFrame(() => el.classList.add('show'));
        if (prev) drop(prev);
    };
    el.addEventListener(isVideo ? 'loadeddata' : 'load', ready, { once: true });
    // Si no carga, se queda el fondo anterior/predeterminado
    el.addEventListener('error', () => el.remove(), { once: true });
    el.src = url;
    box.prepend(el);
    if (isVideo) { const r = el.play(); if (r && r.catch) r.catch(() => {}); }
}

/**
 * Muestra la cabeza del jugador. Las cuentas Microsoft ya traen la skin y launcher.js la pone sola;
 * las cuentas offline no la traen, así que se pide por nombre de usuario.
 */
export function showPlayerHead(auth) {
    const head = document.querySelector('.player-head');
    if (!head || !auth || !auth.name) return;
    if (auth?.profile?.skins?.[0]?.base64) return; // esa ruta la maneja utils.js
    const name = String(auth.name).replace(/[^A-Za-z0-9_]/g, '').slice(0, 16);
    if (!name) return;
    const url = `https://mc-heads.net/avatar/${name}/64`;
    const img = new Image();
    img.onload = () => { head.style.backgroundImage = `url(${url})`; };
    img.src = url; // si falla, se queda el recuadro vacío
}

/** Cambia el fondo según la instancia: ui.bgMedia (imagen/video) o ui.bg (color). Sin nada => predeterminado. */
export function applyInstanceBackground(inst) {
    const box = document.querySelector('.home-container');
    if (!box) return;
    const ui = (inst && inst.ui) || {};

    setMedia(box, isMediaUrl(ui.bgMedia) ? ui.bgMedia.trim() : '');

    const HEX = /^#[0-9a-f]{6}$/i;
    const g = ui.bgGradient;
    let tint = '';
    if (!isMediaUrl(ui.bgMedia)) {
        if (g && HEX.test(g.a) && HEX.test(g.b)) {
            const ang = Number.isFinite(Number(g.angle)) ? Number(g.angle) : 135;
            tint = `linear-gradient(${ang}deg, ${g.a}, ${g.b})`;
        } else if (typeof ui.bg === 'string' && HEX.test(ui.bg)) {
            tint = ui.bg;
        }
    }
    if (tint) {
        box.style.setProperty('--bg-tint', tint);
        box.classList.add('has-bg-tint');
    } else {
        box.classList.remove('has-bg-tint');
        box.style.removeProperty('--bg-tint');
    }
}

let lastRender = null;

function makeTile(item, index, selected, subText) {
    const tile = document.createElement('article');
    tile.className = 'tile';
    tile.dataset.name = item.name;
    if (selected) tile.classList.add('selected');

    const art = document.createElement('div');
    art.className = 'tile-art';
    paintArt(art, item.ui, index);

    const body = document.createElement('div');
    body.className = 'tile-body';
    const name = document.createElement('div');
    name.className = 'tile-name';
    name.textContent = item.name;
    const sub = document.createElement('div');
    sub.className = 'tile-sub';
    sub.textContent = subText || `${loaderLabel(item.loader)} · ${item.mc || '—'}`;
    const pill = document.createElement('span');
    pill.className = 'tile-pill' + (item.ui.badge ? ' new' : '');
    pill.textContent = item.ui.badge || (item.ui.tagline ? '' : 'Instancia');
    body.append(name, sub);
    if (pill.textContent) body.append(pill);

    tile.append(art, body);
    return tile;
}

export function renderInstances(list, { onSelect, onPlay, selectedName } = {}) {
    const tilesEl = document.querySelector('.store-tiles:not(.recent-tiles)');
    const items = normalize(list);
    if (!tilesEl) return;
    tilesEl.replaceChildren();

    if (!items.length) {
        const empty = document.createElement('div');
        empty.className = 'tile-empty';
        empty.textContent = 'Aún no hay instancias disponibles.';
        tilesEl.append(empty);
    }

    const select = async (item, tile) => {
        tilesEl.querySelectorAll('.tile.selected').forEach((t) => t.classList.remove('selected'));
        if (tile) tile.classList.add('selected');
        applyInstanceBackground(item.raw);
        document.dispatchEvent(new CustomEvent('instance-selected', { detail: item.raw }));
        if (typeof onSelect === 'function') await onSelect(item.raw);
    };

    applyInstanceBackground((items.find((x) => x.name === selectedName) || {}).raw);

    items.forEach((item, index) => {
        const tile = makeTile(item, index, item.name === selectedName);
        tile.addEventListener('click', () => select(item, tile));
        tilesEl.append(tile);
    });
    applySearch();

    // Los controles de "Continuar" y "Recientes" reutilizan la misma selección
    lastRender = { items, select, onPlay };

    // Destacado: la instancia con ui.featured, o la primera
    const hero = document.querySelector('.store-hero');
    if (hero && items.length) {
        const idx = Math.max(0, items.findIndex((i) => i.ui.featured));
        const f = items[idx];
        const set = (sel, text) => { const el = hero.querySelector(sel); if (el) el.textContent = text; };
        set('.hero-title', f.name);
        set('.hero-text', f.ui.tagline || `${loaderLabel(f.loader)} · Minecraft ${f.mc}`);
        const color = safeColor(f.ui.color, idx);
        const img = safeUrl(f.ui.image);
        hero.style.setProperty('--hero-img', img ? `url("${img}")` : 'none');
        hero.style.setProperty('--hero-color', color);
        const btn = hero.querySelector('.hero-btn.primary');
        if (btn) btn.onclick = async () => {
            await select(f, tilesEl.children[idx]);
            if (typeof onPlay === 'function') onPlay(f.raw);
        };
    }
}


/* ============================================================
   Eventos (se leen de events.json, lo genera el panel de admin)
   Formato: [{ name, date (ISO), duration_hours, description, badge }]
   Uso: renderEvents(listaDeEventos)   // null = error al cargar
   ============================================================ */
const MONTHS_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function eventState(ev, now = new Date()) {
    const start = new Date(ev.date);
    if (isNaN(start)) return null;
    const end = new Date(start.getTime() + (Number(ev.duration_hours) || 2) * 36e5);
    if (now >= end) return null;                      // ya terminó
    if (now >= start) return { start, live: true, text: 'En curso' };
    const time = start.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
    const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const days = Math.round((startDay - today) / 864e5);
    const text = days === 0 ? `Hoy · ${time}` : days === 1 ? `Mañana · ${time}` : `Faltan ${days} días`;
    return { start, live: false, text };
}

export function renderEvents(events) {
    const list = document.querySelector('.events-list');
    if (!list) return;
    list.replaceChildren();

    const message = (txt) => {
        const d = document.createElement('div');
        d.className = 'tile-empty';
        d.style.padding = '14px 4px';
        d.textContent = txt;
        list.append(d);
    };

    if (!Array.isArray(events)) { heroState.event = null; updateHeroSide(); return message('No se pudieron cargar los eventos.'); }

    const upcoming = events
        .map((ev) => ({ ev, st: eventState(ev) }))
        .filter((x) => x.st && x.ev.name)
        .sort((a, b) => a.st.start - b.st.start)
        .slice(0, 6);

    heroState.event = upcoming[0] || null;
    updateHeroSide();
    updateNotice(upcoming);

    if (!upcoming.length) return message('No hay eventos próximos.');

    upcoming.forEach(({ ev, st }) => {
        const item = document.createElement('div');
        item.className = 'event-item' + (st.live ? ' live' : '');
        if (ev.description) item.title = ev.description;

        const date = document.createElement('div');
        date.className = 'event-date';
        const day = document.createElement('b');
        day.textContent = st.start.getDate();
        date.append(day, document.createTextNode(MONTHS_ES[st.start.getMonth()]));

        const info = document.createElement('div');
        info.className = 'event-info';
        const name = document.createElement('div');
        name.className = 'event-name';
        name.textContent = ev.name;
        const meta = document.createElement('div');
        meta.className = 'event-meta';
        meta.textContent = st.text;
        info.append(name, meta);

        item.append(date, info);
        if (st.live || ev.badge) {
            const badge = document.createElement('span');
            badge.className = 'event-badge';
            badge.textContent = st.live ? 'En vivo' : ev.badge;
            item.append(badge);
        }
        list.append(item);
    });
}

/* ============================================================
   Recientes ("Continuar" + lista de la barra lateral)
   Se guardan en localStorage: [{ name, ts }]
   ============================================================ */
const RECENT_KEY = 'recent-instances';

function getRecent() {
    try {
        const r = JSON.parse(localStorage.getItem(RECENT_KEY));
        return Array.isArray(r) ? r.filter((x) => x && typeof x.name === 'string') : [];
    } catch { return []; }
}

export function markRecent(name) {
    if (!name) return;
    try {
        const list = getRecent().filter((x) => x.name !== name);
        list.unshift({ name, ts: Date.now() });
        localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 8)));
    } catch {}
}

function ago(ts) {
    const min = Math.max(0, Math.round((Date.now() - ts) / 60000));
    if (min < 1) return 'Hace un momento';
    if (min < 60) return `Hace ${min} min`;
    const h = Math.round(min / 60);
    if (h < 24) return `Hace ${h} h`;
    const d = Math.round(h / 24);
    return d === 1 ? 'Ayer' : `Hace ${d} días`;
}

/** Pinta "Continuar" y "Recientes". Llámala después de renderInstances. */
export function renderRecents() {
    const block = document.querySelector('.recent-block');
    const row = document.querySelector('.recent-tiles');
    const side = document.querySelector('.recent-list');
    if (!lastRender || !block || !row || !side) return;

    const byName = new Map(lastRender.items.map((i) => [i.name, i]));
    const recents = getRecent().filter((r) => byName.has(r.name));

    row.replaceChildren();
    side.replaceChildren();
    block.hidden = !recents.length;

    if (!recents.length) {
        const none = document.createElement('div');
        none.className = 'recent-empty';
        none.textContent = 'Aún no has jugado.';
        side.append(none);
        return;
    }

    const selectedName = (document.querySelector('.store-tiles:not(.recent-tiles) .tile.selected') || {}).dataset?.name;

    recents.slice(0, 4).forEach((r, index) => {
        const item = byName.get(r.name);
        const tile = makeTile(item, index, item.name === selectedName, ago(r.ts));
        tile.addEventListener('click', () => {
            const main = [...document.querySelectorAll('.store-tiles:not(.recent-tiles) .tile')].find((t) => t.dataset.name === item.name);
            lastRender.select(item, main || null);
        });
        row.append(tile);
    });

    recents.slice(0, 4).forEach((r) => {
        const item = byName.get(r.name);
        const entry = document.createElement('div');
        entry.className = 'recent-item';
        entry.title = `Jugar ${item.name}`;

        const dot = document.createElement('i');
        dot.className = 'recent-dot';
        dot.style.background = safeColor(item.ui.color, 0);

        const text = document.createElement('div');
        text.className = 'recent-text';
        const name = document.createElement('div');
        name.className = 'recent-name';
        name.textContent = item.name;
        const when = document.createElement('div');
        when.className = 'recent-when';
        when.textContent = ago(r.ts);
        text.append(name, when);

        const play = document.createElement('button');
        play.className = 'recent-play';
        play.setAttribute('aria-label', `Jugar ${item.name}`);
        play.textContent = '\u25B6';

        entry.append(dot, text, play);
        entry.addEventListener('click', (e) => {
            const main = [...document.querySelectorAll('.store-tiles:not(.recent-tiles) .tile')].find((t) => t.dataset.name === item.name);
            lastRender.select(item, main || null);
            if (e.target === play && typeof lastRender.onPlay === 'function') lastRender.onPlay(item.raw);
        });
        side.append(entry);
    });
}

/* ============================================================
   Tarjetas pequeñas del destacado: próximo evento + última novedad
   ============================================================ */
const heroState = { event: null, news: null };

function setMini(sel, title, sub) {
    const el = document.querySelector(sel);
    if (!el) return;
    const t = el.querySelector('.mini-title');
    const s2 = el.querySelector('.mini-sub');
    if (t) t.textContent = title;
    if (s2) s2.textContent = sub || '';
}

function updateHeroSide() {
    const ev = heroState.event;
    if (ev) setMini('.mini-event', ev.ev.name, ev.st.text + (ev.ev.description ? ' · ' + ev.ev.description : ''));
    else setMini('.mini-event', 'Sin eventos próximos', '');

    const n = heroState.news;
    if (n) {
        const d = new Date(n.publish_date);
        const when = isNaN(d) ? '' : `${d.getDate()} ${MONTHS_ES[d.getMonth()]}`;
        setMini('.mini-news', n.title || 'Novedad', [when, n.author].filter(Boolean).join(' · '));
    } else setMini('.mini-news', 'Sin novedades', '');
}

/** Recibe la lista de noticias (la que ya carga home.js) y muestra la más reciente. */
export function setLatestNews(list) {
    if (!Array.isArray(list) || !list.length) { heroState.news = null; return updateHeroSide(); }
    const valid = list.filter((n) => n && n.title);
    valid.sort((a, b) => (new Date(b.publish_date) || 0) - (new Date(a.publish_date) || 0));
    heroState.news = valid[0] || null;
    updateHeroSide();
}

function updateNotice(upcoming) {
    const notice = document.querySelector('.home-notice');
    if (!notice) return;
    const hot = upcoming.find((x) => x.st.live) || upcoming.find((x) => /^Hoy/.test(x.st.text));
    if (!hot || notice.dataset.dismissed) { notice.hidden = true; return; }
    notice.querySelector('.notice-title').textContent = hot.st.live ? `Evento en curso: ${hot.ev.name}` : `Hoy: ${hot.ev.name}`;
    notice.querySelector('.notice-sub').textContent = hot.st.live ? (hot.ev.description || '¡Entra ahora!') : hot.st.text;
    notice.hidden = false;
}
