/* =====================================================================
   [Tu marca] · Plataforma de operaciones logísticas
   00-util.js — utilidades comunes (plantillas HTML, formatos, fechas,
   generador aleatorio determinista). Sin dependencias externas.
   ===================================================================== */
(function (root) {
  'use strict';
  const CIM = root.CIM || (root.CIM = {});

  /* ---------- Plantillas HTML seguras ----------
     html`...` escapa todo lo interpolado salvo lo que ya es HTML (Raw).
     Así ningún dato (nombres, códigos, textos de usuario) puede inyectar HTML. */
  class Raw {
    constructor(s) { this.s = s; }
    toString() { return this.s; }
  }
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(v) {
    return String(v).replace(/[&<>"']/g, (c) => ESC[c]);
  }
  function part(v) {
    if (v === null || v === undefined || v === false || v === true) return '';
    if (v instanceof Raw) return v.s;
    if (Array.isArray(v)) {
      let out = '';
      for (let i = 0; i < v.length; i++) out += part(v[i]);
      return out;
    }
    return esc(v);
  }
  function html(strings, ...vals) {
    let out = strings[0];
    for (let i = 0; i < vals.length; i++) out += part(vals[i]) + strings[i + 1];
    return new Raw(out);
  }
  const raw = (s) => new Raw(String(s));
  /* Une clases condicionales: cls('a', cond && 'b') -> "a b" */
  function cls(...xs) {
    return xs.filter(Boolean).join(' ');
  }

  /* ---------- Números (formato español, agrupando siempre los miles) ---------- */
  function grp(intStr) {
    return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
  function fmtN(n) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    const neg = n < 0;
    const s = grp(String(Math.round(Math.abs(n))));
    return neg ? '−' + s : s;
  }
  function fmtD(n, d = 1) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    const neg = n < 0;
    const f = Math.abs(n).toFixed(d);
    const [i, dec] = f.split('.');
    const s = grp(i) + (dec ? ',' + dec : '');
    return neg ? '−' + s : s;
  }
  function fmtPct(n, d = 1) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    return fmtD(n, d) + ' %';
  }
  function fmtSigned(n, d = 0, suf = '') {
    if (n === null || n === undefined || isNaN(n)) return '—';
    const s = d ? fmtD(Math.abs(n), d) : fmtN(Math.abs(n));
    return (n > 0 ? '+' : n < 0 ? '−' : '±') + s + suf;
  }
  /* 12.900 -> "12,9 mil"; 10.700.000 -> "10,7 M" */
  function fmtCompact(n) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    const a = Math.abs(n);
    if (a >= 1e6) return fmtD(n / 1e6, a >= 1e7 ? 1 : 2) + ' M';
    if (a >= 1e4) return fmtD(n / 1e3, 1) + ' mil';
    return fmtN(n);
  }

  /* ---------- Fechas y horas (hora del centro: Europe/Madrid) ---------- */
  const SEC = 1000, MIN = 60 * SEC, HOUR = 60 * MIN, DAY = 24 * HOUR;
  let TZ = 'Europe/Madrid';
  let _dtf = null;
  function dtf() {
    if (!_dtf) {
      try {
        _dtf = new Intl.DateTimeFormat('en-GB', {
          timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
          hour: '2-digit', minute: '2-digit', second: '2-digit'
        });
      } catch (e) { _dtf = null; }
    }
    return _dtf;
  }
  const _offCache = new Map();
  /* Desfase (ms) entre UTC y la hora local del centro en el instante t. */
  function offsetAt(t) {
    const key = Math.floor(t / HOUR);
    let off = _offCache.get(key);
    if (off !== undefined) return off;
    const f = dtf();
    if (!f) {
      off = -new Date(t).getTimezoneOffset() * MIN;
    } else {
      const p = {};
      for (const x of f.formatToParts(new Date(key * HOUR))) p[x.type] = x.value;
      const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
      off = asUTC - key * HOUR;
    }
    if (_offCache.size > 5000) _offCache.clear();
    _offCache.set(key, off);
    return off;
  }
  function setTimeZone(tz) { TZ = tz; _dtf = null; _offCache.clear(); }
  /* Partes de la hora local del centro */
  function lp(t) {
    const l = t + offsetAt(t);
    const d = new Date(l);
    return {
      y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(),
      hh: d.getUTCHours(), mm: d.getUTCMinutes(), ss: d.getUTCSeconds(), dow: d.getUTCDay(),
      minOfDay: d.getUTCHours() * 60 + d.getUTCMinutes()
    };
  }
  const p2 = (n) => (n < 10 ? '0' : '') + n;
  function hhmm(t) { if (!t) return '—'; const p = lp(t); return p2(p.hh) + ':' + p2(p.mm); }
  function hhmmss(t) { if (!t) return '—'; const p = lp(t); return p2(p.hh) + ':' + p2(p.mm) + ':' + p2(p.ss); }
  function fecha(t) { if (!t) return '—'; const p = lp(t); return p2(p.d) + '/' + p2(p.m) + '/' + p.y; }
  function fechaHora(t) { if (!t) return '—'; return fecha(t) + ' ' + hhmm(t); }
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const DIAS_C = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const MESES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function fechaLarga(t) { const p = lp(t); return DIAS[p.dow] + ', ' + p.d + ' de ' + MESES[p.m - 1] + ' de ' + p.y; }
  function fechaCorta(t) { const p = lp(t); return p.d + ' ' + MESES_C[p.m - 1]; }
  /* Inicio del día (00:00 hora del centro) que contiene t */
  function startOfDay(t) {
    const off = offsetAt(t);
    const l = t + off;
    const d0 = Math.floor(l / DAY) * DAY;
    let s = d0 - off;
    s = d0 - offsetAt(s); // corrige si el desfase cambia ese día (cambio de hora)
    return s;
  }
  function dayKey(t) { const p = lp(t); return p.y + '-' + p2(p.m) + '-' + p2(p.d); }
  /* "2026-10-08" -> epoch de las 00:00 locales de ese día */
  function fromDayKey(k) {
    const [y, m, d] = k.split('-').map(Number);
    const approx = Date.UTC(y, m - 1, d, 12);
    return startOfDay(approx);
  }
  function addDays(dayStart, n) { return startOfDay(dayStart + n * DAY + 12 * HOUR); }
  /* Duraciones legibles */
  function dur(ms) {
    if (ms === null || ms === undefined || isNaN(ms)) return '—';
    const neg = ms < 0; ms = Math.abs(ms);
    const m = Math.round(ms / MIN);
    let s;
    if (m < 1) s = '<1 min';
    else if (m < 60) s = m + ' min';
    else if (m < 48 * 60) { const h = Math.floor(m / 60), r = m % 60; s = h + ' h' + (r ? ' ' + r + ' min' : ''); }
    else s = Math.round(m / 1440) + ' días';
    return neg ? '−' + s : s;
  }
  function durCorta(ms) {
    const m = Math.round(Math.abs(ms) / MIN);
    if (m < 60) return m + 'm';
    return Math.floor(m / 60) + 'h' + p2(m % 60);
  }
  function rel(t, now) {
    if (!t) return '—';
    const d = t - now;
    const a = Math.abs(d);
    if (a < 45 * SEC) return d <= 0 ? 'ahora' : 'en unos segundos';
    return (d < 0 ? 'hace ' : 'en ') + dur(a);
  }
  /* Cuenta atrás "−00:12" o "12:30" */
  function countdown(ms) {
    const neg = ms < 0; ms = Math.abs(ms);
    const tm = Math.floor(ms / MIN), h = Math.floor(tm / 60), m = tm % 60;
    return (neg ? '−' : '') + (h ? h + ' h ' : '') + m + ' min';
  }

  /* ---------- Generador aleatorio determinista ----------
     Toda la simulación usa semillas fijas por centro y día: cualquier
     navegador o servidor genera exactamente la misma jornada. */
  function hashStr(str) {
    let h1 = 0xdeadbeef ^ 0, h2 = 0x41c6ce57 ^ 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 4294967296 * (2097151 & h2) + (h1 >>> 0);
  }
  function hash32(str) { return hashStr(String(str)) % 4294967296 >>> 0; }
  class Rng {
    constructor(seed) { this.a = (typeof seed === 'number' ? seed : hash32(seed)) >>> 0 || 0x9e3779b9; }
    next() {
      let t = (this.a += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
    range(a, b) { return a + this.next() * (b - a); }
    chance(p) { return this.next() < p; }
    pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
    /* índice según pesos */
    weighted(weights, total) {
      if (total === undefined) { total = 0; for (let i = 0; i < weights.length; i++) total += weights[i]; }
      let r = this.next() * total;
      for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r < 0) return i; }
      return weights.length - 1;
    }
    normal(mu = 0, sd = 1) {
      let u = 0, v = 0;
      while (u === 0) u = this.next();
      while (v === 0) v = this.next();
      return mu + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }
    exp(mean) { return -Math.log(1 - this.next()) * mean; }
    shuffle(a) {
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
      return a;
    }
  }
  /* Valor pseudoaleatorio estable [0,1) a partir de una clave (sin estado) */
  function hrand(key) { return (hash32(key) % 1000003) / 1000003; }

  /* ---------- Varios ---------- */
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const sum = (arr, f) => { let s = 0; for (let i = 0; i < arr.length; i++) s += f ? f(arr[i], i) : arr[i]; return s; };
  function groupCount(arr, f) {
    const m = new Map();
    for (const x of arr) { const k = f(x); m.set(k, (m.get(k) || 0) + 1); }
    return m;
  }
  function sortBy(arr, f, dir = 1) {
    return arr.slice().sort((a, b) => {
      const x = f(a), y = f(b);
      if (x === y) return 0;
      if (x === null || x === undefined) return 1;
      if (y === null || y === undefined) return -1;
      return (x < y ? -1 : 1) * dir;
    });
  }
  function uid(prefix = '') {
    const r = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    return prefix + r;
  }
  function debounce(fn, ms) {
    let t = null;
    return function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms); };
  }
  function normaliza(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }
  function iniciales(nombre) {
    const p = String(nombre || '').trim().split(/\s+/);
    return ((p[0] || '?')[0] + (p[1] ? p[1][0] : '')).toUpperCase();
  }
  /* Matrícula española: 4 cifras + 3 consonantes (sin vocales, Ñ ni Q) */
  const LETRAS_MAT = 'BCDFGHJKLMNPRSTVWXYZ';
  function matricula(rng) {
    let s = '';
    for (let i = 0; i < 4; i++) s += rng.int(0, 9);
    s += ' ';
    for (let i = 0; i < 3; i++) s += LETRAS_MAT[rng.int(0, LETRAS_MAT.length - 1)];
    return s;
  }
  function csvEscape(v) {
    const s = v === null || v === undefined ? '' : String(v);
    return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  /* CSV con ';' (lo que Excel en español abre directamente) y BOM UTF-8 */
  function toCSV(cols, rows) {
    const head = cols.map((c) => csvEscape(c.label)).join(';');
    const body = rows.map((r) => cols.map((c) => csvEscape(c.csv ? c.csv(r) : r[c.key])).join(';'));
    return '﻿' + [head].concat(body).join('\r\n');
  }

  CIM.util = {
    Raw, html, raw, esc, cls,
    fmtN, fmtD, fmtPct, fmtSigned, fmtCompact,
    SEC, MIN, HOUR, DAY, setTimeZone, offsetAt, lp, p2, hhmm, hhmmss, fecha, fechaHora, fechaLarga, fechaCorta,
    DIAS, DIAS_C, MESES, MESES_C, startOfDay, dayKey, fromDayKey, addDays, dur, durCorta, rel, countdown,
    hashStr, hash32, Rng, hrand,
    clamp, sum, groupCount, sortBy, uid, debounce, normaliza, iniciales, matricula, csvEscape, toCSV
  };
})(typeof window !== 'undefined' ? window : globalThis);
