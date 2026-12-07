/*
 * Cap sans tabac — moteur anatomique animé (BodyViz)
 * SVG détaillé + canvas d'effets. Chaque effet visuel suit un repère documenté :
 *   globules gris → rouges : monoxyde de carbone divisé par deux à 8 h, normal entre 12 et 48 h (TIS, NHS, OMS)
 *   cils bronchiques : reprise progressive entre 1 et 9 mois (OMS, TIS)
 *   récepteurs nicotiniques en excès : retour à la normale en 6 à 12 semaines (Cosgrove 2009)
 *   ondes du goût et de l'odorat : à partir de 48 h (TIS, NHS)
 * Aucune mesure physiologique n'est affichée : les animations sont des illustrations.
 */
"use strict";
(() => {
  const NS = "http://www.w3.org/2000/svg";
  const H_MONTH = 24 * 30.4375, H_YEAR = 24 * 365.25;
  const VB_W = 440, VB_H = 760;
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  function mk(tag, attrs = {}, ...kids) {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) n.setAttribute(k, v);
    kids.flat().forEach((c) => c && n.append(c));
    return n;
  }
  function rngFrom(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* ---------- Géométrie (repère 440 × 760) ---------- */
  const SILHOUETTE = "M220 26C238 26 250 38 251 56C252 67 249 77 245 85C243 91 241 97 243 104C256 112 279 118 304 126C323 132 334 148 339 172C345 202 351 236 357 268C363 298 371 330 376 356C380 372 385 385 384 397C383 406 377 412 372 410C369 408 368 398 366 392C363 398 360 407 356 406C352 404 354 391 355 381C355 372 352 362 348 348C340 318 330 282 322 250C316 226 311 203 305 186C302 208 300 235 294 264C288 292 282 315 283 340C284 366 291 392 292 424C293 458 287 498 281 536C276 566 274 596 271 628C268 658 265 686 266 704C267 716 275 724 273 731C270 737 255 737 248 732C244 728 245 715 245 702C245 676 241 642 238 606C235 568 231 524 227 480C225 454 223 434 220 434C217 434 215 454 213 480C209 524 205 568 202 606C199 642 195 676 195 702C195 715 196 728 192 732C185 737 170 737 167 731C165 724 173 716 174 704C175 686 172 658 169 628C166 596 164 566 159 536C153 498 147 458 148 424C149 392 156 366 157 340C158 315 152 292 146 264C140 235 138 208 135 186C129 203 124 226 118 250C110 282 100 318 92 348C88 362 85 372 85 381C86 391 88 404 84 406C80 407 77 398 74 392C72 398 71 408 68 410C63 412 57 406 56 397C55 385 60 372 64 356C69 330 77 298 83 268C89 236 95 202 101 172C106 148 117 132 136 126C161 118 184 112 197 104C199 97 197 91 195 85C191 77 188 67 189 56C190 38 202 26 220 26Z";
  const MUSCLES = ["M216 124Q186 122 152 132", "M224 124Q254 122 288 132", "M155 190Q186 214 217 207", "M285 190Q254 214 223 207", "M194 236Q220 240 246 236", "M192 266Q220 270 248 266", "M193 298Q220 302 247 298", "M184 336Q220 358 256 336", "M176 420Q184 480 182 535", "M264 420Q256 480 258 535", "M140 150Q128 176 124 214", "M300 150Q312 176 316 214", "M168 600Q176 640 178 690", "M272 600Q264 640 262 690"];
  const RIBS = ["M178 142Q220 152 262 142", "M170 158Q220 172 270 158", "M165 175Q220 191 275 175", "M163 192Q220 209 277 192", "M164 209Q220 226 276 209", "M168 226Q220 241 272 226", "M174 242Q220 254 266 242"];
  const CLAVICLES = ["M218 122Q190 116 158 126", "M222 122Q250 116 282 126"];
  const PELVIS = "M178 330C188 352 204 366 220 368C236 366 252 352 262 330C258 350 248 372 238 380C230 386 210 386 202 380C192 372 182 350 178 330Z";
  const BRAIN = "M220 30C236 30 248 40 249 53C250 61 246 65 240 66C232 67 226 66 220 64C214 66 208 67 200 66C194 65 190 61 191 53C192 40 204 30 220 30Z";
  const GYRI = ["M220 31V64", "M200 40C205 36 211 37 214 41", "M197 48C203 45 210 47 215 50", "M199 57C205 54 211 56 216 59", "M240 40C235 36 229 37 226 41", "M243 48C237 45 230 47 225 50", "M241 57C235 54 229 56 224 59", "M205 34C208 38 207 43 203 45", "M235 34C232 38 233 43 237 45", "M208 50C210 53 209 57 206 60", "M232 50C230 53 231 57 234 60"];
  const NOSE = "M220 66C219 70 217 75 215 79C216.5 81.5 218.5 82 220 81.4C221.5 82 223.5 81.5 225 79C223 75 221 70 220 66Z";
  const MOUTH = "M211 88Q220 85 229 88Q224 92 220 92Q216 92 211 88Z";
  const LUNG_R = "M212 140C196 136 176 146 166 168C156 192 154 222 158 244C160 256 172 260 186 256C198 252 208 250 213 246C215 214 215 170 212 140Z";
  const LUNG_L = "M228 140C244 136 264 146 274 168C284 192 286 222 282 244C280 256 268 260 254 256C246 254 240 252 236 250C238 236 244 226 240 214C236 206 230 204 229 196C228 176 228 156 228 140Z";
  const FISSURES = ["M213 196C196 194 180 196 162 200", "M210 168C196 190 180 220 168 252", "M232 170C248 194 262 222 274 252"];
  const DIAPHRAGM = "M154 256C174 246 200 246 220 254C240 246 266 246 286 256";
  const HEART_V = "M214 182C206 190 206 206 216 216C224 224 236 228 244 222C252 214 252 196 246 186C240 178 224 176 214 182Z";
  const HEART_RA = "M212 176C203 176 201 188 209 192C216 195 220 186 218 180Z";
  const HEART_LA = "M240 178C248 174 255 180 251 188C247 191 242 187 240 182Z";
  const CORONARY = ["M232 182C236 196 238 208 236 222", "M232 182C242 184 248 192 250 200", "M220 184C212 192 210 204 216 214", "M236 198C230 204 226 210 224 218"];
  const AORTA_ARCH = "M228 181C226 173 226 165 230 160C235 154 245 155 248 162C249.5 166 249 170 248 175";
  const PULM_TRUNK = "M222 186C220 172 214 164 206 162";
  const SVC = "M212 178L210 150";
  /* Artères : chaque chemin sert aussi de route aux globules */
  const ARTERIES = [
    { d: "M248 175C246 200 231 230 224 262L221 300L220 355", w: 4.6 },
    { d: "M220 355Q204 378 190 422Q182 480 184 552Q187 620 185 692L180 722", w: 3.3 },
    { d: "M220 355Q236 378 250 422Q258 480 256 552Q253 620 255 692L260 722", w: 3.3 },
    { d: "M190 422Q199 486 197 548", w: 1.7 }, { d: "M250 422Q241 486 243 548", w: 1.7 },
    { d: "M184 560Q176 624 174 694", w: 1.6 }, { d: "M256 560Q264 624 266 694", w: 1.6 },
    { d: "M232 158Q200 138 152 146Q130 162 118 212Q104 268 90 324Q81 355 73 386", w: 2.8 },
    { d: "M244 157Q262 138 290 146Q310 162 322 212Q336 268 350 324Q359 355 367 386", w: 2.8 },
    { d: "M118 212Q97 266 80 322Q71 354 64 382", w: 1.6 }, { d: "M322 212Q343 266 360 322Q369 354 376 382", w: 1.6 },
    { d: "M233 158L210 122L207 86", w: 2.1 }, { d: "M240 156L233 122L234 86", w: 2.1 }
  ];
  const VEINS = [
    "M212 355L212 214", "M212 355Q198 380 184 424Q176 482 178 552Q181 620 179 692", "M228 355Q242 380 256 424Q264 482 262 552Q259 620 261 692",
    "M210 152Q186 140 148 150Q126 166 112 216Q98 270 84 326Q76 356 68 388", "M230 152Q254 140 292 150Q314 166 328 216Q342 270 356 326Q364 356 372 388",
    "M206 152L203 118L202 88", "M238 152L238 118L239 88"
  ];
  const ABDOMEN = [
    { d: "M224 262C248 256 274 262 278 276C280 290 262 296 240 292C228 290 220 282 224 262Z", n: "foie" },
    { d: "M200 268C190 262 174 266 172 280C170 292 182 300 194 296C204 292 206 280 200 268Z", n: "estomac" },
    { d: "M186 306C200 298 240 298 254 306C262 322 258 344 246 350C232 356 208 356 194 350C182 344 178 322 186 306Z", n: "intestins" }
  ];
  const SPINE = Array.from({ length: 17 }, (_, i) => 128 + i * 13);

  /* Centres des organes (zoom, points d'intérêt, éclats) */
  const CENTER = { brain: [220, 48, 3.1], senses: [220, 80, 3.4], lungs: [220, 200, 2.0], heart: [230, 200, 2.7], blood: [220, 380, 1] };

  function boundedRatio(h, a, b) { return clamp01((h - a) / (b - a)); }
  /* Part des globules « rouges » : 50 % à 8 h, 85 % à 12 h, 100 % à 48 h (repères TIS, OMS, NHS) */
  function oxygenShare(h) {
    if (h <= 0) return 0;
    if (h < 8) return 0.5 * (h / 8);
    if (h < 12) return lerp(0.5, 0.85, (h - 8) / 4);
    if (h < 48) return lerp(0.85, 1, (h - 12) / 36);
    return 1;
  }

  function create(container, opts = {}) {
    const full = opts.mode === "full";
    const uid = "bv" + Math.random().toString(36).slice(2, 8);
    const rng = rngFrom(20261207);
    const root = document.createElement("div");
    root.className = "bv" + (full ? " bv-full" : " bv-compact");

    const viewport = document.createElement("div"); viewport.className = "bv-viewport";
    const zoom = document.createElement("div"); zoom.className = "bv-zoom";
    const svg = mk("svg", { viewBox: `0 0 ${VB_W} ${VB_H}`, class: "bv-svg", role: full ? "group" : "img", "aria-label": "Corps humain illustré, organes colorés selon les repères franchis" });
    const fx = document.createElement("canvas"); fx.className = "bv-fx"; fx.setAttribute("aria-hidden", "true");
    zoom.append(svg, fx); viewport.append(zoom); root.append(viewport);

    /* --- Définitions : dégradés et lueurs --- */
    const defs = mk("defs");
    const lin = (id, stops, x2 = 0, y2 = 1) => mk("linearGradient", { id: uid + id, x1: 0, y1: 0, x2, y2 }, stops.map(([o, c, a = 1]) => mk("stop", { offset: o, "stop-color": c, "stop-opacity": a })));
    const rad = (id, stops, cx = "40%", cy = "35%", r = "70%") => mk("radialGradient", { id: uid + id, cx, cy, r }, stops.map(([o, c, a = 1]) => mk("stop", { offset: o, "stop-color": c, "stop-opacity": a })));
    defs.append(
      lin("skin", [[0, "#3a4a52", 0.55], [0.45, "#1d262b", 0.72], [1, "#0f1417", 0.9]], 0.6, 1),
      lin("rim", [[0, "#e8d29a", 0.7], [0.5, "#8fa3a8", 0.25], [1, "#e8d29a", 0.5]]),
      rad("off", [[0, "#5a6470"], [1, "#2b323a"]]),
      rad("brain", [[0, "#e7dcff"], [0.45, "#b49cf0"], [1, "#6d4fc4"]]),
      rad("lung", [[0, "#ffd3cc"], [0.5, "#f29a8e"], [1, "#b8524c"]], "45%", "30%", "75%"),
      rad("heart", [[0, "#ffb2b8"], [0.4, "#e8576b"], [1, "#8e1f33"]], "35%", "30%", "75%"),
      rad("senses", [[0, "#fff1c8"], [0.6, "#e6c47c"], [1, "#a8802e"]]),
      rad("organ", [[0, "#8d7b6a", 0.5], [1, "#3a3129", 0.35]]),
      mk("filter", { id: uid + "glow", x: "-40%", y: "-40%", width: "180%", height: "180%" },
        mk("feGaussianBlur", { stdDeviation: "4", result: "b" }), mk("feMerge", {}, mk("feMergeNode", { in: "b" }), mk("feMergeNode", { in: "SourceGraphic" }))),
      mk("filter", { id: uid + "soft", x: "-10%", y: "-10%", width: "120%", height: "120%" }, mk("feGaussianBlur", { stdDeviation: "0.6" })),
      mk("clipPath", { id: uid + "clipR" }, mk("path", { d: LUNG_R })),
      mk("clipPath", { id: uid + "clipL" }, mk("path", { d: LUNG_L }))
    );
    svg.append(defs);
    const url = (id) => `url(#${uid}${id})`;

    /* --- Socle et silhouette --- */
    svg.append(mk("g", { class: "bv-base" },
      mk("ellipse", { cx: 220, cy: 740, rx: 118, ry: 13, fill: "none", stroke: "#d6bd83", "stroke-opacity": 0.35, "stroke-dasharray": "5 5" }),
      mk("ellipse", { cx: 220, cy: 740, rx: 80, ry: 8, fill: "none", stroke: "#d6bd83", "stroke-opacity": 0.2 })));
    svg.append(mk("path", { d: SILHOUETTE, fill: url("skin"), stroke: url("rim"), "stroke-width": 1.6 }));
    const detail = mk("g", { class: "bv-detail", fill: "none", "stroke-linecap": "round" });
    MUSCLES.forEach((d) => detail.append(mk("path", { d, stroke: "#c9b98f", "stroke-opacity": 0.12, "stroke-width": 0.9 })));
    const bones = mk("g", { stroke: "#d9cfb8", "stroke-opacity": 0.16, "stroke-width": 1 });
    RIBS.forEach((d) => bones.append(mk("path", { d })));
    CLAVICLES.forEach((d) => bones.append(mk("path", { d, "stroke-width": 2, "stroke-opacity": 0.22 })));
    bones.append(mk("path", { d: "M220 132V232", "stroke-width": 3, "stroke-opacity": 0.12 }));
    SPINE.forEach((y) => bones.append(mk("rect", { x: 216, y, width: 8, height: 9, rx: 2, fill: "#d9cfb8", "fill-opacity": 0.05, "stroke-opacity": 0.1 })));
    bones.append(mk("path", { d: PELVIS, fill: "#d9cfb8", "fill-opacity": 0.04 }));
    detail.append(bones);
    const belly = mk("g", { opacity: 0.55 });
    ABDOMEN.forEach((o) => belly.append(mk("path", { d: o.d, fill: url("organ"), stroke: "#8d7b6a", "stroke-opacity": 0.25, "stroke-width": 0.8 })));
    for (let i = 0; i < 6; i++) belly.append(mk("path", { d: `M${192 + i * 9} ${310 + (i % 2) * 6}q6 10 0 ${24 + (i % 3) * 4}`, fill: "none", stroke: "#8d7b6a", "stroke-opacity": 0.2, "stroke-width": 0.8 }));
    detail.append(belly);
    detail.append(mk("ellipse", { cx: 210, cy: 72, rx: 3.2, ry: 1.6, fill: "#c9b98f", "fill-opacity": 0.25 }), mk("ellipse", { cx: 230, cy: 72, rx: 3.2, ry: 1.6, fill: "#c9b98f", "fill-opacity": 0.25 }));
    svg.append(detail);

    /* --- Organes (groupes interactifs) --- */
    const groups = {};
    const organ = (id, label) => {
      const g = mk("g", { class: "organ bv-organ", "data-organ": id });
      if (full) {
        g.setAttribute("tabindex", "0"); g.setAttribute("role", "button"); g.setAttribute("aria-label", label);
        const pick = (e) => { e.stopPropagation(); api.select(id); opts.onPick && opts.onPick(id); };
        g.addEventListener("click", pick);
        g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(e); } });
      }
      groups[id] = g; return g;
    };
    const dual = (parent, d, litFill, extra = {}) => {
      const base = mk("path", { d, fill: url("off"), class: "bv-off", ...extra });
      const lit = mk("path", { d, fill: litFill, class: "bv-lit", opacity: 0, ...extra });
      parent.append(base, lit); return { base, lit };
    };

    // Réseau sanguin : veines (bleutées), artères (gris → rouge)
    const gBlood = organ("blood", "Sang et oxygène");
    gBlood.append(mk("g", { fill: "none", stroke: "transparent", "stroke-width": 16, "pointer-events": "stroke" }, ARTERIES.map((a) => mk("path", { d: a.d }))));
    const veinG = mk("g", { fill: "none", stroke: "#4c5f9e", "stroke-opacity": 0.35, "stroke-linecap": "round" }, VEINS.map((d) => mk("path", { d, "stroke-width": 1.8 })));
    const artBase = mk("g", { fill: "none", stroke: "#4a525c", "stroke-linecap": "round" });
    const artLit = mk("g", { fill: "none", stroke: "#e0384f", "stroke-linecap": "round", class: "bv-lit", opacity: 0 });
    const routePaths = [];
    ARTERIES.forEach((a) => { artBase.append(mk("path", { d: a.d, "stroke-width": a.w })); const p = mk("path", { d: a.d, "stroke-width": a.w }); artLit.append(p); routePaths.push(p); });
    gBlood.append(veinG, artBase, artLit);
    svg.append(gBlood);

    // Poumons : lobes, scissures, arbre bronchique, alvéoles
    const gLungs = organ("lungs", "Poumons et bronches");
    gLungs.append(mk("rect", { x: 150, y: 132, width: 140, height: 130, fill: "transparent" }));
    const breath = mk("g", { class: "bv-breath" });
    const lr = dual(breath, LUNG_R, url("lung")), ll = dual(breath, LUNG_L, url("lung"));
    [lr.lit, ll.lit].forEach((n) => n.setAttribute("stroke", "#ffc2b8"));
    const fiss = mk("g", { fill: "none", stroke: "#000", "stroke-opacity": 0.28, "stroke-width": 1.1 }, FISSURES.map((d) => mk("path", { d })));
    breath.append(fiss);
    const bronchi = { segs: [], tips: [] };
    const grow = (x, y, ang, len, w, depth, side) => {
      const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
      bronchi.segs.push({ x1: x, y1: y, x2, y2, w, depth, side });
      if (depth === 0) { bronchi.tips.push([x2, y2, side]); return; }
      const spread = 0.38 + rng() * 0.2;
      grow(x2, y2, ang - spread * (0.8 + rng() * 0.4), len * 0.74, w * 0.66, depth - 1, side);
      grow(x2, y2, ang + spread * (0.8 + rng() * 0.4), len * 0.74, w * 0.66, depth - 1, side);
    };
    bronchi.segs.push({ x1: 220, y1: 146, x2: 199, y2: 166, w: 4.2, depth: 6, side: "R" }, { x1: 220, y1: 146, x2: 241, y2: 166, w: 4.2, depth: 6, side: "L" });
    grow(199, 166, 2.05, 24, 3, 4, "R"); grow(199, 166, 3.1, 17, 2.4, 3, "R"); grow(203, 172, 1.62, 26, 2.6, 4, "R");
    grow(241, 166, 1.09, 24, 3, 4, "L"); grow(241, 166, 0.05, 17, 2.4, 3, "L"); grow(237, 172, 1.5, 22, 2.4, 3, "L");
    const treeR = mk("g", { "clip-path": url("clipR") }), treeL = mk("g", { "clip-path": url("clipL") });
    const treeStroke = mk("g", { fill: "none", stroke: "#e9d8c8", "stroke-linecap": "round", class: "bv-tree" });
    bronchi.segs.forEach((s) => {
      const p = mk("path", { d: `M${s.x1.toFixed(1)} ${s.y1.toFixed(1)}L${s.x2.toFixed(1)} ${s.y2.toFixed(1)}`, "stroke-width": s.w.toFixed(2) });
      (s.depth >= 6 ? treeStroke : (s.side === "R" ? treeR : treeL)).append(p);
    });
    const alv = mk("g", { class: "bv-alv" });
    bronchi.tips.forEach(([x, y, side]) => (side === "R" ? treeR : treeL).append(mk("circle", { cx: x.toFixed(1), cy: y.toFixed(1), r: 2.4, fill: "#ffcfc6", "fill-opacity": 0.7, stroke: "none" })));
    treeR.setAttribute("stroke", "#e9d8c8"); treeL.setAttribute("stroke", "#e9d8c8");
    [treeR, treeL].forEach((t) => { t.setAttribute("fill", "none"); t.setAttribute("stroke-linecap", "round"); t.setAttribute("class", "bv-tree"); });
    breath.append(treeR, treeL, treeStroke, alv);
    // Trachée et anneaux cartilagineux
    const trachea = mk("g", {}, mk("rect", { x: 215, y: 98, width: 10, height: 50, rx: 4, fill: "#d9cfb8", "fill-opacity": 0.18, stroke: "#e9d8c8", "stroke-opacity": 0.5, "stroke-width": 1 }));
    for (let y = 102; y < 146; y += 5) trachea.append(mk("path", { d: `M215.5 ${y}H224.5`, stroke: "#e9d8c8", "stroke-opacity": 0.55, "stroke-width": 1.2 }));
    gLungs.append(trachea, breath);
    const diaphragm = mk("path", { d: DIAPHRAGM, fill: "none", stroke: "#c98b7f", "stroke-opacity": 0.45, "stroke-width": 2, class: "bv-diaph" });
    gLungs.append(diaphragm);
    svg.append(gLungs);

    // Cœur anatomique
    const gHeart = organ("heart", "Cœur et circulation");
    const beat = mk("g", { class: "bv-beat" });
    beat.append(mk("path", { d: SVC, fill: "none", stroke: "#5266ad", "stroke-width": 5, "stroke-linecap": "round" }));
    beat.append(mk("path", { d: PULM_TRUNK, fill: "none", stroke: "#5f74c4", "stroke-width": 5.5, "stroke-linecap": "round" }));
    const arch = mk("path", { d: AORTA_ARCH, fill: "none", stroke: "#4a525c", "stroke-width": 6.5, "stroke-linecap": "round" });
    const archLit = mk("path", { d: AORTA_ARCH, fill: "none", stroke: "#e0384f", "stroke-width": 6.5, "stroke-linecap": "round", class: "bv-lit", opacity: 0 });
    beat.append(arch, archLit);
    const hra = dual(beat, HEART_RA, url("heart")), hla = dual(beat, HEART_LA, url("heart")), hv = dual(beat, HEART_V, url("heart"));
    [hra, hla, hv].forEach((p) => { p.lit.setAttribute("stroke", "#ffc7cc"); p.lit.setAttribute("stroke-width", "0.8"); });
    beat.append(mk("path", { d: "M228 180C230 196 232 210 236 222", fill: "none", stroke: "#000", "stroke-opacity": 0.22, "stroke-width": 1.2 }));
    const coro = mk("g", { fill: "none", stroke: "#ffe0a8", "stroke-opacity": 0.55, "stroke-width": 1.1, "stroke-linecap": "round" }, CORONARY.map((d) => mk("path", { d })));
    beat.append(coro);
    beat.append(mk("ellipse", { cx: 238, cy: 196, rx: 5, ry: 8, fill: "#fff", "fill-opacity": 0.14, transform: "rotate(-25 238 196)" }));
    gHeart.append(beat);
    svg.append(gHeart);

    // Goût et odorat
    const gSenses = organ("senses", "Goût et odorat");
    gSenses.append(mk("rect", { x: 204, y: 66, width: 32, height: 30, fill: "transparent" }));
    dual(gSenses, NOSE, url("senses")); dual(gSenses, MOUTH, url("senses"));
    gSenses.append(mk("path", { d: "M220 66V60M214 62L218 66M226 62L222 66", stroke: "#e6c47c", "stroke-opacity": 0.4, "stroke-width": 0.8, fill: "none" }));
    svg.append(gSenses);

    // Cerveau
    const gBrain = organ("brain", "Cerveau et dépendance");
    const brain = dual(gBrain, BRAIN, url("brain"));
    brain.lit.setAttribute("stroke", "#e7dcff"); brain.lit.setAttribute("stroke-width", "0.8");
    gBrain.append(mk("g", { fill: "none", stroke: "#1b1430", "stroke-opacity": 0.45, "stroke-width": 0.9, "stroke-linecap": "round" }, GYRI.map((d) => mk("path", { d }))));
    gBrain.append(mk("path", { d: "M220 64V98", stroke: "#b49cf0", "stroke-opacity": 0.3, "stroke-width": 2.4, "stroke-linecap": "round" }));
    svg.append(gBrain);

    // Points d'intérêt (grand format)
    const hotspots = mk("g", { class: "bv-hot", "pointer-events": "none" });
    if (full) Object.entries({ brain: [244, 42], senses: [231, 80], lungs: [172, 214], heart: [246, 206], blood: [190, 470] }).forEach(([id, [x, y]]) => {
      hotspots.append(mk("circle", { cx: x, cy: y, r: 3.4, class: "bv-dot", "data-for": id }));
      hotspots.append(mk("circle", { cx: x, cy: y, r: 3.4, class: "bv-ping", "data-for": id }));
    });
    svg.append(hotspots);

    /* --- Électrocardiogramme et voyage dans le temps (grand format) --- */
    let ecg = null, timeLabel = null, slider = null, todayBtn = null, resetBtn = null, previewTag = null;
    if (full) {
      resetBtn = document.createElement("button"); resetBtn.type = "button"; resetBtn.className = "bv-reset hidden"; resetBtn.textContent = "Vue complète";
      resetBtn.addEventListener("click", () => api.select(null));
      previewTag = document.createElement("div"); previewTag.className = "bv-tag hidden";
      viewport.append(resetBtn, previewTag);
      const ecgWrap = document.createElement("div"); ecgWrap.className = "bv-ecg";
      ecg = document.createElement("canvas"); ecg.setAttribute("aria-hidden", "true");
      const ecgCap = document.createElement("span"); ecgCap.textContent = "Rythme cardiaque · illustration animée, pas une mesure";
      ecgWrap.append(ecg, ecgCap); root.append(ecgWrap);
      const tw = document.createElement("div"); tw.className = "bv-time";
      const lab = document.createElement("label"); lab.textContent = "Voyage dans le temps"; lab.htmlFor = uid + "range";
      slider = document.createElement("input"); slider.type = "range"; slider.min = "0"; slider.max = "1000"; slider.value = "0"; slider.id = uid + "range"; slider.className = "bv-range";
      const row = document.createElement("div"); row.className = "bv-time-row";
      timeLabel = document.createElement("span"); timeLabel.className = "bv-time-label"; timeLabel.textContent = "Aujourd'hui";
      todayBtn = document.createElement("button"); todayBtn.type = "button"; todayBtn.className = "bv-today hidden"; todayBtn.textContent = "Revenir à aujourd'hui";
      row.append(timeLabel, todayBtn);
      const ticks = document.createElement("div"); ticks.className = "bv-ticks";
      ["Auj.", "1 mois", "1 an", "5 ans", "15 ans"].forEach((t) => { const s = document.createElement("span"); s.textContent = t; ticks.append(s); });
      tw.append(lab, slider, ticks, row); root.append(tw);
    }
    container.replaceChildren(root);

    /* --- État et mise à jour --- */
    const SYS = (typeof SYSTEMS !== "undefined") ? SYSTEMS : [];
    let realHours = 0, offset = 0, selected = null, lastPassed = null;
    const flashes = [];
    const effHours = () => realHours + offset;
    const ratioOf = (id, h) => { const s = SYS.find((x) => x.id === id); if (!s) return 0; return s.stages.filter((st) => st.h <= h).length / s.stages.length; };
    const passedOf = (id, h) => { const s = SYS.find((x) => x.id === id); return s ? s.stages.filter((st) => st.h <= h).length : 0; };
    function paint() {
      const h = effHours();
      const lit = (n, r) => { n.style.opacity = r ? String(0.3 + 0.7 * r) : "0"; };
      ["heart", "lungs", "blood", "brain", "senses"].forEach((id) => {
        const r = ratioOf(id, h);
        groups[id].querySelectorAll(".bv-lit").forEach((n) => lit(n, r));
        groups[id].classList.toggle("bv-on", r > 0);
        if (full) groups[id].setAttribute("aria-label", `${groups[id].getAttribute("aria-label").split(" :")[0]} : ${passedOf(id, h)} repère(s) franchi(s)`);
      });
      const passedNow = Object.fromEntries(["heart", "lungs", "blood", "brain", "senses"].map((id) => [id, passedOf(id, h)]));
      if (lastPassed && !offset) Object.keys(passedNow).forEach((id) => { if (passedNow[id] > lastPassed[id]) { flashes.push({ id, t: 0 }); groups[id].classList.remove("bv-flash"); groups[id].getBoundingClientRect(); groups[id].classList.add("bv-flash"); setTimeout(() => groups[id].classList.remove("bv-flash"), 1800); } });
      if (!offset) lastPassed = passedNow;
      if (reduced()) drawFrame(0, true);
    }

    /* --- Zoom --- */
    function applyZoom() {
      const z = selected && CENTER[selected] ? CENTER[selected] : null;
      if (!z || z[2] === 1) { zoom.style.transform = ""; if (resetBtn) resetBtn.classList.toggle("hidden", !selected); return; }
      const W = viewport.clientWidth, Hh = viewport.clientHeight, k = W / VB_W, s = z[2];
      let tx = W / 2 - z[0] * k * s, ty = Hh / 2 - z[1] * k * s;
      tx = Math.min(0, Math.max(W - W * s, tx)); ty = Math.min(0, Math.max(Hh - Hh * s, ty));
      zoom.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${s})`;
      if (resetBtn) resetBtn.classList.remove("hidden");
    }

    /* --- Canvas d'effets --- */
    const reduced = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let routes = null, particles = [], cilia = [], receptors = [], sparks = [];
    function buildRoutes() {
      try {
        routes = routePaths.map((p, i) => {
          const L = p.getTotalLength(); if (!L) throw new Error("not laid out");
          const pts = []; for (let s = 0; s <= L; s += 3) { const q = p.getPointAtLength(s); pts.push([q.x, q.y]); }
          return { pts, w: ARTERIES[i].w };
        });
      } catch { routes = null; return false; }
      const n = full ? 120 : 54;
      const weights = routes.map((r) => r.pts.length * (r.w > 2 ? 1.4 : 0.8)), tot = weights.reduce((a, b) => a + b, 0);
      particles = Array.from({ length: n }, (_, i) => {
        let x = rng() * tot, ri = 0; while (x > weights[ri] && ri < weights.length - 1) { x -= weights[ri]; ri++; }
        return { ri, t: rng(), v: 0.05 + rng() * 0.05, k: rng(), s: 0.75 + rng() * 0.6 };
      });
      cilia = [];
      bronchi.segs.filter((s) => s.depth >= 2).forEach((s) => {
        const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1), nx = -(s.y2 - s.y1) / len, ny = (s.x2 - s.x1) / len;
        for (let d = 3; d < len; d += full ? 3.2 : 5) {
          const t = d / len;
          [1, -1].forEach((sg) => cilia.push({ x: s.x1 + (s.x2 - s.x1) * t + nx * sg * s.w * 0.55, y: s.y1 + (s.y2 - s.y1) * t + ny * sg * s.w * 0.55, nx: nx * sg, ny: ny * sg, ph: d * 0.6 + rng() }));
        }
      });
      receptors = Array.from({ length: 34 }, (_, i) => {
        let x, y; do { x = 196 + rng() * 48; y = 33 + rng() * 30; } while (((x - 220) / 26) ** 2 + ((y - 48) / 16) ** 2 > 1);
        return { x, y, k: i / 34, ph: rng() * 6.28 };
      });
      sparks = Array.from({ length: 10 }, () => ({ a: Math.floor(rng() * 34), b: Math.floor(rng() * 34), t: rng(), v: 0.6 + rng() }));
      return true;
    }
    let beatPhase = 0, breathPhase = 0, last = 0, running = false, visible = true, raf = 0, ecgBuf = [];
    function ecgWave(ph) {
      if (ph < 0.1) return Math.sin(ph / 0.1 * Math.PI) * 0.15;
      if (ph >= 0.16 && ph < 0.26) { const q = (ph - 0.16) / 0.1; return q < 0.25 ? -0.2 * q / 0.25 : q < 0.55 ? -0.2 + 1.2 * (q - 0.25) / 0.3 : q < 0.8 ? 1 - 1.3 * (q - 0.55) / 0.25 : -0.3 + 0.3 * (q - 0.8) / 0.2; }
      if (ph >= 0.34 && ph < 0.52) return Math.sin((ph - 0.34) / 0.18 * Math.PI) * 0.26;
      return 0;
    }
    function sizeCanvas(c) {
      const r = c.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
      const zs = selected && CENTER[selected] ? CENTER[selected][2] : 1;
      const W = Math.round(r.width / zs * dpr * Math.min(zs, 2)), Hh = Math.round(r.height / zs * dpr * Math.min(zs, 2));
      if (c.width !== W || c.height !== Hh) { c.width = W; c.height = Hh; }
      return { W, H: Hh };
    }
    function drawFrame(dt, still) {
      if (!routes && !buildRoutes()) return;
      const h = effHours();
      const { W } = sizeCanvas(fx);
      const ctx = fx.getContext("2d"), k = W / VB_W;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, fx.width, fx.height); ctx.setTransform(k, 0, 0, k, 0, 0);
      const heartR = ratioOf("heart", h), lungR = ratioOf("lungs", h), brainR = ratioOf("brain", h), sensesR = ratioOf("senses", h);
      // Battement et respiration (transformations SVG)
      const period = h < 1 / 3 ? 0.72 : 0.86;
      beatPhase = (beatPhase + dt / period) % 1;
      const w = ecgWave(beatPhase), systole = Math.max(0, w);
      breathPhase += dt * 2 * Math.PI / 4.6;
      const br = (Math.sin(breathPhase) + 1) / 2;
      const amp = 0.022 + 0.03 * boundedRatio(h, 3 * H_MONTH, 9 * H_MONTH) + 0.01 * lungR;
      if (!still) {
        beat.setAttribute("transform", `translate(230 200) scale(${(1 + systole * 0.07).toFixed(4)}) translate(-230 -200)`);
        breath.setAttribute("transform", `translate(220 150) scale(${(1 + br * amp).toFixed(4)} ${(1 + br * amp * 1.15).toFixed(4)}) translate(-220 -150)`);
        diaphragm.setAttribute("transform", `translate(0 ${(br * 5).toFixed(2)})`);
      }
      // Globules : part rouge selon le monoxyde de carbone éliminé
      const ox = oxygenShare(h), speed = 0.6 + systole * 1.6;
      particles.forEach((p) => {
        const r = routes[p.ri];
        if (!still) p.t = (p.t + dt * p.v * speed * (60 / r.pts.length) * 2.2) % 1;
        const q = r.pts[Math.min(r.pts.length - 1, Math.floor(p.t * r.pts.length))];
        const red = p.k < ox;
        ctx.globalAlpha = red ? 0.95 : 0.7;
        ctx.fillStyle = red ? "#ff4d5e" : "#8a919a";
        ctx.beginPath(); ctx.ellipse(q[0], q[1], 1.7 * p.s, 1.2 * p.s, 0, 0, Math.PI * 2); ctx.fill();
        if (red && full) { ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(q[0], q[1], 3.2 * p.s, 0, Math.PI * 2); ctx.fill(); }
      });
      // Oxygène dans les alvéoles
      if (lungR > 0) bronchi.tips.forEach(([x, y], i) => {
        const tw = (Math.sin(breathPhase * 1 + i * 1.7) + 1) / 2;
        ctx.globalAlpha = 0.15 + 0.6 * tw * lungR; ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(x + Math.sin(i) * 2, y - 2 - tw * 3, 0.9, 0, Math.PI * 2); ctx.fill();
      });
      // Cils bronchiques : immobiles au départ, ondulent de plus en plus entre 1 et 9 mois
      const ci = boundedRatio(h, H_MONTH, 9 * H_MONTH), wake = h >= 24 ? 0.15 + 0.85 * ci : 0;
      ctx.lineWidth = full ? 0.55 : 0.7; ctx.lineCap = "round";
      ctx.strokeStyle = wake ? `rgba(255,${Math.round(200 + 40 * ci)},${Math.round(190 + 50 * ci)},${(0.35 + 0.55 * wake).toFixed(2)})` : "rgba(150,150,150,0.35)";
      const tnow = performance.now() / 1000;
      ctx.beginPath();
      cilia.forEach((c) => {
        const sw = wake ? Math.sin(tnow * 9 - c.ph) * 0.9 * wake : 0.35;
        const len = 2.4 + 0.8 * ci;
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x + c.nx * len - c.ny * sw * 1.4, c.y + c.ny * len + c.nx * sw * 1.4);
      });
      ctx.stroke();
      // Récepteurs nicotiniques : ceux en excès s'éteignent jusqu'à 12 semaines
      const excess = 1 - boundedRatio(h, 0, 24 * 84);
      receptors.forEach((r) => {
        const extra = r.k < excess;
        const pulse = (Math.sin(tnow * 3 + r.ph) + 1) / 2;
        ctx.globalAlpha = extra ? 0.55 + 0.45 * pulse : 0.28;
        ctx.fillStyle = extra ? "#c9b6ff" : "#ffffff";
        ctx.beginPath(); ctx.arc(r.x, r.y, extra ? 1.25 : 0.7, 0, Math.PI * 2); ctx.fill();
      });
      if (brainR > 0) {
        sparks.forEach((s) => {
          if (!still) s.t = (s.t + dt * s.v * 0.6) % 1;
          const a = receptors[s.a], b = receptors[s.b];
          ctx.globalAlpha = Math.sin(s.t * Math.PI) * 0.8 * brainR; ctx.fillStyle = "#f3ecff";
          ctx.beginPath(); ctx.arc(lerp(a.x, b.x, s.t), lerp(a.y, b.y, s.t), 0.9, 0, Math.PI * 2); ctx.fill();
        });
      }
      // Goût et odorat : ondes à partir de 48 h
      if (sensesR > 0) {
        [[220, 76, -1], [220, 89, 1]].forEach(([x, y, dir], j) => {
          for (let i = 0; i < 3; i++) {
            const ph = ((tnow * 0.55 + i / 3 + j * 0.17) % 1);
            ctx.globalAlpha = (1 - ph) * 0.7; ctx.strokeStyle = "#f3d58c"; ctx.lineWidth = 0.7;
            ctx.beginPath(); ctx.arc(x, y, 4 + ph * 16, dir < 0 ? Math.PI * 1.2 : Math.PI * 0.2, dir < 0 ? Math.PI * 1.8 : Math.PI * 0.8); ctx.stroke();
          }
        });
      }
      // Éclats lors d'un repère franchi
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i]; f.t += dt / 1.6;
        if (f.t >= 1) { flashes.splice(i, 1); continue; }
        const c = CENTER[f.id];
        ctx.globalAlpha = (1 - f.t) * 0.9; ctx.strokeStyle = "#f3e3b8"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(c[0], c[1], 10 + f.t * 60, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // Électrocardiogramme
      if (ecg) {
        const { W: EW, H: EH } = sizeCanvas(ecg);
        const e = ecg.getContext("2d");
        if (!still) { ecgBuf.push(w); if (ecgBuf.length > Math.floor(EW / 2.2)) ecgBuf.shift(); }
        else if (!ecgBuf.length) { for (let i = 0; i < Math.floor(EW / 2.2); i++) ecgBuf.push(ecgWave((i / 60) % 1)); }
        e.setTransform(1, 0, 0, 1, 0, 0); e.clearRect(0, 0, EW, EH);
        e.strokeStyle = "rgba(214,189,131,0.15)"; e.lineWidth = 1;
        for (let x = 0; x < EW; x += EH / 4) { e.beginPath(); e.moveTo(x, 0); e.lineTo(x, EH); e.stroke(); }
        const col = heartR > 0 ? "#ff5a6b" : "#9aa1a9";
        e.strokeStyle = col; e.lineWidth = 2 * (window.devicePixelRatio || 1); e.shadowColor = col; e.shadowBlur = heartR > 0 ? 10 : 0;
        e.beginPath();
        const step = EW / Math.max(1, ecgBuf.length - 1);
        ecgBuf.forEach((v, i) => { const x = i * step, y = EH * 0.64 - v * EH * 0.5; if (i) e.lineTo(x, y); else e.moveTo(x, y); });
        e.stroke(); e.shadowBlur = 0;
      }
    }
    function loop(t) {
      if (!running) return;
      const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016); last = t;
      drawFrame(dt, false);
      raf = requestAnimationFrame(loop);
    }
    function start() { if (running || reduced() || !visible || document.hidden) return; running = true; last = 0; raf = requestAnimationFrame(loop); }
    function stop() { running = false; cancelAnimationFrame(raf); }
    const io = "IntersectionObserver" in window ? new IntersectionObserver((en) => { visible = en.some((e) => e.isIntersecting); if (visible) { if (!routes) buildRoutes(); if (reduced()) drawFrame(0, true); else start(); } else stop(); }, { threshold: 0.05 }) : null;
    if (io) io.observe(viewport); else start();
    document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); else if (visible) start(); });
    window.addEventListener("resize", () => { applyZoom(); if (reduced()) drawFrame(0, true); });

    /* --- Curseur temporel --- */
    const ANCH = [0, 24, 24 * 7, H_MONTH, 3 * H_MONTH, 6 * H_MONTH, H_YEAR, 2 * H_YEAR, 5 * H_YEAR, 10 * H_YEAR, 15 * H_YEAR];
    const toHours = (v) => { const x = v / 1000 * (ANCH.length - 1), i = Math.min(ANCH.length - 2, Math.floor(x)); return lerp(ANCH[i], ANCH[i + 1], x - i); };
    const fmtD = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" });
    const human = (hh) => hh < 48 ? `${Math.round(hh)} h` : hh < 60 * 24 ? `${Math.round(hh / 24)} jours` : hh < 24 * 365.25 * 2 ? `${Math.round(hh / H_MONTH)} mois` : `${(Math.round(hh / H_YEAR * 10) / 10).toString().replace(".", ",")} ans`;
    if (slider) {
      slider.addEventListener("input", () => {
        offset = toHours(Number(slider.value));
        const on = offset > 0.5;
        timeLabel.textContent = on ? `Dans ${human(offset)} · ${fmtD.format(new Date(Date.now() + offset * 3600000)).replace(/^1 /, "1er ")}` : "Aujourd'hui";
        todayBtn.classList.toggle("hidden", !on);
        previewTag.classList.toggle("hidden", !on);
        previewTag.textContent = on ? `Aperçu : ton corps dans ${human(offset)}` : "";
        root.classList.toggle("bv-preview", on);
        paint();
        opts.onPreview && opts.onPreview(effHours(), on);
      });
      todayBtn.addEventListener("click", () => { slider.value = "0"; slider.dispatchEvent(new Event("input")); });
    }

    const api = {
      update(hours) { realHours = Math.max(0, hours || 0); paint(); },
      select(id) {
        selected = id || null;
        Object.entries(groups).forEach(([k, g]) => { g.classList.toggle("bv-sel", k === selected); if (full) g.setAttribute("aria-pressed", String(k === selected)); });
        hotspots.querySelectorAll("[data-for]").forEach((d) => d.classList.toggle("on", d.dataset.for === selected));
        if (full) applyZoom();
        if (reduced()) drawFrame(0, true);
        if (!id && opts.onPick) opts.onPick(null);
      },
      hours: () => effHours()
    };
    return api;
  }
  window.BodyViz = { create };
})();
