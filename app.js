/*
 * Cap sans tabac — moteur de l'application (v2.0.0)
 * Aucune dépendance. Toutes les données restent dans le stockage local de l'appareil.
 * Tout texte affiché passe par textContent : aucune injection HTML possible.
 */
"use strict";
(() => {
  const APP_VERSION = "2.0.0";
  const KEY = "cap-sans-tabac-v2";
  const BACKUP_KEY = "cap-sans-tabac-v2-backup";
  const LEGACY_KEY = "cap-sans-tabac-v1";
  const MIN = 6e4, HOUR = 36e5, DAY = 864e5;
  const MAX_YEARS_BACK = 60;
  const HORIZONS = [
    { label: "30 jours", days: 30 },
    { label: "6 mois", days: 182.625 },
    { label: "1 an", days: 365 },
    { label: "2 ans", days: 730 }
  ];
  const LIMITS = { checkins: 3700, cravings: 5000, lapses: 2000, substitutes: 1000, attempts: 200, goals: 20 };

  /* ---------- Utilitaires ---------- */
  const $ = (id) => document.getElementById(id);
  const fmtEur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
  const fmtInt = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
  const fmtDec1 = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 1 });
  const fmtDateLong = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  const fmtDateShort = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });
  const fmtWeekday = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const eur = (v) => fmtEur.format(Number.isFinite(v) ? v : 0);
  /* Typographie française : « 1er septembre », « 9 h 30 » */
  const premier = (txt) => txt.replace(/^1 /, "1er ");
  const dLong = (d) => premier(fmtDateLong.format(d));
  const dShort = (d) => premier(fmtDateShort.format(d));
  const dWeekday = (d) => fmtWeekday.format(d).replace(/ 1 /, " 1er ");
  const trunc1 = (x) => Math.floor(x * 10) / 10;
  const plural = (n, s, p) => (Math.abs(n) >= 2 ? p : s);
  const clamp = (v, min, max, fb) => { const n = Number(v); return Number.isFinite(n) && n >= min && n <= max ? n : fb; };
  const str = (v, max, fb = "") => (typeof v === "string" ? v.slice(0, max) : fb);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const pad2 = (n) => String(n).padStart(2, "0");
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const capFirst = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const numStr = (v) => String(v).replace(".", ",");
  const isISO = (s) => typeof s === "string" && Number.isFinite(Date.parse(s));
  const isDateKey = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const currentTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; } };

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "class") node.className = v;
      else if (k === "text") node.textContent = v;
      else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? "" : v);
    }
    for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) node.append(c);
    return node;
  }
  const SVGNS = "http://www.w3.org/2000/svg";
  function svg(tag, attrs = {}, ...children) {
    const node = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) node.setAttribute(k, v);
    for (const c of children.flat()) if (c) node.append(c);
    return node;
  }

  function localDateKey(d = new Date()) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }
  function dateFromKey(k) { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); }
  function toLocalInput(iso) {
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return "";
    return `${localDateKey(d)}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }
  /* Analyse une saisie datetime-local en signalant les heures inexistantes ou ambiguës (changement d'heure). */
  function parseLocalInput(value) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value || "");
    if (!m) return { ok: false, error: "Renseigne une date et une heure." };
    const [y, mo, d, h, mi] = m.slice(1).map(Number);
    const date = new Date(y, mo - 1, d, h, mi);
    if (!Number.isFinite(date.getTime())) return { ok: false, error: "Date invalide." };
    let note = "";
    if (date.getHours() !== h || date.getMinutes() !== mi) {
      note = `Cette heure n'existe pas (passage à l'heure d'été) : ${date.getHours()} h ${pad2(date.getMinutes())} est retenue.`;
    } else {
      const later = new Date(date.getTime() + HOUR);
      if (later.getHours() === h && later.getMinutes() === mi) note = "Cette heure existe deux fois (passage à l'heure d'hiver) : la première est retenue.";
    }
    const t = date.getTime(), now = Date.now();
    if (t > now + MIN) return { ok: false, error: "La date ne peut pas être dans le futur." };
    if (t < now - MAX_YEARS_BACK * 365.25 * DAY) return { ok: false, error: `La date ne peut pas remonter à plus de ${MAX_YEARS_BACK} ans.` };
    return { ok: true, iso: new Date(Math.min(t, now)).toISOString(), note };
  }
  function fmtDateTime(iso) {
    const d = new Date(iso);
    return `${dLong(d)} à ${d.getHours()} h ${pad2(d.getMinutes())}`;
  }
  function humanDuration(ms) {
    ms = Math.max(0, ms);
    if (ms < HOUR) { const m = Math.max(1, Math.ceil(ms / MIN)); return `${m} min`; }
    if (ms < 48 * HOUR) { const h = Math.floor(ms / HOUR), m = Math.floor((ms % HOUR) / MIN); return m ? `${h} h ${pad2(m)}` : `${h} h`; }
    const days = Math.floor(ms / DAY);
    if (days < 61) return `${days} ${plural(days, "jour", "jours")}`;
    const months = Math.floor(days / 30.4375);
    if (months < 24) return `${months} mois`;
    const years = Math.floor(days / 365.25), rest = Math.floor((days - years * 365.25) / 30.4375);
    return rest ? `${years} ans et ${rest} mois` : `${years} ans`;
  }
  function freedTime(minutes) {
    const m = Math.floor(minutes);
    if (m < 60) return `${m} min`;
    if (m < 48 * 60) return `${Math.floor(m / 60)} h ${pad2(m % 60)}`;
    const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
    return `${d} j ${h} h`;
  }
  function parseNum(input) {
    const raw = String(input.value).trim().replace(",", ".");
    return raw === "" ? NaN : Number(raw);
  }
  function setNote(node, text, kind = "") {
    node.textContent = text || "";
    node.className = "field-note" + (kind ? " " + kind : "");
  }

  /* ---------- État et stockage ---------- */
  function defaults() {
    return {
      schema: 2, createdISO: new Date().toISOString(),
      profile: { product: "cigarettes", perDay: 20, packPrice: 12.47, packSize: 20, minutesPerCig: 5, age: null },
      quit: { atISO: "", tz: "" },
      reason: "",
      goals: [], checkins: [], cravings: [], lapses: [], substitutes: [], attempts: [], seen: [],
      challenges: [], lessons: [], badges: {},
      settings: { theme: "auto", notifications: false, vibrate: true, backupReminder: true, lastBackupISO: "", lastNagISO: "" }
    };
  }

  function sanitize(p) {
    const s = defaults();
    if (!p || typeof p !== "object") return s;
    s.createdISO = isISO(p.createdISO) ? p.createdISO : s.createdISO;
    const pr = p.profile || {};
    s.profile.product = PRODUCTS[pr.product] ? pr.product : "cigarettes";
    s.profile.perDay = clamp(pr.perDay, 0.5, 200, 20);
    s.profile.packPrice = clamp(pr.packPrice, 0.01, 100, 12.47);
    s.profile.packSize = clamp(pr.packSize, 1, 100, 20);
    s.profile.minutesPerCig = clamp(pr.minutesPerCig, 1, 30, 5);
    s.profile.age = clamp(pr.age, 12, 100, null);
    const q = p.quit || {};
    const t = Date.parse(q.atISO);
    if (Number.isFinite(t) && t <= Date.now() + MIN && t >= Date.now() - MAX_YEARS_BACK * 365.25 * DAY) {
      s.quit.atISO = new Date(Math.min(t, Date.now())).toISOString();
      s.quit.tz = str(q.tz, 60, currentTz());
    }
    s.reason = str(p.reason, 140);
    const arr = (a, n) => (Array.isArray(a) ? a.slice(-n) : []);
    s.goals = arr(p.goals, LIMITS.goals).filter((g) => g && typeof g === "object")
      .map((g) => ({ id: str(g.id, 30) || uid(), name: str(g.name, 60).trim() || "Projet", amount: clamp(g.amount, 1, 1e7, 500), createdISO: isISO(g.createdISO) ? g.createdISO : new Date().toISOString() }));
    const score = (v) => (v === null || v === undefined || v === "" ? null : clamp(v, 1, 5, null));
    s.checkins = arr(p.checkins, LIMITS.checkins).filter((c) => c && isDateKey(c.date))
      .map((c) => ({ date: c.date, sleep: score(c.sleep), energy: score(c.energy), breath: score(c.breath), mood: score(c.mood), craving: score(c.craving),
        triggers: Array.isArray(c.triggers) ? c.triggers.filter((x) => TRIGGERS.includes(x)).slice(0, 12) : [], note: str(c.note, 300) }));
    const seenDates = new Set();
    s.checkins = s.checkins.reverse().filter((c) => (seenDates.has(c.date) ? false : seenDates.add(c.date))).reverse()
      .sort((a, b) => a.date.localeCompare(b.date));
    s.cravings = arr(p.cravings, LIMITS.cravings).filter((c) => c && isISO(c.atISO))
      .map((c) => ({ id: str(c.id, 30) || uid(), atISO: c.atISO, trigger: TRIGGERS.includes(c.trigger) ? c.trigger : "" }));
    s.lapses = arr(p.lapses, LIMITS.lapses).filter((l) => l && isISO(l.atISO))
      .map((l) => ({ id: str(l.id, 30) || uid(), atISO: l.atISO, count: clamp(l.count, 1, 100, 1), trigger: TRIGGERS.includes(l.trigger) ? l.trigger : "", note: str(l.note, 200) }));
    s.substitutes = arr(p.substitutes, LIMITS.substitutes).filter((x) => x && isDateKey(x.dateKey))
      .map((x) => ({ id: str(x.id, 30) || uid(), dateKey: x.dateKey, label: str(x.label, 60).trim() || "Substitut", amount: clamp(x.amount, 0, 10000, 0) }));
    s.attempts = arr(p.attempts, LIMITS.attempts).filter((a) => a && isISO(a.startISO) && isISO(a.endISO))
      .map((a) => ({ startISO: a.startISO, endISO: a.endISO }));
    s.seen = Array.isArray(p.seen) ? p.seen.filter((id) => MILESTONES.some((m) => m.id === id)) : [];
    const st = p.settings || {};
    s.settings.theme = ["auto", "dark", "light"].includes(st.theme) ? st.theme : "auto";
    s.settings.notifications = st.notifications === true;
    s.settings.backupReminder = st.backupReminder !== false;
    s.settings.lastBackupISO = isISO(st.lastBackupISO) ? st.lastBackupISO : "";
    s.settings.lastNagISO = isISO(st.lastNagISO) ? st.lastNagISO : "";
    s.settings.vibrate = st.vibrate !== false;
    const chSeen = new Set();
    s.challenges = (Array.isArray(p.challenges) ? p.challenges : []).filter((c) => c && isDateKey(c.date) && !chSeen.has(c.date) && chSeen.add(c.date))
      .map((c) => ({ date: c.date, idx: clamp(c.idx, 0, CHALLENGES.length - 1, 0) })).slice(-3700);
    s.lessons = Array.from(new Set((Array.isArray(p.lessons) ? p.lessons : []).map(Number).filter((d) => Number.isInteger(d) && d >= 1 && d <= PROGRAM.length))).sort((a, b) => a - b);
    s.badges = {};
    if (p.badges && typeof p.badges === "object") for (const b of BADGES) if (isISO(p.badges[b.id])) s.badges[b.id] = p.badges[b.id];
    return s;
  }

  /* Migration du prototype v0.1.0 (clé cap-sans-tabac-v1, notes sur 10, heure locale sans fuseau). */
  function migrateV1(old) {
    const to5 = (v) => (Number.isFinite(Number(v)) ? Math.min(5, Math.max(1, Math.round(Number(v) / 2))) : null);
    const quitT = Date.parse(old.quitAt || "");
    return sanitize({
      profile: { product: "cigarettes", perDay: old.cigarettesPerDay, packPrice: old.packPrice, packSize: old.packSize, minutesPerCig: 5 },
      quit: Number.isFinite(quitT) ? { atISO: new Date(quitT).toISOString(), tz: currentTz() } : {},
      goals: old.goalName ? [{ name: old.goalName, amount: old.goalAmount }] : [],
      checkins: (Array.isArray(old.checkins) ? old.checkins : []).map((c) => ({
        date: c.date, sleep: to5(c.sleep), energy: to5(c.energy), breath: to5(c.breath), mood: to5(c.mood), craving: null, triggers: [], note: c.note
      }))
    });
  }

  let state = defaults();
  let storageOK = true;

  function load() {
    let raw = null, legacy = null;
    try {
      raw = localStorage.getItem(KEY);
      if (!raw) legacy = localStorage.getItem(LEGACY_KEY);
    } catch {
      storageOK = false;
      return { s: defaults(), msg: "Le stockage de ce navigateur est bloqué : tes données ne seront pas conservées après fermeture." };
    }
    if (raw) {
      try { return { s: sanitize(JSON.parse(raw)) }; } catch {
        try { localStorage.setItem(`${KEY}-illisible-${Date.now()}`, raw); } catch { /* espace plein : on continue */ }
        try {
          const b = JSON.parse(localStorage.getItem(BACKUP_KEY) || "null");
          if (b && b.state) return { s: sanitize(b.state), msg: `Tes données principales étaient illisibles. La copie de secours du ${dLong(new Date(b.savedISO))} a été restaurée.`, save: true };
        } catch { /* copie de secours illisible aussi */ }
        return { s: defaults(), msg: "Tes données locales étaient illisibles. Une copie a été mise de côté ; importe ta dernière sauvegarde dans Réglages." };
      }
    }
    if (legacy) {
      try { return { s: migrateV1(JSON.parse(legacy)), msg: "Tes données de la version précédente ont été reprises.", save: true }; }
      catch { return { s: defaults() }; }
    }
    return { s: defaults() };
  }

  function writeBackup() {
    if (!state.quit.atISO) return;
    try {
      const prev = JSON.parse(localStorage.getItem(BACKUP_KEY) || "null");
      if (prev && prev.savedISO && localDateKey(new Date(prev.savedISO)) === localDateKey()) return;
      localStorage.setItem(BACKUP_KEY, JSON.stringify({ savedISO: new Date().toISOString(), state }));
    } catch { /* la copie de secours est facultative */ }
  }

  /* Écrit d'abord, applique ensuite : l'écran ne montre jamais un état non enregistré. */
  function commit(next, { render: doRender = true } = {}) {
    const clean = sanitize(next);
    if (storageOK) {
      try { localStorage.setItem(KEY, JSON.stringify(clean)); }
      catch {
        showBanner("Enregistrement impossible : l'espace de stockage est plein ou bloqué. Exporte tes données dans Réglages.");
        return false;
      }
    }
    state = clean;
    writeBackup();
    if (doRender) render();
    return true;
  }
  function update(mutator, opts) { const next = clone(state); mutator(next); return commit(next, opts); }

  /* ---------- Calculs ---------- */
  const product = () => PRODUCTS[state.profile.product];
  const perUnit = () => state.profile.packPrice / state.profile.packSize;
  const dailyCost = () => state.profile.perDay * perUnit();
  const quitTime = () => Date.parse(state.quit.atISO);

  function stats(now = Date.now()) {
    const q = quitTime();
    if (!Number.isFinite(q) || q > now) return { configured: false, gross: 0, net: 0, lapseCost: 0, subsCost: 0, avoided: 0, packs: 0, minutes: 0, cravings: 0, smoked: 0, days: 0, hours: 0, ms: 0 };
    const ms = now - q, days = ms / DAY;
    const smoked = state.lapses.filter((l) => Date.parse(l.atISO) >= q).reduce((a, l) => a + l.count, 0);
    const qKey = localDateKey(new Date(q));
    const subsCost = state.substitutes.filter((x) => x.dateKey >= qKey).reduce((a, x) => a + x.amount, 0);
    const gross = dailyCost() * days, lapseCost = smoked * perUnit();
    const avoidedRaw = Math.max(0, state.profile.perDay * days - smoked);
    return {
      configured: true, q, ms, days, hours: ms / HOUR, gross, lapseCost, subsCost, net: gross - lapseCost - subsCost,
      avoided: Math.floor(avoidedRaw), packs: trunc1(avoidedRaw / state.profile.packSize), minutes: avoidedRaw * state.profile.minutesPerCig,
      smoked, cravings: state.cravings.filter((c) => Date.parse(c.atISO) >= q).length
    };
  }
  function netAtDay(dayOffset) {
    const q = quitTime(), t = q + dayOffset * DAY;
    const lapse = state.lapses.filter((l) => { const lt = Date.parse(l.atISO); return lt >= q && lt <= t; }).reduce((a, l) => a + l.count, 0) * perUnit();
    const qKey = localDateKey(new Date(q)), tKey = localDateKey(new Date(t));
    const subs = state.substitutes.filter((x) => x.dateKey >= qKey && x.dateKey <= tKey).reduce((a, x) => a + x.amount, 0);
    return dailyCost() * dayOffset - lapse - subs;
  }
  function milestonePair(hours) {
    let prev = null;
    for (const m of MILESTONES) { if (m.hours <= hours) prev = m; else return { prev, next: m }; }
    return { prev, next: null };
  }
  const activeWindows = (hours) => WINDOWS.filter((w) => hours >= w.from && hours < w.to);
  const reachedIds = (hours) => MILESTONES.filter((m) => m.hours <= hours).map((m) => m.id);

  /* ---------- Bandeau, toast, dialogues ---------- */
  function showBanner(text) { $("bannerText").textContent = text; $("banner").classList.remove("hidden"); }
  let toastTimer = null;
  function showToast(text, actionLabel, action, ms = 4500) {
    $("toastText").textContent = text;
    const btn = $("toastAction");
    btn.classList.toggle("hidden", !actionLabel);
    btn.textContent = actionLabel || "";
    btn.onclick = () => { hideToast(); action && action(); };
    $("toast").classList.remove("hidden");
    clearTimeout(toastTimer);
    if (ms) toastTimer = setTimeout(hideToast, ms);
  }
  function hideToast() { $("toast").classList.add("hidden"); }

  function openDialog(id) { const d = $(id); if (!d.open) d.showModal(); return d; }
  function confirmDialog({ title, body, ok = "Confirmer", danger = false }) {
    return new Promise((resolve) => {
      const d = $("dlgConfirm");
      $("cfTitle").textContent = title; $("cfBody").textContent = body;
      const okBtn = $("cfOk"); okBtn.textContent = ok; okBtn.className = "btn " + (danger ? "danger" : "primary");
      d.returnValue = "";
      d.addEventListener("close", () => resolve(d.returnValue === "ok"), { once: true });
      d.showModal();
    });
  }

  /* ---------- Thème ---------- */
  function applyTheme() {
    const t = state.settings.theme;
    document.documentElement.dataset.theme = t;
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    metas.forEach((m) => {
      if (t === "auto") m.setAttribute("content", m.media.includes("light") ? "#f4f1e8" : "#121411");
      else m.setAttribute("content", t === "light" ? "#f4f1e8" : "#121411");
    });
  }

  /* ---------- Navigation ---------- */
  const VIEWS = ["accueil", "sante", "programme", "argent", "progres", "reglages"];
  const LEGACY_VIEWS = { today: "accueil", health: "sante", money: "argent", journal: "progres", settings: "reglages" };
  let currentView = "accueil";
  function route() {
    const configured = Boolean(state.quit.atISO);
    let v = (location.hash || "#accueil").slice(1);
    if (LEGACY_VIEWS[v]) v = LEGACY_VIEWS[v];
    if (!configured) v = "onboarding";
    else if (!VIEWS.includes(v)) v = "accueil";
    currentView = v;
    document.body.classList.toggle("onboarding", v === "onboarding");
    document.querySelectorAll(".view").forEach((s) => s.classList.toggle("hidden", s.id !== "view-" + v));
    document.querySelectorAll(".tab").forEach((a) => {
      const on = a.dataset.tab === v;
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    render();
    window.scrollTo({ top: 0 });
  }

  /* ---------- Rendu ---------- */
  function render() {
    applyTheme();
    const s = stats();
    if (s.configured) { checkMilestones(s); if (currentView !== "onboarding") checkBadges(renderLevelBits(s).ctx); }
    switch (currentView) {
      case "accueil": renderToday(s); if (s.configured) renderHomeExtras(s); break;
      case "sante": renderHealthV2(s); break;
      case "programme": renderProgram(s); break;
      case "argent": renderMoney(s); renderRewards(s); break;
      case "progres": renderProgress(s); break;
      case "reglages": renderSettings(s); break;
      case "onboarding": renderOnboarding(); break;
    }
  }

  function sourceLinks(ids) {
    const frag = document.createDocumentFragment();
    frag.append("Sources : ");
    ids.forEach((id, i) => {
      const src = SOURCES[id]; if (!src) return;
      if (i) frag.append(", ");
      frag.append(el("a", { href: src.url, target: "_blank", rel: "noopener", text: src.name }));
    });
    return frag;
  }

  function renderCounter(s) {
    if (!s.configured) { $("counterDays").textContent = "—"; $("counterHms").textContent = " "; return; }
    const days = Math.floor(s.ms / DAY), rest = s.ms % DAY;
    const h = Math.floor(rest / HOUR), m = Math.floor((rest % HOUR) / MIN), sec = Math.floor((rest % MIN) / 1000);
    $("counterDays").textContent = `${fmtInt.format(days)} ${plural(days, "jour", "jours")}`;
    $("counterHms").textContent = `${h} h ${pad2(m)} min ${pad2(sec)} s`;
  }

  function renderToday(s) {
    renderCounter(s);
    if (!s.configured) return;
    const p = product();
    const tzNote = state.quit.tz && state.quit.tz !== currentTz() ? ` (saisie en fuseau ${state.quit.tz})` : "";
    $("quitLine").textContent = `Depuis le ${fmtDateTime(state.quit.atISO)}${tzNote}`;

    const { prev, next } = milestonePair(s.hours);
    const from = prev ? prev.hours : 0;
    const pct = next ? Math.min(100, Math.max(0, ((s.hours - from) / (next.hours - from)) * 100)) : 100;
    $("ringFill").setAttribute("stroke-dasharray", `${pct.toFixed(2)} 100`);
    $("ringPct").textContent = `${Math.floor(pct)} %`;
    $("ringLabel").textContent = next ? "vers le prochain jalon" : "tous les jalons";
    $("nextName").textContent = next ? `${next.label} · ${next.title}` : "Tous les jalons sont atteints";
    $("nextIn").textContent = next ? `dans ${humanDuration((next.hours - s.hours) * HOUR)}` : "";

    $("stSavedSub").textContent = `${eur(dailyCost())} par jour`;
    $("stAvoidedLabel").textContent = `${capFirst(p.units)} évitées`;
    $("stPacks").textContent = `soit ${fmtDec1.format(s.packs)} ${plural(s.packs, p.pack, p.packs)} non ${plural(s.packs, "acheté", "achetés")}`;
    $("stTime").textContent = freedTime(s.minutes);
    $("stTimeSub").textContent = `estimation à ${state.profile.minutesPerCig} min par ${p.unit}`;
    $("stCravingsSub").textContent = s.smoked ? `${s.smoked} ${plural(s.smoked, p.unit, p.units)} en écart` : "aucun écart";

    const wins = activeWindows(s.hours);
    const recent = prev && s.hours - prev.hours < 24;
    if (!prev) {
      $("nowEyebrow").textContent = "Premier repère";
      $("nowPill").textContent = "En route";
      $("nowTitle").textContent = `Premier repère dans ${humanDuration((MILESTONES[0].hours - s.hours) * HOUR)}`;
      $("nowBody").textContent = `À 20 minutes : ${MILESTONES[0].body.charAt(0).toLowerCase()}${MILESTONES[0].body.slice(1)}`;
      $("nowSources").replaceChildren(sourceLinks(MILESTONES[0].sources));
    } else if (recent || !wins.length) {
      $("nowEyebrow").textContent = prev.kind === "info" ? "Repère atteint" : "Jalon atteint";
      $("nowPill").textContent = prev.label;
      $("nowTitle").textContent = prev.title;
      $("nowBody").textContent = prev.body;
      $("nowSources").replaceChildren(sourceLinks(prev.sources));
    } else {
      $("nowEyebrow").textContent = "Aujourd'hui";
      $("nowPill").textContent = `Dernier jalon : ${prev.label}`;
      $("nowTitle").textContent = "La récupération continue";
      $("nowBody").textContent = "Aucun changement nouveau n'est documenté pour ce jour précis. Voici les évolutions en cours selon les sources.";
      $("nowSources").replaceChildren();
    }
    const box = $("windowsBox"); box.replaceChildren();
    for (const w of wins) {
      const prog = Math.min(100, ((s.hours - w.from) / (w.to - w.from)) * 100);
      const bar = el("span"); bar.style.width = prog.toFixed(1) + "%";
      box.append(el("div", { class: "window" },
        el("strong", { text: w.title }), el("p", { text: w.body }),
        el("div", { class: "bar", role: "progressbar", "aria-valuenow": Math.round(prog), "aria-valuemin": 0, "aria-valuemax": 100, "aria-label": `Avancement : ${w.title}` }, bar),
        el("p", { class: "sources" }, sourceLinks(w.sources))));
    }

    $("reasonCard").classList.toggle("hidden", !state.reason);
    $("reasonText").textContent = state.reason;

    const goal = state.goals.find((g) => s.net < g.amount) || state.goals[0];
    $("goalTeaser").classList.toggle("hidden", !goal);
    if (goal) {
      const gp = Math.min(100, Math.max(0, (s.net / goal.amount) * 100));
      $("gtName").textContent = goal.name;
      $("gtBar").style.width = gp + "%";
      $("gtText").textContent = `${eur(Math.max(0, s.net))} sur ${eur(goal.amount)} · ${goalEta(goal, s)}`;
    }
    maybeBackupNag(s);
  }

  function goalEta(goal, s) {
    if (s.net >= goal.amount) return "objectif atteint";
    const d = dailyCost();
    if (d <= 0) return "";
    const days = Math.ceil((goal.amount - s.net) / d);
    return `vers le ${dLong(new Date(Date.now() + days * DAY))} (dans ${humanDuration(days * DAY)})`;
  }

  let nagShown = false;
  function maybeBackupNag(s) {
    if (nagShown || !state.settings.backupReminder || !storageOK) return;
    const last = Date.parse(state.settings.lastBackupISO || state.createdISO);
    const nag = Date.parse(state.settings.lastNagISO || 0) || 0;
    if (s.days < 7 || Date.now() - last < 30 * DAY || Date.now() - nag < 7 * DAY) return;
    nagShown = true;
    update((n) => { n.settings.lastNagISO = new Date().toISOString(); }, { render: false });
    showToast("Pense à sauvegarder tes données.", "Exporter", exportData, 9000);
  }

  /* Santé */
  let tlRange = "all";
  function renderTimeline(s) {
    const hours = s.hours;
    const { prev } = milestonePair(hours);
    const list = $("timeline"); list.replaceChildren();
    const filtered = MILESTONES.filter((m) => {
      if (tlRange === "days") return m.hours <= 7 * 24;
      if (tlRange === "year") return m.hours > 7 * 24 && m.hours <= 24 * 365.25;
      if (tlRange === "long") return m.hours > 24 * 365.25;
      return true;
    });
    for (const m of filtered) {
      const reached = hours >= m.hours;
      const when = reached
        ? `Atteint le ${dShort(new Date(s.q + m.hours * HOUR))}`
        : `Dans ${humanDuration((m.hours - hours) * HOUR)}`;
      list.append(el("li", { class: `tl-item${reached ? " reached" : ""}${prev && prev.id === m.id ? " current" : ""}${m.kind === "info" ? " info" : ""}` },
        el("span", { class: "tl-dot", "aria-hidden": "true" }),
        el("span", { class: "tl-when", text: m.label }),
        el("h3", { text: m.title }),
        el("p", { text: m.body }),
        el("p", { class: "tl-meta" }, `${when} · `, sourceLinks(m.sources))));
    }
  }
  /* Argent */
  function renderMoney(s) {
    const p = product();
    $("mNet").textContent = eur(s.net);
    $("mGross").textContent = eur(s.gross);
    $("mLapses").textContent = s.lapseCost ? "− " + eur(s.lapseCost) : eur(0);
    $("mSubs").textContent = s.subsCost ? "− " + eur(s.subsCost) : eur(0);
    $("mDaily").textContent = `${fmtDec1.format(state.profile.perDay)} ${plural(state.profile.perDay, p.unit, p.units)} par jour à ${eur(perUnit())} l'unité : ${eur(dailyCost())} par jour. Estimation au prorata, consommation supposée stable.`;
    drawMoneyChart(s);

    const grid = $("projGrid"); grid.replaceChildren();
    for (const h of HORIZONS) {
      const done = s.days >= h.days;
      const value = done ? netAtDay(h.days) : dailyCost() * h.days - s.lapseCost - s.subsCost;
      const sub = done ? `atteint le ${dShort(new Date(s.q + h.days * DAY))}` : `dans ${humanDuration((h.days - s.days) * DAY)}`;
      grid.append(el("div", { class: `proj-item${done ? " done" : ""}` },
        el("div", { class: "proj-h", text: h.label }), el("div", { class: "proj-v", text: eur(value) }),
        el("div", { class: "proj-s", text: `${fmtInt.format(Math.floor(state.profile.perDay * h.days))} ${p.units} · ${sub}` })));
    }

    const gl = $("goalList"); gl.replaceChildren();
    if (!state.goals.length) gl.append(el("li", { class: "empty", text: "Aucun projet. Ajoute ce que tes économies vont financer." }));
    for (const g of state.goals) {
      const gp = Math.min(100, Math.max(0, (s.net / g.amount) * 100));
      const bar = el("span"); bar.style.width = gp + "%";
      gl.append(el("li", { class: "goal" },
        el("div", { class: "goal-top" }, el("strong", { text: g.name }),
          el("button", { class: "link-btn", type: "button", text: "Modifier", "aria-label": `Modifier ${g.name}`, onclick: () => openGoal(g) })),
        el("div", { class: "progress", role: "progressbar", "aria-valuenow": Math.round(gp), "aria-valuemin": 0, "aria-valuemax": 100, "aria-label": g.name }, bar),
        el("div", { class: "meta", text: `${eur(Math.max(0, s.net))} sur ${eur(g.amount)} · ${Math.floor(gp)} % · ${goalEta(g, s)}` })));
    }

    const sl = $("subList"); sl.replaceChildren();
    if (!state.substitutes.length) sl.append(el("li", { class: "empty", text: "Aucune dépense enregistrée." }));
    for (const x of [...state.substitutes].sort((a, b) => b.dateKey.localeCompare(a.dateKey)).slice(0, 50)) {
      sl.append(el("li", {},
        el("span", { text: `${dShort(dateFromKey(x.dateKey))} · ${x.label}` }),
        el("span", {}, el("strong", { text: eur(x.amount) }), " ",
          el("button", { class: "link-btn", type: "button", text: "Retirer", "aria-label": `Retirer ${x.label}`, onclick: () => removeSub(x.id) }))));
    }
  }

  function drawMoneyChart(s) {
    const box = $("moneyChart"); box.replaceChildren();
    if (!s.configured) return;
    const Wd = 340, Ht = 150, pl = 8, pr = 8, pt = 14, pb = 22;
    const span = Math.max(30, Math.ceil(s.days * 1.3));
    const n = Math.min(120, Math.max(10, Math.ceil(span)));
    const goal = state.goals.find((g) => g.amount > s.net);
    const maxV = Math.max(netAtDay(Math.min(s.days, span)), dailyCost() * span - s.lapseCost - s.subsCost, goal ? Math.min(goal.amount, dailyCost() * span * 1.4) : 0, 1);
    const X = (d) => pl + (d / span) * (Wd - pl - pr);
    const Yv = (v) => pt + (1 - Math.max(0, v) / maxV) * (Ht - pt - pb);
    let past = `M${X(0).toFixed(1)} ${Yv(0).toFixed(1)} `, future = "";
    for (let i = 1; i <= n; i++) {
      const d = (i / n) * span;
      if (d <= s.days) past += `L${X(d).toFixed(1)} ${Yv(netAtDay(d)).toFixed(1)} `;
    }
    past += `L${X(s.days).toFixed(1)} ${Yv(s.net).toFixed(1)}`;
    future = `M${X(s.days).toFixed(1)} ${Yv(s.net).toFixed(1)} L${X(span).toFixed(1)} ${Yv(s.net + dailyCost() * (span - s.days)).toFixed(1)}`;
    const area = `${past} L${X(s.days).toFixed(1)} ${Yv(0)} L${X(0)} ${Yv(0)} Z`;
    const g = svg("svg", { viewBox: `0 0 ${Wd} ${Ht}`, role: "img", "aria-label": `Économie cumulée : ${eur(s.net)} aujourd'hui` },
      svg("line", { x1: pl, x2: Wd - pr, y1: Yv(0), y2: Yv(0), class: "axis" }),
      svg("path", { d: area, class: "area" }),
      svg("path", { d: past, class: "line" }),
      svg("path", { d: future, class: "line dashed" }),
      svg("circle", { cx: X(s.days), cy: Yv(s.net), r: 4.5, class: "dot-now" }));
    if (goal && goal.amount <= maxV) {
      g.append(svg("line", { x1: pl, x2: Wd - pr, y1: Yv(goal.amount), y2: Yv(goal.amount), class: "goal-line" }));
      const t = svg("text", { x: Wd - pr, y: Yv(goal.amount) - 4, "text-anchor": "end" }); t.textContent = goal.name; g.append(t);
    }
    const t0 = svg("text", { x: pl, y: Ht - 6 }); t0.textContent = dShort(new Date(s.q));
    const t1 = svg("text", { x: Wd - pr, y: Ht - 6, "text-anchor": "end" }); t1.textContent = dShort(new Date(s.q + span * DAY));
    g.append(t0, t1);
    box.append(g);
  }

  /* Journal */
  let ciDraft = null;
  function ensureDraft() {
    const key = localDateKey();
    if (ciDraft && ciDraft.date === key) return;
    const existing = state.checkins.find((c) => c.date === key);
    ciDraft = existing ? clone(existing) : { date: key, sleep: null, energy: null, breath: null, mood: null, craving: null, triggers: [], note: "" };
    $("ciNote").value = ciDraft.note;
    setNote($("ciMsg"), existing ? "Tu as déjà noté ton ressenti aujourd'hui ; tu peux le modifier." : "");
  }
  function buildScales() {
    const box = $("ciScales"); box.replaceChildren();
    for (const f of CHECKIN_FIELDS) {
      const btns = [1, 2, 3, 4, 5].map((v) => el("button", { type: "button", "data-field": f.id, "data-v": v, "aria-pressed": "false", "aria-label": `${f.label} : ${v} sur 5`, text: String(v) }));
      box.append(el("div", { class: "scale", role: "group", "aria-label": f.label },
        el("div", { class: "scale-head" }, f.label, el("span", { text: f.inverse ? "1 = faibles · 5 = très fortes" : "1 = mauvais · 5 = très bon" })),
        el("div", { class: "scale-btns" }, btns)));
    }
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-field]"); if (!b) return;
      const f = b.dataset.field, v = Number(b.dataset.v);
      ciDraft[f] = ciDraft[f] === v ? null : v;
      syncScales();
    });
    const tb = $("ciTriggers"); tb.replaceChildren();
    for (const t of TRIGGERS) tb.append(el("button", { class: "chip", type: "button", "aria-pressed": "false", "data-t": t, text: t }));
    tb.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-t]"); if (!b) return;
      const t = b.dataset.t;
      ciDraft.triggers = ciDraft.triggers.includes(t) ? ciDraft.triggers.filter((x) => x !== t) : [...ciDraft.triggers, t];
      syncScales();
    });
  }
  function syncScales() {
    document.querySelectorAll("#ciScales button[data-field]").forEach((b) => b.setAttribute("aria-pressed", String(ciDraft[b.dataset.field] === Number(b.dataset.v))));
    document.querySelectorAll("#ciTriggers button[data-t]").forEach((b) => b.setAttribute("aria-pressed", String(ciDraft.triggers.includes(b.dataset.t))));
  }
  function saveCheckin() {
    ensureDraft();
    const filled = CHECKIN_FIELDS.filter((f) => ciDraft[f.id] !== null).length;
    ciDraft.note = $("ciNote").value.trim().slice(0, 300);
    if (!filled && !ciDraft.note && !ciDraft.triggers.length) { setNote($("ciMsg"), "Touche au moins une note ou écris un mot.", "error"); return; }
    const entry = clone(ciDraft);
    const ok = update((n) => { n.checkins = n.checkins.filter((c) => c.date !== entry.date); n.checkins.push(entry); });
    if (ok) setNote($("ciMsg"), `Enregistré pour le ${dWeekday(dateFromKey(entry.date))}.`, "ok");
  }

  function renderJournal(s) {
    ensureDraft();
    $("ciDate").textContent = capFirst(dWeekday(new Date()));
    syncScales();
    drawJournalChart();
    const q = s.q || 0;
    const p = product();
    const since = Date.now() - 90 * DAY;
    const counts = new Map();
    const add = (t) => t && counts.set(t, (counts.get(t) || 0) + 1);
    state.cravings.filter((c) => Date.parse(c.atISO) >= since).forEach((c) => add(c.trigger));
    state.lapses.filter((l) => Date.parse(l.atISO) >= since).forEach((l) => add(l.trigger));
    state.checkins.filter((c) => dateFromKey(c.date).getTime() >= since).forEach((c) => c.triggers.forEach(add));
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
    const lapsesSince = state.lapses.filter((l) => Date.parse(l.atISO) >= q).length;
    $("trigSummary").textContent = `${s.cravings} ${plural(s.cravings, "envie surmontée", "envies surmontées")} et ${lapsesSince} ${plural(lapsesSince, "écart", "écarts")} depuis l'arrêt. Déclencheurs des 90 derniers jours :`;
    const bars = $("trigBars"); bars.replaceChildren();
    if (!top.length) bars.append(el("li", { class: "empty", text: "Aucun déclencheur noté pour l'instant." }));
    const maxC = top.length ? top[0][1] : 1;
    for (const [t, c] of top) {
      const fill = el("span"); fill.style.width = (c / maxC) * 100 + "%";
      bars.append(el("li", {}, el("span", { text: t }), el("span", { class: "b" }, fill), el("strong", { text: String(c) })));
    }

    const events = [];
    state.checkins.forEach((c) => events.push({ t: dateFromKey(c.date).getTime() + 12 * HOUR, node: () => {
      const vals = CHECKIN_FIELDS.filter((f) => c[f.id] !== null).map((f) => `${f.label} ${c[f.id]}/5`).join(" · ");
      return el("li", {}, el("div", { class: "h-top" }, el("span", { text: capFirst(dWeekday(dateFromKey(c.date))) }), el("span", { class: "h-tag", text: "Ressenti" })),
        vals ? el("p", { text: vals }) : "", c.triggers.length ? el("p", { text: "Déclencheurs : " + c.triggers.join(", ") }) : "", c.note ? el("p", { text: c.note }) : "");
    } }));
    state.cravings.forEach((c) => events.push({ t: Date.parse(c.atISO), node: () =>
      el("li", {}, el("div", { class: "h-top" }, el("span", { text: fmtDateTime(c.atISO) }), el("span", { class: "h-tag win", text: "Envie surmontée" })),
        c.trigger ? el("p", { text: "Déclencheur : " + c.trigger }) : "") }));
    state.lapses.forEach((l) => events.push({ t: Date.parse(l.atISO), node: () =>
      el("li", {}, el("div", { class: "h-top" }, el("span", { text: fmtDateTime(l.atISO) }), el("span", { class: "h-tag lapse", text: `Écart · ${l.count} ${plural(l.count, p.unit, p.units)}` })),
        l.trigger ? el("p", { text: "Déclencheur : " + l.trigger }) : "", l.note ? el("p", { text: l.note }) : "") }));
    const hl = $("historyList"); hl.replaceChildren();
    const sorted = events.sort((a, b) => b.t - a.t).slice(0, 60);
    if (!sorted.length) hl.append(el("li", { class: "empty", text: "Ton historique apparaîtra ici." }));
    sorted.forEach((e) => hl.append(e.node()));
  }

  let journalSeries = "craving";
  function drawJournalChart() {
    const box = $("journalChart"); box.replaceChildren();
    const legend = $("journalLegend"); legend.replaceChildren();
    const days = 30, Wd = 340, Ht = 140, pl = 18, pr = 6, pt = 8, pb = 20;
    const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - (days - 1));
    const byDate = new Map(state.checkins.map((c) => [c.date, c]));
    const X = (i) => pl + (i / (days - 1)) * (Wd - pl - pr);
    const Yv = (v) => pt + (1 - (v - 1) / 4) * (Ht - pt - pb);
    const idx = Math.max(0, CHECKIN_FIELDS.findIndex((f) => f.id === journalSeries));
    const field = CHECKIN_FIELDS[idx];
    CHECKIN_FIELDS.forEach((f, i) => legend.append(el("button", { class: "chip", type: "button", "aria-pressed": String(i === idx), onclick: () => { journalSeries = f.id; drawJournalChart(); } },
      el("i", { class: `sw s${i}` }), f.label)));
    const pts = [];
    for (let i = 0; i < days; i++) {
      const day = new Date(start); day.setDate(start.getDate() + i);
      const c = byDate.get(localDateKey(day));
      if (c && c[field.id] !== null) pts.push([X(i), Yv(c[field.id]), c[field.id]]);
    }
    if (!state.checkins.length) { box.append(el("p", { class: "empty", text: "Note ton ressenti quelques jours pour voir ta courbe apparaître." })); legend.replaceChildren(); return; }
    const g = svg("svg", { viewBox: `0 0 ${Wd} ${Ht}`, role: "img", "aria-label": `${field.label} sur 30 jours${pts.length ? ", dernière note " + pts[pts.length - 1][2] + " sur 5" : ""}` });
    for (let v = 1; v <= 5; v++) {
      g.append(svg("line", { x1: pl, x2: Wd - pr, y1: Yv(v), y2: Yv(v), class: "grid" }));
      const t = svg("text", { x: 2, y: Yv(v) + 4 }); t.textContent = String(v); g.append(t);
    }
    if (pts.length) {
      g.append(svg("path", { d: pts.map((q, i) => `${i ? "L" : "M"}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(" "), class: `series s${idx}` }));
      pts.forEach(([x, y]) => g.append(svg("circle", { cx: x, cy: y, r: 3.2, class: `pt s${idx}` })));
    }
    const t0 = svg("text", { x: pl, y: Ht - 4 }); t0.textContent = dShort(start);
    const t1 = svg("text", { x: Wd - pr, y: Ht - 4, "text-anchor": "end" }); t1.textContent = "aujourd'hui";
    g.append(t0, t1);
    box.append(g);
    if (!pts.length) box.append(el("p", { class: "empty", text: `Aucune note « ${field.label} » sur les 30 derniers jours.` }));
  }

  /* Réglages */
  let settingsProduct = "cigarettes";
  function renderSettings(s) {
    if (document.activeElement && document.activeElement.closest("#profileForm")) return; // ne pas écraser une saisie en cours
    const p = state.profile;
    settingsProduct = p.product;
    buildSegmented($("sProduct"), settingsProduct, (v) => { settingsProduct = v; applyProductLabels("s", v); });
    applyProductLabels("s", p.product);
    $("sPerDay").value = numStr(p.perDay); $("sSize").value = p.packSize; $("sPrice").value = numStr(p.packPrice.toFixed(2)); $("sMinutes").value = p.minutesPerCig;
    $("sQuit").value = toLocalInput(state.quit.atISO);
    $("sReason").value = state.reason;
    setNote($("sQuitNote"), state.quit.tz ? `Fuseau d'origine : ${state.quit.tz}. La durée reste juste si tu voyages.` : "");
    $("sTheme").value = state.settings.theme;
    $("sAge").value = state.profile.age || "";
    $("sVibrate").checked = state.settings.vibrate;
    $("sNotif").checked = state.settings.notifications && "Notification" in window && Notification.permission === "granted";
    $("sBackupRemind").checked = state.settings.backupReminder;
    $("backupInfo").textContent = state.settings.lastBackupISO ? `Dernière sauvegarde exportée : ${fmtDateTime(state.settings.lastBackupISO)}.` : "Aucune sauvegarde exportée pour l'instant.";
    renderStorageInfo();
    const al = $("attemptList"); al.replaceChildren();
    const lengths = state.attempts.map((a) => (Date.parse(a.endISO) - Date.parse(a.startISO)) / DAY);
    const currentLen = s.configured ? s.days : 0;
    const best = Math.max(currentLen, ...lengths, 0);
    const total = lengths.reduce((a, b) => a + b, 0) + currentLen;
    al.append(el("li", {}, el("span", { text: "Tentative en cours" }), el("strong", { text: `${Math.floor(currentLen)} ${plural(Math.floor(currentLen), "jour", "jours")}` })));
    [...state.attempts].reverse().forEach((a) => {
      const len = Math.floor((Date.parse(a.endISO) - Date.parse(a.startISO)) / DAY);
      al.append(el("li", {}, el("span", { text: `Du ${dShort(new Date(a.startISO))} au ${dShort(new Date(a.endISO))}` }), el("span", { text: `${len} ${plural(len, "jour", "jours")}` })));
    });
    al.append(el("li", {}, el("span", { text: "Meilleure série" }), el("strong", { text: `${Math.floor(best)} ${plural(Math.floor(best), "jour", "jours")}` })));
    al.append(el("li", {}, el("span", { text: "Total sans tabac, toutes tentatives" }), el("strong", { text: `${Math.floor(total)} ${plural(Math.floor(total), "jour", "jours")}` })));
    const srcl = $("sourceList"); srcl.replaceChildren();
    Object.values(SOURCES).forEach((x) => srcl.append(el("li", {}, el("a", { href: x.url, target: "_blank", rel: "noopener", text: x.name }), el("span", { class: "muted small", text: "vérifiée le 5 décembre 2026" }))));
    $("versionLine").textContent = `Version ${APP_VERSION} · données locales uniquement · aucun traceur`;
  }
  async function renderStorageInfo() {
    const info = $("storageInfo");
    if (!storageOK) { info.textContent = "Stockage bloqué par le navigateur : les données ne sont pas conservées."; return; }
    try {
      const persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false;
      info.textContent = persisted ? "Stockage protégé contre l'effacement automatique du navigateur." : "Stockage non protégé : installe l'application pour réduire le risque d'effacement automatique.";
    } catch { info.textContent = ""; }
  }

  function buildSegmented(container, value, onChange) {
    container.replaceChildren();
    for (const [k, prod] of Object.entries(PRODUCTS)) {
      const b = el("button", { type: "button", role: "radio", "aria-checked": String(k === value), "data-v": k, text: prod.label.replace(" en paquet", "") });
      b.addEventListener("click", () => {
        container.querySelectorAll("button").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
        onChange(k);
      });
      container.append(b);
    }
  }
  function applyProductLabels(prefix, key) {
    const p = PRODUCTS[key];
    $(`${prefix}PerDayLabel`).textContent = `${capFirst(p.units)} par jour`;
    $(`${prefix}SizeLabel`).textContent = `${capFirst(p.units)} par ${p.pack}`;
    $(`${prefix}PriceLabel`).textContent = `Prix ${p.pack === "paquet" ? "du paquet" : "de la " + p.pack} (€)`;
  }
  function readProfile(prefix, productKey) {
    const perDay = parseNum($(`${prefix}PerDay`)), size = parseNum($(`${prefix}Size`)), price = parseNum($(`${prefix}Price`));
    if (!Number.isFinite(perDay) || perDay < 0.5 || perDay > 200) return { error: "Indique une consommation quotidienne entre 0,5 et 200." };
    if (!Number.isFinite(size) || size < 1 || size > 100) return { error: "Indique un nombre d'unités par paquet entre 1 et 100." };
    if (!Number.isFinite(price) || price < 0.01 || price > 100) return { error: "Indique un prix entre 0,01 € et 100 €." };
    return { product: productKey, perDay, packSize: Math.round(size), packPrice: Math.round(price * 100) / 100 };
  }

  function saveProfile(e) {
    e.preventDefault();
    const pr = readProfile("s", settingsProduct);
    if (pr.error) { setNote($("profileMsg"), pr.error, "error"); return; }
    const minutes = parseNum($("sMinutes"));
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 30) { setNote($("profileMsg"), "Indique entre 1 et 30 minutes par cigarette.", "error"); return; }
    const parsed = parseLocalInput($("sQuit").value);
    if (!parsed.ok) { setNote($("profileMsg"), parsed.error, "error"); return; }
    const ageRaw = $("sAge").value.trim(), age = ageRaw === "" ? null : Number(ageRaw);
    if (age !== null && (!Number.isInteger(age) || age < 12 || age > 100)) { setNote($("profileMsg"), "Indique un âge entre 12 et 100 ans, ou laisse le champ vide.", "error"); return; }
    const quitChanged = Math.abs(Date.parse(parsed.iso) - quitTime()) >= MIN;
    const ok = update((n) => {
      Object.assign(n.profile, pr, { minutesPerCig: Math.round(minutes), age });
      n.reason = $("sReason").value.trim().slice(0, 140);
      if (quitChanged) {
        n.quit = { atISO: parsed.iso, tz: currentTz() };
        n.seen = reachedIds((Date.now() - Date.parse(parsed.iso)) / HOUR);
      }
    }, { render: false });
    if (ok) {
      document.activeElement && document.activeElement.blur();
      render();
      setNote($("profileMsg"), parsed.note ? `Enregistré. ${parsed.note}` : "Enregistré.", parsed.note ? "warn" : "ok");
    }
  }

  /* ---------- Accueil guidé ---------- */
  let obProduct = "cigarettes", obBuilt = false;
  function renderOnboarding() {
    if (obBuilt) return;
    obBuilt = true;
    buildBody($("obBody")).update(24 * 365.25 * 20);
    buildSegmented($("obProduct"), obProduct, (v) => {
      obProduct = v; applyProductLabels("ob", v);
      $("obSize").value = PRODUCTS[v].size; $("obPrice").value = numStr(PRODUCTS[v].price);
      $("obPresets").classList.toggle("hidden", v !== "cigarettes");
      updateCostNote();
    });
    applyProductLabels("ob", obProduct);
    const pres = $("obPresets"); pres.replaceChildren();
    PRICE_PRESETS.forEach((p) => pres.append(el("button", { class: "chip", type: "button", text: `${p.label} · ${eur(p.value)}`, onclick: () => { $("obPrice").value = numStr(p.value); updateCostNote(); } })));
    if (!$("obQuit").value) $("obQuit").value = toLocalInput(new Date().toISOString());
    updateQuitNote("obQuit", "obQuitNote");
    updateCostNote();
    showObStep(1);
  }
  function showObStep(n) {
    document.querySelectorAll(".ob-step").forEach((s) => s.classList.toggle("hidden", Number(s.dataset.step) !== n));
    document.querySelectorAll(".ob-steps .dot").forEach((d, i) => d.classList.toggle("active", i < n));
    const first = document.querySelector(`.ob-step[data-step="${n}"] input`);
    if (first && n > 1) setTimeout(() => first.focus({ preventScroll: true }), 50);
  }
  function updateQuitNote(inputId, noteId) {
    const r = parseLocalInput($(inputId).value);
    if (!r.ok) setNote($(noteId), r.error, "error");
    else if (r.note) setNote($(noteId), r.note, "warn");
    else setNote($(noteId), `Soit il y a ${humanDuration(Date.now() - Date.parse(r.iso))}.`);
    return r;
  }
  function updateCostNote() {
    const pr = readProfile("ob", obProduct);
    if (pr.error) { setNote($("obCostNote"), pr.error, "error"); return; }
    const d = (pr.perDay / pr.packSize) * pr.packPrice;
    setNote($("obCostNote"), `Soit ${eur(d)} par jour et ${eur(d * 365)} par an.`);
  }
  function finishOnboarding() {
    const r = parseLocalInput($("obQuit").value);
    if (!r.ok) { showObStep(1); updateQuitNote("obQuit", "obQuitNote"); return; }
    const pr = readProfile("ob", obProduct);
    if (pr.error) { showObStep(2); setNote($("obCostNote"), pr.error, "error"); return; }
    const gName = $("obGoalName").value.trim().slice(0, 60), gAmount = parseNum($("obGoalAmount"));
    const ok = update((n) => {
      Object.assign(n.profile, pr);
      n.quit = { atISO: r.iso, tz: currentTz() };
      n.reason = $("obReason").value.trim().slice(0, 140);
      if (gName && Number.isFinite(gAmount) && gAmount >= 1) n.goals.push({ id: uid(), name: gName, amount: gAmount, createdISO: new Date().toISOString() });
      const reached = reachedIds((Date.now() - Date.parse(r.iso)) / HOUR);
      n.seen = reached.slice(0, -1);
      n.createdISO = new Date().toISOString();
    }, { render: false });
    if (!ok) return;
    requestPersist();
    location.hash = "#accueil";
    route();
  }

  /* ---------- Jalons, célébrations, notifications ---------- */
  let celebrating = false, nextTimer = null;
  function checkMilestones(s) {
    const reached = reachedIds(s.hours);
    const fresh = reached.filter((id) => !state.seen.includes(id));
    scheduleNext(s);
    if (!fresh.length || celebrating || currentView === "onboarding") return;
    const m = MILESTONES.find((x) => x.id === fresh[fresh.length - 1]);
    update((n) => { n.seen = Array.from(new Set([...n.seen, ...reached])); }, { render: false });
    if (document.hidden) notify(m); else celebrate(m);
  }
  function scheduleNext(s) {
    clearTimeout(nextTimer);
    const { next } = milestonePair(s.hours);
    if (!next) return;
    const wait = (next.hours - s.hours) * HOUR + 1000;
    if (wait < 24 * HOUR) nextTimer = setTimeout(render, wait);
  }
  function celebrate(m) {
    celebrating = true;
    $("celLabel").textContent = m.kind === "info" ? `Repère · ${m.label}` : `Jalon atteint · ${m.label}`;
    $("celTitle").textContent = m.title;
    $("celBody").textContent = m.body;
    $("celSources").replaceChildren(sourceLinks(m.sources));
    $("celShare").onclick = () => shareMilestone(m);
    $("celIcon").textContent = m.label.replace(/ (minutes|heures|semaines?|mois|ans?)$/, (x) => ({ " minutes": " min", " heures": " h", " semaine": " sem", " semaines": " sem", " mois": " mois", " an": " an", " ans": " ans" })[x] || x);
    const d = openDialog("dlgCelebrate");
    vibrate([40, 60, 40, 60, 120]);
    requestAnimationFrame(() => confetti($("confetti")));
    d.addEventListener("close", () => { celebrating = false; }, { once: true });
    if (state.settings.notifications && document.hidden) notify(m);
  }
  async function notify(m) {
    if (!state.settings.notifications || !("Notification" in window) || Notification.permission !== "granted") return;
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) reg.showNotification(`Jalon atteint : ${m.label}`, { body: m.title, icon: "icon-192.png", badge: "badge-96.png", tag: m.id, data: { url: "./#health" } });
    } catch { /* notifications facultatives */ }
  }

  /* ---------- Partage d'un jalon en image ---------- */
  function wrapText(ctx, text, maxW) {
    const words = text.split(" "), lines = []; let line = "";
    for (const w of words) { const t = line ? line + " " + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
    if (line) lines.push(line);
    return lines;
  }
  async function shareMilestone(m) {
    const s = stats();
    const c = document.createElement("canvas"); c.width = 1080; c.height = 1350;
    const ctx = c.getContext("2d");
    const grd = ctx.createLinearGradient(0, 0, 1080, 1350); grd.addColorStop(0, "#252b23"); grd.addColorStop(1, "#121411");
    ctx.fillStyle = grd; ctx.fillRect(0, 0, 1080, 1350);
    ctx.strokeStyle = "#d6bd83"; ctx.lineWidth = 22; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(540, 330, 150, -Math.PI / 2, Math.PI * 1.25); ctx.stroke();
    ctx.fillStyle = "#d6bd83"; ctx.textAlign = "center";
    ctx.font = "800 64px system-ui, sans-serif"; ctx.fillText(m.label.toUpperCase(), 540, 352);
    ctx.fillStyle = "#f3f1e9"; ctx.font = "800 70px system-ui, sans-serif";
    wrapText(ctx, m.title, 900).forEach((l, i) => ctx.fillText(l, 540, 620 + i * 86));
    ctx.fillStyle = "#b1b8ab"; ctx.font = "500 40px system-ui, sans-serif";
    ctx.fillText(`${Math.floor(s.days)} ${plural(Math.floor(s.days), "jour", "jours")} sans tabac · ${eur(s.net)} économisés`, 540, 1000);
    ctx.fillStyle = "#d6bd83"; ctx.font = "700 36px system-ui, sans-serif"; ctx.fillText("CAP SANS TABAC", 540, 1240);
    const text = `${m.label} sans tabac : ${m.title.charAt(0).toLowerCase()}${m.title.slice(1)}.`;
    const blob = await new Promise((r) => c.toBlob(r, "image/png"));
    try {
      const file = blob ? new File([blob], `cap-sans-tabac-${m.id}.png`, { type: "image/png" }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], text });
      else if (navigator.share) await navigator.share({ text });
      else if (blob) downloadBlob(blob, `cap-sans-tabac-${m.id}.png`);
    } catch (err) { if (err && err.name !== "AbortError" && blob) downloadBlob(blob, `cap-sans-tabac-${m.id}.png`); }
  }
  function downloadBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = el("a", { href: url, download: name }); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  /* ---------- Envie (SOS) ---------- */
  let sosTimer = null, breathTimer = null, sosEnd = 0, sosTipIdx = 0, sosTrigger = "";
  function openSos() {
    sosTrigger = ""; sosTipIdx = Math.floor(Math.random() * SOS_TIPS.length);
    $("sosTip").textContent = SOS_TIPS[sosTipIdx];
    $("sosReason").classList.toggle("hidden", !state.reason);
    $("sosReason").textContent = state.reason ? `« ${state.reason} »` : "";
    const tb = $("sosTriggers"); tb.replaceChildren();
    TRIGGERS.forEach((t) => tb.append(el("button", { class: "chip", type: "button", "aria-pressed": "false", text: t, onclick: (e) => {
      sosTrigger = sosTrigger === t ? "" : t;
      tb.querySelectorAll(".chip").forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === sosTrigger)));
      e.currentTarget.blur();
    } })));
    sosEnd = Date.now() + 5 * MIN;
    tickSos();
    clearInterval(sosTimer); sosTimer = setInterval(tickSos, 250);
    let inhale = true;
    const cycle = () => { $("breath").classList.toggle("in", inhale); $("breathCue").textContent = inhale ? "Inspire…" : "Expire…"; inhale = !inhale; };
    cycle(); clearInterval(breathTimer); breathTimer = setInterval(cycle, 4000);
    setSosMode(false);
    openDialog("dlgSos");
  }
  function tickSos() {
    const left = Math.max(0, sosEnd - Date.now());
    $("sosTimer").textContent = `${Math.floor(left / MIN)}:${pad2(Math.floor((left % MIN) / 1000))}`;
    if (!left) { clearInterval(sosTimer); $("sosTimer").textContent = "0:00"; $("breathCue").textContent = "Cinq minutes passées. L'envie a-t-elle baissé ?"; clearInterval(breathTimer); }
  }
  function closeSos() { clearInterval(sosTimer); clearInterval(breathTimer); $("breath").classList.remove("in"); stopBubbles(); }
  function sosResisted() {
    const trig = sosTrigger;
    $("dlgSos").close();
    const ok = update((n) => { n.cravings.push({ id: uid(), atISO: new Date().toISOString(), trigger: trig }); });
    if (ok) { const c = stats().cravings; showToast(`Bravo. ${c} ${plural(c, "envie surmontée", "envies surmontées")} depuis ton arrêt.`); }
  }

  /* ---------- Écart ---------- */
  let lapseTrigger = "";
  function openLapse(preTrigger = "") {
    lapseTrigger = preTrigger;
    $("lapseCount").value = 1; $("lapseNote").value = "";
    document.querySelector('input[name="lapseMode"][value="continue"]').checked = true;
    const tb = $("lapseTriggers"); tb.replaceChildren();
    TRIGGERS.forEach((t) => tb.append(el("button", { class: "chip", type: "button", "aria-pressed": String(t === lapseTrigger), text: t, onclick: () => {
      lapseTrigger = lapseTrigger === t ? "" : t;
      tb.querySelectorAll(".chip").forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === lapseTrigger)));
    } })));
    openDialog("dlgLapse");
  }
  function submitLapse(e) {
    e.preventDefault();
    if (e.submitter && e.submitter.value !== "ok") { $("dlgLapse").close(); return; }
    const count = Math.round(parseNum($("lapseCount")));
    if (!Number.isFinite(count) || count < 1 || count > 100) { $("lapseCount").focus(); return; }
    const restart = document.querySelector('input[name="lapseMode"]:checked').value === "restart";
    const now = new Date().toISOString();
    const ok = update((n) => {
      n.lapses.push({ id: uid(), atISO: now, count, trigger: lapseTrigger, note: $("lapseNote").value.trim().slice(0, 200) });
      if (restart) { n.attempts.push({ startISO: n.quit.atISO, endISO: now }); n.quit = { atISO: now, tz: currentTz() }; n.seen = []; }
    });
    $("dlgLapse").close();
    if (ok) showToast(restart ? "Nouveau départ enregistré. Tout ce que tu as appris reste acquis." : "Écart noté. Ton parcours continue.");
  }

  /* ---------- Objectifs et substituts ---------- */
  function openGoal(goal) {
    $("goalTitle").textContent = goal ? "Modifier le projet" : "Nouveau projet";
    $("goalId").value = goal ? goal.id : "";
    $("goalName").value = goal ? goal.name : "";
    $("goalAmount").value = goal ? numStr(goal.amount) : "";
    $("goalDelete").classList.toggle("hidden", !goal);
    setNote($("goalErr"), "");
    openDialog("dlgGoal");
  }
  function submitGoal(e) {
    e.preventDefault();
    if (e.submitter && e.submitter.value !== "ok") { $("dlgGoal").close(); return; }
    const name = $("goalName").value.trim().slice(0, 60), amount = parseNum($("goalAmount")), id = $("goalId").value;
    if (!name) { setNote($("goalErr"), "Donne un nom à ton projet.", "error"); return; }
    if (!Number.isFinite(amount) || amount < 1 || amount > 1e7) { setNote($("goalErr"), "Indique un montant d'au moins 1 €.", "error"); return; }
    if (!id && state.goals.length >= LIMITS.goals) { setNote($("goalErr"), `${LIMITS.goals} projets au maximum.`, "error"); return; }
    if (update((n) => {
      const g = n.goals.find((x) => x.id === id);
      if (g) Object.assign(g, { name, amount }); else n.goals.push({ id: uid(), name, amount, createdISO: new Date().toISOString() });
    })) $("dlgGoal").close();
  }
  async function deleteGoal() {
    const id = $("goalId").value;
    $("dlgGoal").close();
    if (await confirmDialog({ title: "Supprimer ce projet ?", body: "Tes économies ne changent pas.", ok: "Supprimer", danger: true }))
      update((n) => { n.goals = n.goals.filter((g) => g.id !== id); });
  }
  function openSub() {
    $("subLabel").value = ""; $("subAmount").value = ""; $("subDate").value = localDateKey();
    $("subDate").max = localDateKey();
    setNote($("subErr"), "");
    openDialog("dlgSub");
  }
  function submitSub(e) {
    e.preventDefault();
    if (e.submitter && e.submitter.value !== "ok") { $("dlgSub").close(); return; }
    const label = $("subLabel").value.trim().slice(0, 60), amount = parseNum($("subAmount")), dateKey = $("subDate").value;
    if (!label) { setNote($("subErr"), "Indique la nature de la dépense.", "error"); return; }
    if (!Number.isFinite(amount) || amount < 0 || amount > 10000) { setNote($("subErr"), "Indique un montant entre 0 et 10 000 €.", "error"); return; }
    if (!isDateKey(dateKey) || dateKey > localDateKey()) { setNote($("subErr"), "Indique une date passée ou aujourd'hui.", "error"); return; }
    if (update((n) => { n.substitutes.push({ id: uid(), dateKey, label, amount: Math.round(amount * 100) / 100 }); })) $("dlgSub").close();
  }
  async function removeSub(id) {
    if (await confirmDialog({ title: "Retirer cette dépense ?", body: "Elle ne sera plus déduite de ton économie.", ok: "Retirer", danger: true }))
      update((n) => { n.substitutes = n.substitutes.filter((x) => x.id !== id); });
  }

  /* ---------- Sauvegarde ---------- */
  function exportData() {
    const payload = { app: "cap-sans-tabac", schema: 2, version: APP_VERSION, exportedAt: new Date().toISOString(), state };
    downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }), `cap-sans-tabac-${localDateKey()}.json`);
    update((n) => { n.settings.lastBackupISO = new Date().toISOString(); });
    showToast("Sauvegarde exportée dans tes téléchargements.");
  }
  async function importFile(file) {
    if (!file) return;
    try {
      if (file.size > 5e6) throw new Error("Fichier trop volumineux.");
      const data = JSON.parse(await file.text());
      let next;
      if (data && data.app === "cap-sans-tabac" && data.state) next = sanitize(data.state);
      else if (data && ("cigarettesPerDay" in data || "quitAt" in data)) next = migrateV1(data);
      else throw new Error("Ce fichier n'est pas une sauvegarde Cap sans tabac.");
      if (!next.quit.atISO) throw new Error("La sauvegarde ne contient pas de date d'arrêt valide.");
      const hasData = Boolean(state.quit.atISO);
      if (hasData && !(await confirmDialog({ title: "Remplacer tes données ?", body: `La sauvegarde du ${fmtDateTime(data.exportedAt || next.quit.atISO)} remplacera les données actuelles de cet appareil.`, ok: "Remplacer", danger: true }))) return;
      next.seen = reachedIds((Date.now() - Date.parse(next.quit.atISO)) / HOUR);
      if (commit(next, { render: false })) { location.hash = "#accueil"; route(); showToast("Sauvegarde restaurée."); }
    } catch (err) {
      showBanner(err instanceof SyntaxError ? "Ce fichier est illisible ou incomplet." : err.message);
    } finally { $("importFile").value = ""; }
  }

  async function restartCounter() {
    if (!(await confirmDialog({ title: "Recommencer le compteur ?", body: "Ta tentative actuelle sera archivée dans ton historique. Le compteur repartira de maintenant.", ok: "Recommencer" }))) return;
    const now = new Date().toISOString();
    if (update((n) => { n.attempts.push({ startISO: n.quit.atISO, endISO: now }); n.quit = { atISO: now, tz: currentTz() }; n.seen = []; }, { render: false })) {
      location.hash = "#accueil"; route(); showToast("Nouveau départ. Tes tentatives passées restent comptées.");
    }
  }
  async function resetAll() {
    if (!(await confirmDialog({ title: "Tout effacer ?", body: "Paramètres, journal, objectifs et tentatives seront supprimés de cet appareil. Cette action est définitive.", ok: "Tout effacer", danger: true }))) return;
    try {
      localStorage.removeItem(KEY); localStorage.removeItem(BACKUP_KEY); localStorage.removeItem(LEGACY_KEY);
    } catch { showBanner("Suppression impossible : le stockage est bloqué."); return; }
    state = defaults(); obBuilt = false; ciDraft = null; homeBody = null; healthBody = null;
    location.hash = ""; route();
  }

  async function requestPersist() {
    try { if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch { /* facultatif */ }
  }

  /* ---------- PWA : service worker, installation ---------- */
  let deferredPrompt = null;
  function setupPwa() {
    window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredPrompt = e; $("installBtn").classList.remove("hidden"); });
    $("installBtn").addEventListener("click", async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      await deferredPrompt.userChoice.catch(() => null);
      deferredPrompt = null; $("installBtn").classList.add("hidden");
    });
    window.addEventListener("appinstalled", () => { $("installBtn").classList.add("hidden"); requestPersist(); showToast("Application installée."); });
    if (!("serviceWorker" in navigator) || !window.isSecureContext) return;
    // Rechargement uniquement après une mise à jour demandée : la prise de contrôle initiale ne recharge pas la page.
    let updateRequested = false, reloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (updateRequested && !reloading) { reloading = true; location.reload(); } });
    navigator.serviceWorker.register("sw.js").then((reg) => {
      const offer = (w) => showToast("Nouvelle version disponible.", "Mettre à jour", () => { updateRequested = true; w.postMessage({ type: "SKIP_WAITING" }); }, 0);
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const w = reg.installing; if (!w) return;
        w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) offer(w); });
      });
      setInterval(() => reg.update().catch(() => {}), 6 * HOUR);
    }).catch(() => { /* hors ligne ou contexte non sécurisé */ });
  }

  /* =================== Version 2.0 : visuel, jeu, programme, statistiques =================== */
  const reduceMotion = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function vibrate(pattern) { try { const ua = navigator.userActivation; if (state.settings.vibrate && navigator.vibrate && (!ua || ua.hasBeenActive)) navigator.vibrate(pattern); } catch { /* facultatif */ } }

  /* Compteurs animés */
  function countTo(node, value, format) {
    const prev = Number(node.dataset.v);
    node.dataset.v = String(value);
    if (!Number.isFinite(prev) || prev === value || reduceMotion() || document.hidden) { node.textContent = format(value); return; }
    const start = performance.now(), dur = 800;
    const step = (t) => {
      const k = Math.min(1, (t - start) / dur), e = 1 - Math.pow(1 - k, 3);
      node.textContent = format(prev + (value - prev) * e);
      if (k < 1 && node.dataset.v === String(value)) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------- Corps illustré ---------- */
  const SHAPES = {
    skin: "M120 104C88 104 64 114 56 140L40 236C38 250 54 254 58 240L72 168L74 262C74 268 76 272 80 274L82 396C82 410 104 410 104 396L112 290H128L136 396C136 410 158 410 158 396L160 274C164 272 166 268 166 262L168 168L182 240C186 254 202 250 200 236L184 140C176 114 152 104 120 104Z",
    brain: "M95 54c0-17 11-29 25-29s25 12 25 29c0 6-3 10-8 12h-34c-5-2-8-6-8-12z",
    brainDetail: "M108 33c5 4 5 11 0 15M120 28v30M132 33c-5 4-5 11 0 15M99 50c6-3 12-3 17 1M141 50c-6-3-12-3-17 1",
    senses: "M120 70l-5 10h10zM111 86c6 5 12 5 18 0c-6 2-12 2-18 0z",
    lungL: "M113 130C98 126 82 140 80 168C78 194 86 210 101 208C110 207 113 198 113 186Z",
    lungR: "M127 130C142 126 158 140 160 168C162 194 154 210 139 208C130 207 127 198 127 186Z",
    lungDetail: "M120 106V128M120 128L111 138M120 128L129 138M104 150c-6 8-9 18-8 30M136 150c6 8 9 18 8 30",
    heart: "M128 166c4-8 18-7 18 4 0 11-18 21-18 21s-18-10-18-21c0-11 14-12 18-4z",
    vessels: ["M128 190C128 220 127 240 126 262C116 300 100 340 94 392", "M128 262C140 300 146 340 148 392", "M113 148C94 162 74 196 52 240", "M140 148C158 162 176 196 190 240"]
  };
  let bodyUid = 0;
  function buildBody(container, { interactive = false, onPick = null } = {}) {
    const id = "b" + (++bodyUid);
    const root = svg("svg", { viewBox: "20 10 200 410", role: interactive ? "group" : "img", "aria-label": "Illustration du corps et de sa récupération" });
    root.append(svg("defs", {},
      svg("linearGradient", { id: id + "skin", x1: 0, y1: 0, x2: 0, y2: 1 }, svg("stop", { offset: 0, class: "stop-a" }), svg("stop", { offset: 1, class: "stop-b" }))));
    const skin = svg("g", {}, svg("circle", { cx: 120, cy: 58, r: 36, class: "skin" }), svg("rect", { x: 106, y: 88, width: 28, height: 22, rx: 8, class: "skin" }), svg("path", { d: SHAPES.skin, class: "skin" }));
    skin.querySelectorAll(".skin").forEach((n) => n.setAttribute("fill", `url(#${id}skin)`));
    root.append(skin);
    const groups = {};
    const make = (sysId, build) => {
      const sys = SYSTEMS.find((x) => x.id === sysId);
      const g = svg("g", { class: "organ" + (interactive ? " interactive" : ""), "data-organ": sysId });
      if (interactive) {
        g.setAttribute("tabindex", "0"); g.setAttribute("role", "button"); g.setAttribute("aria-label", sys.name);
        const pick = (e) => { e.stopPropagation(); onPick && onPick(sysId); };
        g.addEventListener("click", pick);
        g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(e); } });
      }
      build(g, sys.color);
      groups[sysId] = g;
      return g;
    };
    const shape = (d, cls, color) => { const p = svg("path", { d, class: cls }); if (color) p.setAttribute("fill", color); return p; };
    root.append(make("blood", (g, c) => {
      SHAPES.vessels.forEach((d) => g.append(svg("path", { d, fill: "none", stroke: "transparent", "stroke-width": 18, "pointer-events": "stroke" })));
      SHAPES.vessels.forEach((d) => g.append(svg("path", { d, class: "vessel-base" })));
      SHAPES.vessels.forEach((d) => g.append(svg("path", { d, class: "vessel-lit lit", stroke: c })));
      SHAPES.vessels.forEach((d) => g.append(svg("path", { d, class: "flow lit-flow" })));
    }));
    root.append(make("lungs", (g, c) => {
      g.append(svg("rect", { x: 78, y: 118, width: 84, height: 94, fill: "transparent" }));
      const inner = svg("g", { class: "breathe" });
      [SHAPES.lungL, SHAPES.lungR].forEach((d) => { inner.append(shape(d, "base")); });
      [SHAPES.lungL, SHAPES.lungR].forEach((d) => { inner.append(shape(d, "lit", c)); });
      inner.append(svg("path", { d: SHAPES.lungDetail, class: "detail" }));
      [[104, 126], [136, 124], [120, 120]].forEach(([x, y], i) => { const o = svg("circle", { cx: x, cy: y, r: 2.2, class: "o2" }); o.style.animationDelay = i * 0.9 + "s"; inner.append(o); });
      g.append(inner);
    }));
    root.append(make("heart", (g, c) => {
      const inner = svg("g", { class: "beat" });
      inner.append(shape(SHAPES.heart, "base"), shape(SHAPES.heart, "lit", c));
      g.append(inner);
    }));
    root.append(make("brain", (g, c) => {
      g.append(shape(SHAPES.brain, "base"));
      const lit = shape(SHAPES.brain, "lit glow", c); g.append(lit);
      g.append(svg("path", { d: SHAPES.brainDetail, class: "detail" }));
    }));
    root.append(make("senses", (g, c) => {
      const base = shape(SHAPES.senses, "base"); base.setAttribute("stroke", "currentColor"); base.setAttribute("stroke-width", "0");
      g.append(base, shape(SHAPES.senses, "lit", c));
      g.append(svg("rect", { x: 104, y: 66, width: 32, height: 26, fill: "transparent" }));
    }));
    container.replaceChildren(root);
    let selected = null;
    return {
      update(hours) {
        for (const sys of SYSTEMS) {
          const passed = sys.stages.filter((st) => st.h <= hours).length;
          const ratio = passed / sys.stages.length;
          const g = groups[sys.id];
          g.querySelectorAll(".lit").forEach((n) => { n.style.opacity = ratio ? String(0.28 + 0.72 * ratio) : "0"; });
          g.querySelectorAll(".lit-flow").forEach((n) => { n.style.opacity = ratio ? "1" : "0"; });
          g.querySelectorAll(".o2").forEach((n) => n.classList.toggle("on", sys.id === "lungs" && ratio > 0));
          if (interactive) g.setAttribute("aria-label", `${sys.name} : ${passed} repère${passed > 1 ? "s" : ""} sur ${sys.stages.length}`);
        }
      },
      select(sysId) {
        selected = sysId;
        Object.entries(groups).forEach(([k, g]) => { g.classList.toggle("selected", k === selected); if (interactive) g.setAttribute("aria-pressed", String(k === selected)); });
      }
    };
  }
  const systemProgress = (hours) => SYSTEMS.map((sys) => ({ sys, passed: sys.stages.filter((st) => st.h <= hours).length, total: sys.stages.length }));

  function renderSysList(container, hours) {
    container.replaceChildren();
    for (const { sys, passed, total } of systemProgress(hours)) {
      const seg = el("span", { class: "seg" });
      seg.style.gridTemplateColumns = `repeat(${total}, 1fr)`;
      for (let i = 0; i < total; i++) { const b = el("span", { class: i < passed ? "on" : "" }); seg.append(b); }
      seg.style.setProperty("--c", sys.color);
      const sw = el("span", { class: "sw" }); sw.style.background = sys.color;
      container.append(el("li", {}, sw, el("span", { class: "nm", text: sys.name }), el("span", { class: "ct", text: `${passed}/${total}` }), seg));
    }
  }

  /* ---------- Progression : points, niveaux, badges, série ---------- */
  function progressCtx(s) {
    const q = s.q || 0;
    const lastLapse = state.lapses.filter((l) => Date.parse(l.atISO) >= q).reduce((m, l) => Math.max(m, Date.parse(l.atISO)), q);
    return {
      days: s.days, net: s.net, cravings: state.cravings.length, checkins: state.checkins.length,
      challenges: state.challenges.length, lessons: state.lessons.length,
      cleanDays: s.configured ? Math.max(0, (Date.now() - lastLapse) / DAY) : 0
    };
  }
  function xpOf(c) { return Math.floor(c.days) * 10 + c.cravings * 5 + c.challenges * 15 + c.lessons * 10 + c.checkins * 5; }
  function levelOf(xp) {
    let i = 0;
    LEVELS.forEach((l, k) => { if (xp >= l.xp) i = k; });
    const cur = LEVELS[i], next = LEVELS[i + 1] || null;
    return { n: i + 1, name: cur.name, xp, from: cur.xp, to: next ? next.xp : null, pct: next ? (xp - cur.xp) / (next.xp - cur.xp) : 1 };
  }
  let badgeToastLock = false;
  function checkBadges(ctx) {
    const fresh = BADGES.filter((b) => !state.badges[b.id] && b.test(ctx));
    if (!fresh.length) return;
    const now = new Date().toISOString();
    update((n) => { fresh.forEach((b) => { n.badges[b.id] = now; }); }, { render: false });
    if (badgeToastLock) return;
    vibrate([20, 40, 60]);
    showToast(fresh.length === 1 ? `Badge débloqué : ${fresh[0].name}` : `${fresh.length} badges débloqués`, "Voir", () => { location.hash = "#progres"; }, 5000);
  }
  function renderLevelBits(s) {
    const ctx = progressCtx(s), lv = levelOf(xpOf(ctx));
    $("levelChip").classList.remove("hidden");
    $("levelChipNum").textContent = String(lv.n);
    return { ctx, lv };
  }

  /* ---------- Accueil : extras ---------- */
  let homeBody = null;
  const dayIndex = (d = new Date()) => Math.floor(dateFromKey(localDateKey(d)).getTime() / DAY + 0.5);
  function todayChallenge() { const i = dayIndex() % CHALLENGES.length; return { idx: i, text: CHALLENGES[i] }; }
  function unlockedDays(s) { return s.configured ? Math.min(PROGRAM.length, Math.floor(s.days) + 1) : 1; }
  function currentLesson(s) {
    const open = unlockedDays(s);
    for (let d = 1; d <= open; d++) if (!state.lessons.includes(d)) return d;
    return open;
  }
  const MOODS = [["Très mal", -1], ["Mal", -0.5], ["Moyen", 0], ["Bien", 0.5], ["Très bien", 1]];
  function face(curve) {
    const y = 15.5 - curve * 2.5, c = 15.5 + curve * 3.5;
    return svg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" },
      svg("circle", { cx: 12, cy: 12, r: 9.5, fill: "none", stroke: "currentColor", "stroke-width": 1.8 }),
      svg("circle", { cx: 9, cy: 10, r: 1.2, fill: "currentColor" }), svg("circle", { cx: 15, cy: 10, r: 1.2, fill: "currentColor" }),
      svg("path", { d: `M8 ${y} Q12 ${c} 16 ${y}`, fill: "none", stroke: "currentColor", "stroke-width": 1.8, "stroke-linecap": "round" }));
  }
  function renderHomeExtras(s) {
    if (!homeBody) homeBody = buildBody($("bodyHome"));
    homeBody.update(s.hours);
    renderSysList($("sysListHome"), s.hours);
    countTo($("stSaved"), Math.round(s.net * 100) / 100, eur);
    countTo($("stAvoided"), s.avoided, (v) => fmtInt.format(Math.round(v)));
    countTo($("stCravings"), s.cravings, (v) => fmtInt.format(Math.round(v)));

    const { ctx, lv } = renderLevelBits(s);
    $("lvlBadge").textContent = String(lv.n);
    $("lvlName").textContent = `Niveau ${lv.n} · ${lv.name}`;
    $("lvlBar").style.width = (lv.pct * 100).toFixed(1) + "%";
    $("lvlNext").textContent = lv.to ? `${fmtInt.format(lv.xp)} points · encore ${fmtInt.format(lv.to - lv.xp)} pour le niveau ${lv.n + 1}` : `${fmtInt.format(lv.xp)} points · niveau maximal`;
    $("streakDays").textContent = fmtInt.format(Math.floor(ctx.cleanDays));

    const ch = todayChallenge(), done = state.challenges.some((c) => c.date === localDateKey());
    $("chText").textContent = ch.text;
    $("chCount").textContent = `${state.challenges.length} ${plural(state.challenges.length, "réussi", "réussis")}`;
    $("chDone").textContent = done ? "Réussi aujourd'hui" : "Défi réussi";
    $("chDone").setAttribute("aria-pressed", String(done));
    $("chDone").closest(".challenge").classList.toggle("done", done);

    const d = currentLesson(s), lesson = PROGRAM[d - 1];
    $("ltDay").textContent = `Programme · jour ${d} sur ${PROGRAM.length}${state.lessons.includes(d) ? " · lu" : ""}`;
    $("ltTitle").textContent = lesson.t;
    $("ltBody").textContent = lesson.b;

    const f = FACTS[dayIndex() % FACTS.length];
    $("factText").textContent = f.t;
    $("factSources").replaceChildren(sourceLinks(f.s));

    const today = state.checkins.find((c) => c.date === localDateKey());
    const row = $("moodRow");
    if (!row.childElementCount) {
      MOODS.forEach(([label, curve], i) => row.append(el("button", { type: "button", "data-mood": i + 1, "aria-pressed": "false", "aria-label": `Humeur : ${label}` }, face(curve), el("span", { text: label }))));
      row.addEventListener("click", (e) => { const b = e.target.closest("[data-mood]"); if (b) saveMood(Number(b.dataset.mood)); });
    }
    row.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(today ? today.mood === Number(b.dataset.mood) : false)));
  }
  function saveMood(v) {
    const key = localDateKey();
    const ok = update((n) => {
      let c = n.checkins.find((x) => x.date === key);
      if (!c) { c = { date: key, sleep: null, energy: null, breath: null, mood: null, craving: null, triggers: [], note: "" }; n.checkins.push(c); }
      c.mood = v;
    });
    if (ok) { ciDraft = null; setNote($("moodMsg"), "Noté pour aujourd'hui. Merci.", "ok"); }
  }
  function toggleChallenge() {
    const key = localDateKey(), done = state.challenges.some((c) => c.date === key);
    const ok = update((n) => {
      if (done) n.challenges = n.challenges.filter((c) => c.date !== key);
      else n.challenges.push({ date: key, idx: todayChallenge().idx });
    });
    if (ok && !done) { vibrate(30); showToast("Défi réussi : +15 points."); }
  }

  /* ---------- Santé ---------- */
  let healthBody = null, activeSystem = null;
  function renderHealthV2(s) {
    if (!healthBody) healthBody = buildBody($("bodyHealth"), { interactive: true, onPick: (id) => { activeSystem = id; renderOrganPanel(stats().hours); } });
    healthBody.update(s.hours);
    renderOrganPanel(s.hours);
    const tiles = $("visibleTiles");
    if (!tiles.childElementCount) VISIBLE_BENEFITS.forEach(([k, v]) => tiles.append(el("div", { class: "tile" }, el("strong", { text: k }), el("span", { text: v }))));
    const dl = $("diseaseList");
    if (!dl.childElementCount) DISEASES.forEach(([k, v]) => dl.append(el("li", {}, el("span", { text: k }), el("span", { text: v }))));
    const wl = $("withdrawList");
    if (!wl.childElementCount) WITHDRAWAL.forEach(([k, v]) => wl.append(el("li", {}, el("span", { text: k }), el("span", { text: v }))));
    renderLife();
    renderTimeline(s);
  }
  function renderOrganPanel(hours) {
    if (healthBody) healthBody.select(activeSystem);
    if (!activeSystem) return;
    const sys = SYSTEMS.find((x) => x.id === activeSystem), sheet = ORGAN_SHEETS[activeSystem];
    const q = quitTime();
    const stages = el("ul", { class: "stages" });
    stages.style.setProperty("--c", sys.color);
    sys.stages.forEach((st) => {
      const on = hours >= st.h;
      const when = on ? `Franchi le ${dShort(new Date(q + st.h * HOUR))}` : `Dans ${humanDuration((st.h - hours) * HOUR)}`;
      stages.append(el("li", { class: on ? "on" : "" }, el("i", { "aria-hidden": "true" }), el("span", {}, st.t, el("span", { class: "when" }, `${when} · `, sourceLinks(st.s)))));
    });
    const passed = sys.stages.filter((st) => st.h <= hours).length;
    $("organPanel").replaceChildren(
      el("p", { class: "eyebrow", text: `${passed} repère${passed > 1 ? "s" : ""} franchi${passed > 1 ? "s" : ""} sur ${sys.stages.length}` }),
      el("h3", { text: sheet.title }), stages,
      el("ul", { class: "items" }, sheet.items.map((t) => el("li", { text: t }))),
      sheet.note ? el("p", { class: "small muted", text: sheet.note }) : "");
  }
  function renderLife() {
    const box = $("lifeChart"); box.replaceChildren();
    const age = state.profile.age;
    let near = null;
    if (age) near = LIFE_GAIN.reduce((a, b) => (Math.abs(b.age - age) < Math.abs(a.age - age) ? b : a));
    LIFE_GAIN.forEach((r) => {
      const bar = el("span"); bar.style.width = (r.years / 10) * 100 + "%";
      box.append(el("div", { class: "life-row" + (near && near.age === r.age ? " me" : "") }, el("span", { text: `Arrêt vers ${r.age} ans` }), el("span", { class: "lb" }, bar), el("strong", { text: `+${r.years} ans` })));
    });
    $("lifeNote").textContent = near
      ? `Tu as indiqué ${age} ans à l'arrêt : le repère le plus proche est ${near.age} ans, soit environ ${near.years} ans de vie gagnés en moyenne. C'est une moyenne de population, pas une prévision individuelle.`
      : "Indique ton âge à l'arrêt dans les réglages pour voir ton repère. Ce sont des moyennes de population, pas des prévisions individuelles.";
    $("lifeSources").replaceChildren(sourceLinks(["doll"]));
  }

  /* ---------- Programme ---------- */
  let selDay = null;
  function renderProgram(s) {
    const open = unlockedDays(s), cur = currentLesson(s);
    if (!selDay || selDay > open) selDay = cur;
    const read = state.lessons.length;
    $("progCount").textContent = `${read} / ${PROGRAM.length} lues`;
    $("progBar").style.width = (read / PROGRAM.length) * 100 + "%";
    const grid = $("dayGrid"); grid.replaceChildren();
    PROGRAM.forEach((_, i) => {
      const d = i + 1, done = state.lessons.includes(d), isOpen = d <= open;
      const cls = ["day", isOpen ? "open" : "", done ? "done" : "", d === cur ? "today" : "", d === selDay ? "sel" : ""].join(" ");
      grid.append(el("button", { class: cls, type: "button", role: "listitem", disabled: !isOpen, "aria-label": `Jour ${d}${done ? ", lu" : ""}${isOpen ? "" : ", pas encore disponible"}`, onclick: () => { selDay = d; renderProgram(stats()); $("lessonCard").scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" }); }, text: String(d) }));
    });
    const l = PROGRAM[selDay - 1], isRead = state.lessons.includes(selDay);
    $("lsDay").textContent = `Jour ${selDay} sur ${PROGRAM.length}`;
    $("lsTitle").textContent = l.t; $("lsBody").textContent = l.b; $("lsAction").textContent = l.a;
    $("lsDone").textContent = isRead ? "Leçon lue" : "J'ai lu cette leçon";
    $("lsDone").setAttribute("aria-pressed", String(isRead));

    const counts = triggerCounts(90);
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]);
    const list = top.length ? top : ["Café", "Stress", "Après un repas"];
    $("planIntro").textContent = top.length ? "Construit à partir de tes déclencheurs les plus fréquents." : "Note tes déclencheurs pour personnaliser ce plan. En attendant, voici les plus courants.";
    $("planList").replaceChildren(...list.map((t) => el("li", {}, el("strong", { text: t }), ...(TRIGGER_PLANS[t] || TRIGGER_PLANS.Autre).map((x) => el("span", { text: x })))));

    $("chTotal").textContent = `${state.challenges.length} ${plural(state.challenges.length, "réussi", "réussis")}`;
    const hist = $("chHistory"); hist.replaceChildren();
    const ch = todayChallenge(), doneToday = state.challenges.some((c) => c.date === localDateKey());
    hist.append(el("li", {}, el("span", { text: `Aujourd'hui : ${ch.text}` }), el("button", { class: "link-btn", type: "button", text: doneToday ? "Réussi" : "Valider", onclick: toggleChallenge })));
    [...state.challenges].sort((a, b) => b.date.localeCompare(a.date)).filter((c) => c.date !== localDateKey()).slice(0, 10)
      .forEach((c) => hist.append(el("li", {}, el("span", { text: CHALLENGES[c.idx] || "Défi" }), el("span", { class: "muted small", text: dShort(dateFromKey(c.date)) }))));
  }
  function markLesson() {
    const d = selDay, isRead = state.lessons.includes(d);
    const ok = update((n) => { n.lessons = isRead ? n.lessons.filter((x) => x !== d) : [...n.lessons, d]; });
    if (ok && !isRead) { vibrate(25); showToast("Leçon lue : +10 points."); }
  }

  /* ---------- Argent : récompenses ---------- */
  const REWARD_ICONS = {
    coffee: "M5 9h11v5a5 5 0 01-5 5h-1a5 5 0 01-5-5zM16 10h2a2 2 0 010 4h-2M8 3v3M11 3v3",
    cinema: "M4 8h16v11H4zM4 12h16M8 8l2-4M14 8l2-4",
    book: "M5 4h9a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h9",
    dinner: "M7 3v8M5 3v5a2 2 0 004 0V3M7 11v10M16 3c-2 2-2 6 0 8v10",
    fuel: "M5 21V5a2 2 0 012-2h6a2 2 0 012 2v16M4 21h12M7 8h6M15 9l3 2v6a1.5 1.5 0 003 0V9l-3-3",
    shoes: "M3 16l1-6 5 1 2 3h4a5 5 0 015 4H3zM3 19h18",
    weekend: "M3 20l9-15 9 15zM9 20l3-6 3 6",
    bike: "M3 17a3 3 0 106 0a3 3 0 10-6 0M15 17a3 3 0 106 0a3 3 0 10-6 0M6 17l4-7h6l2 7M10 10L8 6H6M14 6h3",
    phone: "M7 3h10a1 1 0 011 1v16a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2",
    holiday: "M12 4a8 8 0 018 8H4a8 8 0 018-8zM12 12v8M9 20h6"
  };
  function renderRewards(s) {
    const grid = $("rewardGrid"); grid.replaceChildren();
    const net = Math.max(0, s.net);
    REWARDS.forEach((r) => {
      const n = Math.floor(net / r.price), pct = Math.min(100, (net / r.price) * 100);
      const icon = svg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, svg("path", { d: REWARD_ICONS[r.id], fill: "none", stroke: "currentColor", "stroke-width": 1.7, "stroke-linecap": "round", "stroke-linejoin": "round" }));
      const bar = el("span"); bar.style.width = pct + "%";
      const label = n >= 1 ? `${fmtInt.format(n)} × ${eur(r.price)}` : `${Math.floor(pct)} % de ${eur(r.price)}`;
      grid.append(el("div", { class: "reward" + (n >= 1 ? " ok" : "") }, icon, el("strong", { text: r.name }), el("span", { class: "rq", text: label }), el("span", { class: "rb" }, bar)));
    });
  }

  /* ---------- Progrès ---------- */
  function triggerCounts(days) {
    const since = Date.now() - days * DAY, counts = new Map();
    const add = (t) => t && counts.set(t, (counts.get(t) || 0) + 1);
    state.cravings.filter((c) => Date.parse(c.atISO) >= since).forEach((c) => add(c.trigger));
    state.lapses.filter((l) => Date.parse(l.atISO) >= since).forEach((l) => add(l.trigger));
    state.checkins.filter((c) => dateFromKey(c.date).getTime() >= since).forEach((c) => c.triggers.forEach(add));
    return counts;
  }
  function renderProgress(s) {
    const { ctx, lv } = renderLevelBits(s);
    $("lvlBigNum").textContent = String(lv.n);
    $("lvlBigName").textContent = lv.name;
    $("lvlBigXp").textContent = lv.to ? `${fmtInt.format(lv.xp)} points · ${fmtInt.format(lv.to - lv.xp)} avant le niveau ${lv.n + 1}` : `${fmtInt.format(lv.xp)} points · niveau maximal`;
    $("lvlRing").setAttribute("stroke-dasharray", `${(lv.pct * 100).toFixed(1)} 100`);

    const bg = $("badgeGrid"); bg.replaceChildren();
    const got = BADGES.filter((b) => state.badges[b.id]).length;
    $("badgeCount").textContent = `${got} / ${BADGES.length}`;
    BADGES.forEach((b) => {
      const on = Boolean(state.badges[b.id]);
      const fresh = on && Date.now() - Date.parse(state.badges[b.id]) < 60000;
      bg.append(el("div", { class: "badge" + (on ? " on" : "") + (fresh ? " fresh" : ""), role: "img", "aria-label": `${b.name} : ${b.desc}${on ? ", obtenu" : ", à débloquer"}` },
        el("span", { class: "medal", text: b.label }), el("span", { text: b.name })));
    });

    const since = Date.now() - 7 * DAY, sinceKey = localDateKey(new Date(since + DAY));
    const wkCrav = state.cravings.filter((c) => Date.parse(c.atISO) >= since).length;
    const wkLapse = state.lapses.filter((l) => Date.parse(l.atISO) >= since).reduce((a, l) => a + l.count, 0);
    const moods = state.checkins.filter((c) => c.date >= sinceKey && c.mood !== null).map((c) => c.mood);
    const wkCh = state.challenges.filter((c) => c.date >= sinceKey).length;
    const wkSaved = s.configured ? dailyCost() * Math.min(7, s.days) : 0;
    $("weekGrid").replaceChildren(...[
      [eur(wkSaved), "non dépensés en tabac"], [String(wkCrav), plural(wkCrav, "envie surmontée", "envies surmontées")],
      [String(wkLapse), plural(wkLapse, "cigarette en écart", "cigarettes en écart")], [moods.length ? fmtDec1.format(moods.reduce((a, b) => a + b, 0) / moods.length) + " / 5" : "—", "humeur moyenne"],
      [String(wkCh), plural(wkCh, "défi réussi", "défis réussis")], [String(Math.floor(ctx.cleanDays)), "jours sans écart"]
    ].map(([v, l]) => el("div", { class: "wk" }, el("b", { text: v }), el("span", { text: l }))));

    const totalC = state.cravings.length, totalL = state.lapses.length, rate = totalC + totalL ? totalC / (totalC + totalL) : 0;
    const ring = svg("svg", { viewBox: "0 0 84 84", role: "img", "aria-label": `Taux de réussite : ${Math.round(rate * 100)} %` },
      svg("circle", { cx: 42, cy: 42, r: 34, fill: "none", class: "t", "stroke-width": 9 }),
      svg("circle", { cx: 42, cy: 42, r: 34, fill: "none", class: "f", "stroke-width": 9, "stroke-linecap": "round", pathLength: 100, "stroke-dasharray": `${(rate * 100).toFixed(1)} 100`, transform: "rotate(-90 42 42)" }));
    const tx = svg("text", { x: 42, y: 49, "text-anchor": "middle" }); tx.textContent = totalC + totalL ? `${Math.round(rate * 100)} %` : "—"; ring.append(tx);
    $("successRing").replaceChildren(ring);
    $("successText").textContent = totalC + totalL ? `${totalC} ${plural(totalC, "envie surmontée", "envies surmontées")} pour ${totalL} ${plural(totalL, "écart", "écarts")}. Chaque envie traversée affaiblit l'habitude.` : "Utilise le bouton « J'ai envie de fumer » : chaque envie surmontée s'affichera ici.";

    const hours = new Array(24).fill(0);
    state.cravings.forEach((c) => hours[new Date(c.atISO).getHours()]++);
    const hMax = Math.max(1, ...hours);
    $("hourBars").replaceChildren(...hours.map((v, h) => { const b = el("span", { class: v ? "" : "zero", title: `${h} h : ${v}` }); b.style.height = Math.max(2, (v / hMax) * 100) + "%"; return b; }));
    if (!$("hourBars").nextElementSibling || !$("hourBars").nextElementSibling.classList.contains("hour-axis"))
      $("hourBars").after(el("div", { class: "hour-axis" }, el("span", { text: "0 h" }), el("span", { text: "6 h" }), el("span", { text: "12 h" }), el("span", { text: "18 h" }), el("span", { text: "23 h" })));

    const days = Array.from({ length: 7 }, () => [0, 0]);
    const wd = (d) => (new Date(d).getDay() + 6) % 7;
    state.cravings.forEach((c) => days[wd(c.atISO)][0]++);
    state.lapses.forEach((l) => days[wd(l.atISO)][1]++);
    drawPairBars($("dayBars"), days, ["L", "M", "M", "J", "V", "S", "D"]);

    const weeks = Array.from({ length: 8 }, () => [0, 0]), now = Date.now();
    state.cravings.forEach((c) => { const k = Math.floor((now - Date.parse(c.atISO)) / (7 * DAY)); if (k >= 0 && k < 8) weeks[7 - k][0]++; });
    state.lapses.forEach((l) => { const k = Math.floor((now - Date.parse(l.atISO)) / (7 * DAY)); if (k >= 0 && k < 8) weeks[7 - k][1]++; });
    drawPairBars($("weekBars"), weeks, ["S-7", "", "", "", "", "", "", "Cette sem."]);

    renderJournal(s);
  }
  function drawPairBars(box, data, labels) {
    const max = Math.max(1, ...data.flat());
    box.replaceChildren(...data.map(([w, l], i) => {
      const a = el("span", { class: "w", title: `${w} envie(s) surmontée(s)` }); a.style.height = Math.max(2, (w / max) * 100) + "%";
      const b = el("span", { class: "l", title: `${l} écart(s)` }); b.style.height = Math.max(2, (l / max) * 100) + "%";
      return el("div", { class: "col", "aria-label": `${labels[i] || ""} : ${w} envies surmontées, ${l} écarts` }, a, b);
    }));
    let axis = box.nextElementSibling;
    if (!axis || !axis.classList.contains("axis-row")) { axis = el("div", { class: "axis-row" }); box.after(axis); }
    axis.style.gridTemplateColumns = `repeat(${data.length}, minmax(0, 1fr))`;
    axis.replaceChildren(...labels.map((t) => el("span", { text: t })));
  }

  /* ---------- Confettis ---------- */
  function confetti(canvas) {
    if (reduceMotion()) return;
    const r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    canvas.width = r.width * dpr; canvas.height = r.height * dpr;
    const ctx = canvas.getContext("2d"); ctx.scale(dpr, dpr);
    const colors = ["#d6bd83", "#a8c69b", "#e8576b", "#a993e6", "#f3f1e9"];
    const parts = Array.from({ length: 140 }, () => ({ x: r.width / 2 + (Math.random() - 0.5) * 60, y: r.height * 0.25, vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 9 - 3,
      s: 4 + Math.random() * 5, c: colors[Math.floor(Math.random() * colors.length)], a: Math.random() * Math.PI, va: (Math.random() - 0.5) * 0.3 }));
    const start = performance.now();
    const frame = (t) => {
      const k = (t - start) / 2400;
      ctx.clearRect(0, 0, r.width, r.height);
      parts.forEach((p) => { p.vy += 0.22; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va;
        ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); });
      if (k < 1) requestAnimationFrame(frame); else ctx.clearRect(0, 0, r.width, r.height);
    };
    requestAnimationFrame(frame);
  }

  /* ---------- Jeu des bulles (SOS) ---------- */
  let bubbleRun = null;
  function startBubbles() {
    const cv = $("bubbleCanvas"), ctx = cv.getContext("2d");
    const W = cv.width, H = cv.height;
    let bubbles = [], pops = [], score = 0, last = performance.now(), spawn = 0, running = true;
    const colors = ["#d6bd83", "#a8c69b", "#8fb3d9", "#d99ac2"];
    $("bubbleScore").textContent = "0 bulle";
    const hit = (e) => {
      const r = cv.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        if ((x - b.x) ** 2 + (y - b.y) ** 2 <= (b.r + 14) ** 2) {
          bubbles.splice(i, 1); pops.push({ x: b.x, y: b.y, r: b.r, t: 0, c: b.c }); score++;
          $("bubbleScore").textContent = `${score} ${plural(score, "bulle", "bulles")}`;
          vibrate(8); break;
        }
      }
    };
    cv.addEventListener("pointerdown", hit);
    const frame = (t) => {
      if (!running) return;
      const dt = Math.min(50, t - last); last = t; spawn -= dt;
      if (spawn <= 0) { const r = 26 + Math.random() * 30; bubbles.push({ x: r + Math.random() * (W - 2 * r), y: H + r, r, v: 0.05 + Math.random() * 0.07, w: Math.random() * 6, c: colors[Math.floor(Math.random() * colors.length)] }); spawn = 520; }
      ctx.clearRect(0, 0, W, H);
      bubbles = bubbles.filter((b) => b.y + b.r > -10);
      bubbles.forEach((b) => {
        b.y -= b.v * dt; b.w += dt * 0.002;
        const x = b.x + Math.sin(b.w) * 10;
        const g = ctx.createRadialGradient(x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.1, x, b.y, b.r);
        g.addColorStop(0, "rgba(255,255,255,.85)"); g.addColorStop(0.35, b.c + "cc"); g.addColorStop(1, b.c + "55");
        ctx.beginPath(); ctx.arc(x, b.y, b.r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
        b.x = x - Math.sin(b.w) * 10;
      });
      pops = pops.filter((p) => p.t < 1);
      pops.forEach((p) => { p.t += dt / 300; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + p.t), 0, Math.PI * 2); ctx.strokeStyle = p.c; ctx.globalAlpha = 1 - p.t; ctx.lineWidth = 4; ctx.stroke(); ctx.globalAlpha = 1; });
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    bubbleRun = () => { running = false; cv.removeEventListener("pointerdown", hit); ctx.clearRect(0, 0, W, H); };
  }
  function stopBubbles() { if (bubbleRun) { bubbleRun(); bubbleRun = null; } }
  function setSosMode(game) {
    $("sosModeBreath").setAttribute("aria-checked", String(!game));
    $("sosModeGame").setAttribute("aria-checked", String(game));
    $("breath").classList.toggle("hidden", game);
    $("breathCue").classList.toggle("hidden", game);
    $("bubbleWrap").classList.toggle("hidden", !game);
    if (game) startBubbles(); else stopBubbles();
  }

  function bindV2() {
    $("chDone").addEventListener("click", toggleChallenge);
    $("lsDone").addEventListener("click", markLesson);
    $("sosModeBreath").addEventListener("click", () => setSosMode(false));
    $("sosModeGame").addEventListener("click", () => setSosMode(true));
  }

  /* ---------- Événements ---------- */
  function bind() {
    window.addEventListener("hashchange", route);
    $("settingsBtn").addEventListener("click", () => { location.hash = "#reglages"; });
    $("bannerClose").addEventListener("click", () => $("banner").classList.add("hidden"));
    document.addEventListener("click", (e) => {
      const go = e.target.closest("[data-go]"); if (go) { location.hash = "#" + go.dataset.go; return; }
      const close = e.target.closest("[data-close]"); if (close) close.closest("dialog").close();
    });
    document.querySelectorAll("dialog.sheet:not(.full)").forEach((d) => d.addEventListener("click", (e) => {
      if (e.target !== d) return;
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
    }));
    document.querySelectorAll("#dlgGoal form, #dlgSub form, #dlgLapse form").forEach((f) => f.setAttribute("novalidate", ""));

    // Accueil guidé
    document.querySelectorAll("[data-next]").forEach((b) => b.addEventListener("click", () => {
      const n = Number(b.dataset.next);
      if (n === 2 && !updateQuitNote("obQuit", "obQuitNote").ok) return;
      if (n === 3) { const pr = readProfile("ob", obProduct); if (pr.error) { setNote($("obCostNote"), pr.error, "error"); return; } }
      showObStep(n);
    }));
    $("obNow").addEventListener("click", () => { $("obQuit").value = toLocalInput(new Date().toISOString()); updateQuitNote("obQuit", "obQuitNote"); });
    $("obQuit").addEventListener("input", () => updateQuitNote("obQuit", "obQuitNote"));
    ["obPerDay", "obSize", "obPrice"].forEach((id) => $(id).addEventListener("input", updateCostNote));
    $("obFinish").addEventListener("click", finishOnboarding);
    $("obImport").addEventListener("click", () => $("importFile").click());

    // Aujourd'hui
    $("sosBtn").addEventListener("click", openSos);
    $("lapseBtn").addEventListener("click", () => openLapse());
    $("dlgSos").addEventListener("close", closeSos);
    $("sosDone").addEventListener("click", sosResisted);
    $("sosNextTip").addEventListener("click", () => { sosTipIdx = (sosTipIdx + 1) % SOS_TIPS.length; $("sosTip").textContent = SOS_TIPS[sosTipIdx]; });
    $("sosSmoked").addEventListener("click", () => { const t = sosTrigger; $("dlgSos").close(); openLapse(t); });
    $("lapseForm").addEventListener("submit", submitLapse);
    document.querySelectorAll("#dlgLapse [data-step]").forEach((b) => b.addEventListener("click", () => {
      const v = Math.round(parseNum($("lapseCount"))) || 1;
      $("lapseCount").value = Math.min(100, Math.max(1, v + Number(b.dataset.step)));
    }));

    // Santé
    $("tlFilters").addEventListener("click", (e) => {
      const b = e.target.closest("[data-range]"); if (!b) return;
      tlRange = b.dataset.range;
      $("tlFilters").querySelectorAll(".chip").forEach((c) => { const on = c === b; c.classList.toggle("active", on); c.setAttribute("aria-selected", String(on)); });
      render();
    });
    bindV2();

    // Argent
    $("addGoalBtn").addEventListener("click", () => openGoal(null));
    $("goalForm").addEventListener("submit", submitGoal);
    $("goalDelete").addEventListener("click", deleteGoal);
    $("addSubBtn").addEventListener("click", openSub);
    $("subForm").addEventListener("submit", submitSub);

    // Journal
    buildScales();
    $("ciSave").addEventListener("click", saveCheckin);
    $("ciNote").addEventListener("input", () => { if (ciDraft) ciDraft.note = $("ciNote").value; });

    // Réglages
    $("profileForm").addEventListener("submit", saveProfile);
    $("sQuit").addEventListener("input", () => updateQuitNote("sQuit", "sQuitNote"));
    $("sTheme").addEventListener("change", () => update((n) => { n.settings.theme = $("sTheme").value; }));
    $("sBackupRemind").addEventListener("change", () => update((n) => { n.settings.backupReminder = $("sBackupRemind").checked; }));
    $("sVibrate").addEventListener("change", () => update((n) => { n.settings.vibrate = $("sVibrate").checked; }));
    $("sNotif").addEventListener("change", async () => {
      const box = $("sNotif");
      if (box.checked) {
        if (!("Notification" in window)) { box.checked = false; showToast("Notifications non disponibles sur ce navigateur."); return; }
        const perm = await Notification.requestPermission();
        if (perm !== "granted") { box.checked = false; showToast("Autorisation refusée. Tu peux la changer dans les réglages du navigateur."); return; }
      }
      update((n) => { n.settings.notifications = box.checked; });
    });
    $("exportBtn").addEventListener("click", exportData);
    $("importBtn").addEventListener("click", () => $("importFile").click());
    $("importFile").addEventListener("change", (e) => importFile(e.target.files[0]));
    $("restartBtn").addEventListener("click", restartCounter);
    $("resetBtn").addEventListener("click", resetAll);

    // Rafraîchissement : compteur chaque seconde si visible, rendu complet toutes les 30 s et au retour au premier plan
    setInterval(() => { if (!document.hidden && currentView === "accueil") renderCounter(stats()); }, 1000);
    setInterval(() => { if (!document.hidden && !document.querySelector("dialog[open]")) render(); }, 30000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) render(); });
    window.addEventListener("storage", (e) => { if (e.key === KEY) { state = load().s; render(); } });
  }

  /* ---------- Démarrage ---------- */
  function init() {
    const res = load();
    state = res.s;
    if (res.save) commit(state, { render: false });
    if (res.msg) showBanner(res.msg);
    applyTheme();
    bind();
    setupPwa();
    route();
    const params = new URLSearchParams(location.search);
    if (params.get("action") === "sos" && state.quit.atISO) {
      history.replaceState(null, "", location.pathname + location.hash);
      openSos();
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
