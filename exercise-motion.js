/*!
 * RITMO 2.2 · exercise-motion.js
 * Demonstrações animadas dos exercícios (estilo Hevy): silhueta articulada em SVG + CSS @keyframes.
 * 100% offline, ES5, sem dependências, sem GIF. Expõe: window.RITMO_MOTION
 *
 * Como funciona (para manutenção):
 *  - Cada exercício aponta para um ARQUÉTIPO biomecânico (MAP). O arquétipo descreve 2 poses
 *    (A = início/alongado, B = contração) ou um ciclo (caminhada, bicicleta, burpee) com ângulos de
 *    articulação e/ou alvos de cinemática inversa (mãos na barra, pés no chão, joelho apoiado).
 *  - O motor resolve ~20 quadros por repetição, gera @keyframes SÓ com transform (rotate/translate/scale)
 *    e injeta UMA vez por arquétipo em <style id="rm-kf">. Músculo alvo pulsa (opacity) junto com a
 *    contração; secundários ficam em tom fraco. Nada de requestAnimationFrame.
 *  - As formas do corpo ficam num sprite <defs> injetado uma vez (miniaturas usam <use>, ficam leves).
 *  - Miniatura estática (pose característica) para listas longas; animada só quando pedido.
 *
 * Cores: só variáveis CSS (motion-styles.css) -> funciona nos temas escuro e claro.
 *
 * API:
 *   RITMO_MOTION.thumb(ex, {size, animate})            -> <svg> miniatura (tile 64x64)
 *   RITMO_MOTION.thumbButton(ex, {size, animate, tact}) -> <button> com miniatura + selo play
 *   RITMO_MOTION.stageSvg(ex, {paused})                 -> <svg> do palco animado (320x200)
 *   RITMO_MOTION.stageHtml(ex, {kneeText})              -> palco completo (Movimento/Músculos, play, 0,5x/1x, tags, dica)
 *   RITMO_MOTION.bindStage(rootEl)                      -> liga os controles do palco (idempotente)
 *   RITMO_MOTION.observe(rootEl)                        -> pausa animações fora da tela (IntersectionObserver)
 *   RITMO_MOTION.resolve(ex)                            -> {key, exact, via}
 *   RITMO_MOTION.coverage(listaDeExercicios)            -> autoverificação (IDs mapeados + SVG válido)
 *   RITMO_MOTION.frame(key, t, {size, ex})              -> quadro estático de um arquétipo (QA)
 *   RITMO_MOTION.keyframesCss(key)                      -> CSS dos @keyframes de um arquétipo (teste)
 *   RITMO_MOTION.sprite() / ensureSprite()              -> sprite das formas (injetado sozinho no navegador)
 */
(function (root) {
  "use strict";

  var VERSION = "2.2.0";
  var has = Object.prototype.hasOwnProperty;
  var D2R = Math.PI / 180;

  // ------------------------------------------------------------------
  // Matemática 2D (graus; rotação positiva = horário na tela, y para baixo)
  // ------------------------------------------------------------------
  function sin(a) { return Math.sin(a * D2R); }
  function cos(a) { return Math.cos(a * D2R); }
  function atan2d(y, x) { return Math.atan2(y, x) / D2R; }
  function wrap(a) { a = a % 360; if (a > 180) a -= 360; if (a <= -180) a += 360; return a; }
  function r1(n) { return Math.round(n * 10) / 10 || 0; }
  function r2(n) { return Math.round(n * 100) / 100 || 0; }
  function num(v) { return typeof v === "number" && isFinite(v) ? v : 0; }
  function kv(v) { return typeof v === "number" && isFinite(v) ? v : 1; }
  function V(x, y) { return { x: x, y: y }; }
  function add(a, b) { return V(a.x + b.x, a.y + b.y); }
  function sub(a, b) { return V(a.x - b.x, a.y - b.y); }
  function scl(a, k) { return V(a.x * k, a.y * k); }
  function len(a) { return Math.sqrt(a.x * a.x + a.y * a.y); }
  function rot(p, a) { var c = cos(a), s = sin(a); return V(p.x * c - p.y * s, p.x * s + p.y * c); }
  function dn(a) { return V(-sin(a), cos(a)); }          // direção "para baixo" girada (membros)
  function sg(p, a, k) { return { x: p.x, y: p.y, a: a, k: k == null ? 1 : k }; }
  function wpt(s, lx, ly) { return add(V(s.x, s.y), rot(V(lx, ly * (s.k == null ? 1 : s.k)), s.a)); }
  function ext(o, p) { var r = {}, k; for (k in o) if (has.call(o, k)) r[k] = o[k]; for (k in p) if (has.call(p, k)) r[k] = p[k]; return r; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function norm(s) {
    s = String(s || "").toLowerCase();
    if (s.normalize) s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return s.replace(/\s+/g, " ").trim();
  }
  function reducedMotion() {
    try { return !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; }
  }

  // Cinemática inversa de 2 segmentos. pick(f1, f2, E) -> pontuação da solução (maior vence).
  function ik2(S, T, L1, L2, pick) {
    var dx = T.x - S.x, dy = T.y - S.y, d = Math.sqrt(dx * dx + dy * dy);
    var dmin = Math.abs(L1 - L2) + 0.05, dmax = L1 + L2 - 0.05;
    if (!(d > dmin)) d = dmin;
    if (d > dmax) d = dmax;
    var base = atan2d(-dx, dy);
    var c = (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d);
    var al = Math.acos(Math.max(-1, Math.min(1, c))) / D2R;
    var best = null, bs = -1e9;
    [base + al, base - al].forEach(function (f1) {
      var E = add(S, scl(dn(f1), L1));
      var f2 = atan2d(-(T.x - E.x), T.y - E.y);
      var sc = pick(f1, f2, E);
      if (sc > bs + 1e-6) { bs = sc; best = [f1, f2]; }
    });
    return best;
  }
  function pickArm(f1, f2) { return wrap(f1 - f2); }   // cotovelo flexiona para a frente
  function pickLeg(f1, f2) { return wrap(f2 - f1); }   // joelho flexiona para trás

  // ------------------------------------------------------------------
  // Esqueleto
  // Lateral (v "s", de frente para a direita): quadril = origem. Tronco inferior 13 + superior 14 até o ombro.
  // Braço 16 + antebraço 14 (+2,5 até a pegada). Coxa 23, perna 22, pé 9 à frente do tornozelo.
  // Parâmetros de pose: x,y (quadril), r (giro do corpo todo), tr (tronco), sp (coluna), nk (cabeça),
  //   sh/el (ombro/cotovelo, flexão +), hp/kn (quadril/joelho, flexão +), fw (pé, ângulo absoluto) ou fl (pé relativo à perna),
  //   sg (encolher ombros), aik/lik (alvos IK de mão/tornozelo). Sufixo "2" = lado de trás.
  // Frontal/costas (v "f"/"b"): sufixos L/R, sh/el = abdução +, ku/kf/kt/ks = escorço (comprimento aparente, pode ser negativo).
  // ------------------------------------------------------------------
  var ARM2 = 16.5;

  function solveSide(p, c) {
    c = c || {};
    var r = num(p.r), ftl = r + num(p.tr), ftu = ftl + num(p.sp);
    var rt = V(num(p.x), num(p.y));
    var waist = add(rt, rot(V(0, -13), ftl));
    var o = { v: "s", root: sg(rt, r), tl: sg(rt, ftl), tu: sg(waist, ftu) };
    o.hd = sg(add(waist, rot(V(0.8, -21), ftu)), ftu + num(p.nk));
    ["", "2"].forEach(function (s) {
      var far = s === "2";
      var shl = V(far ? -1.2 : 0, (far ? -14.4 : -14) - num(p.sg));
      var S = add(waist, rot(shl, ftu)), fua, ffa, t = p["aik" + s];
      if (t) {
        var rel = c["arel" + s];
        var T = rel === "tu" ? add(waist, rot(V(t[0], t[1]), ftu)) : rel === "tl" ? add(rt, rot(V(t[0], t[1]), ftl)) : V(t[0], t[1]);
        var q = ik2(S, T, 16, ARM2, pickArm);
        fua = q[0]; ffa = q[1];
      } else {
        fua = ftu - num(p["sh" + s]);
        ffa = fua - num(p["el" + s]);
      }
      var E = add(S, scl(dn(fua), 16));
      o["ua" + s] = sg(S, fua);
      o["fa" + s] = sg(E, ffa);
      o["gr" + s] = add(E, scl(dn(ffa), ARM2));
      o["shl" + s] = shl;
      var H = add(rt, rot(V(far ? -1 : 0, far ? -0.6 : 0), r)), fth, fsn, lt = p["lik" + s];
      if (lt) {
        var T2 = V(lt[0], lt[1]);
        if (c["ltoe" + s]) T2 = sub(T2, rot(V(9, 3), num(p["fw" + s])));
        var q2 = ik2(H, T2, 23, 22, pickLeg);
        fth = q2[0]; fsn = q2[1];
      } else {
        fth = r - num(p["hp" + s]);
        fsn = fth + num(p["kn" + s]);
      }
      var K = add(H, scl(dn(fth), 23)), An = add(K, scl(dn(fsn), 22));
      var fl = p["fl" + s];
      o["th" + s] = sg(H, fth);
      o["sn" + s] = sg(K, fsn);
      o["ft" + s] = sg(An, typeof fl === "number" ? fsn + fl : num(p["fw" + s]));
    });
    return o;
  }

  function solveFront(p) {
    var r = num(p.r), ftl = r + num(p.tr), ftu = ftl + num(p.sp);
    var rt = V(num(p.x), num(p.y));
    var waist = add(rt, rot(V(0, -13), ftl));
    var o = { v: "f", root: sg(rt, r), tl: sg(rt, ftl), tu: sg(waist, ftu) };
    o.hd = sg(add(waist, rot(V(0, -20.6), ftu)), ftu + num(p.nk));
    [["L", 1], ["R", -1]].forEach(function (sd) {
      var s = sd[0], g = sd[1];
      var shl = V(-10 * g, -13.6 - num(p.sg));
      var S = add(waist, rot(shl, ftu)), ku = kv(p["ku" + s]), kf = kv(p["kf" + s]), fua, ffa, t = p["aik" + s];
      if (t) {
        var q = ik2(S, V(t[0], t[1]), 16, ARM2, function (f1, f2, E) { return -g * E.x; });
        fua = q[0]; ffa = q[1]; ku = 1; kf = 1;
      } else {
        fua = ftu + g * num(p["sh" + s]);
        ffa = fua + g * num(p["el" + s]);
      }
      var E = add(S, scl(dn(fua), 16 * ku));
      o["shl" + s] = shl;
      o["ua" + s] = sg(S, fua, ku);
      o["fa" + s] = sg(E, ffa, kf);
      o["gr" + s] = add(E, scl(dn(ffa), ARM2 * kf));
      var H = add(rt, rot(V(-5.4 * g, 1.4), r)), kt = kv(p["kt" + s]), ks = kv(p["ks" + s]);
      var fth = r + g * num(p["hp" + s]), fsn = fth + g * num(p["kn" + s]);
      var K = add(H, scl(dn(fth), 23 * kt)), An = add(K, scl(dn(fsn), 22 * ks));
      o["th" + s] = sg(H, fth, kt);
      o["sn" + s] = sg(K, fsn, ks);
      o["ft" + s] = sg(An, fsn);
    });
    return o;
  }

  // ------------------------------------------------------------------
  // Formas (sprite). Todas com traço que não escala (vector-effect).
  // ------------------------------------------------------------------
  function capsule(l, w0, w1) {
    var a = w0 / 2, b = w1 / 2;
    return "M" + (-a) + ",0L" + (-b) + "," + l + "A" + b + "," + b + " 0 0 0 " + b + "," + l + "L" + a + ",0A" + a + "," + a + " 0 0 0 " + (-a) + ",0Z";
  }
  function ellPath(cx, cy, rx, ry) {
    return "M" + r2(cx - rx) + "," + cy + "A" + rx + "," + ry + " 0 1 0 " + r2(cx + rx) + "," + cy + "A" + rx + "," + ry + " 0 1 0 " + r2(cx - rx) + "," + cy + "Z";
  }
  var GEO = {
    ua: capsule(16, 6.6, 4.8),
    fa: capsule(14, 4.8, 3.6),
    hand: ellPath(0.4, 16.8, 2.2, 3),
    th: capsule(23, 10, 6.6),
    sn: "M-3.3,0C-4.9,4 -4.5,9.4 -2.7,15L-2.2,22A2.2,2.2 0 0 0 2.2,22L2.9,8C3.3,4 3.4,2 3.3,0A3.3,3.3 0 0 0 -3.3,0Z",
    ft: "M-2.8,-1.8C-4.3,-0.6 -4.3,2.6 -2.4,3L9,3C10.5,3 10.7,1.2 9.4,0.6L2.8,-2Z",
    tl: "M6,4C7.5,-2 7.4,-9 6.6,-14.6L-6,-14.6C-6.8,-10 -6.2,-6 -7.6,-2C-9.4,1.6 -7.6,6 -3,6.8C1,7.2 5,6.6 6,4Z",
    tu: "M6.4,1.6C8.6,-3 9.2,-9 7.8,-13.4C6.6,-16.6 3,-17.8 0,-17.6C-3.6,-17.4 -6.6,-15.8 -7.1,-12C-7.5,-7 -6.4,-2.6 -6,1.6Z",
    nk: "M-2,-15.6L2.8,-15.6L3.2,-21.4L-1.4,-21.4Z",
    hd: "M7.38,-7.6L9.2,-4.9L6.91,-3.74A6.3,6.3 0 1 1 7.38,-7.6Z",
    hair: "M-5.1,-4.6C-6,-10.6 -2.4,-13.2 1.6,-12.9C5.2,-12.6 7.4,-10.4 7.5,-8.4C4.6,-9.6 1.4,-9.6 -0.8,-8.2C-2,-6.2 -3.2,-4.4 -5.1,-4.6Z",
    ftl: "M-9,4C-9.6,-2 -8.4,-8 -7.8,-13.8L7.8,-13.8C8.4,-8 9.6,-2 9,4C6,6.8 -6,6.8 -9,4Z",
    ftu: "M-7.8,1.6C-8.6,-4 -10.2,-9 -11,-12.6C-11.4,-15.2 -9,-16.6 -6,-16.8L6,-16.8C9,-16.6 11.4,-15.2 11,-12.6C10.2,-9 8.6,-4 7.8,1.6Z",
    fnk: "M-2.4,-15.6L2.4,-15.6L2.2,-21L-2.2,-21Z",
    fhd: ellPath(0, -6.4, 6.2, 6.4),
    fhair: "M-6,-7.6C-6,-12.6 -2.6,-13.4 0,-13.4C2.6,-13.4 6,-12.6 6,-7.6C3.6,-10 -3.6,-10 -6,-7.6Z",
    bhair: "M-6.1,-5C-6.6,-12 -3,-13.4 0,-13.4C3,-13.4 6.6,-12 6.1,-5C3,-3.2 -3,-3.2 -6.1,-5Z",
    fth: capsule(23, 9, 6.4),
    fsn: capsule(22, 6.4, 4.2),
    ffoot: "M-2.6,-0.8L2.6,-0.8L3.2,3.6C1.6,4.6 -1.6,4.6 -3.2,3.6Z"
  };
  var SPRITE = null;
  function sprite() {
    if (SPRITE) return SPRITE;
    var s = '<svg class="rm-sprite" aria-hidden="true" focusable="false" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" xmlns="http://www.w3.org/2000/svg"><defs>';
    Object.keys(GEO).forEach(function (k) { s += '<path id="rmg-' + k + '" d="' + GEO[k] + '" vector-effect="non-scaling-stroke"/>'; });
    SPRITE = s + "</defs></svg>";
    return SPRITE;
  }
  function ensureSprite() {
    if (typeof document === "undefined" || !document.body) return false;
    if (document.getElementById("rmg-ua")) return true;
    var d = document.createElement("div");
    d.innerHTML = sprite();
    document.body.appendChild(d.firstChild);
    return true;
  }
  function U(id, cls) { return '<use href="#rmg-' + id + '" class="' + cls + '"/>'; }

  // Músculos: [região, cx, cy, rx, ry, espelhar]
  var MUS = {
    "s-tl": [["abs", 4.9, -7.6, 1.7, 5.4], ["oblique", 1.4, -8.6, 2, 4], ["lowerback", -5.2, -7.4, 1.5, 4.2], ["glute", -5, 1.6, 3.8, 4.4]],
    "s-tu": [["pec", 5.2, -10.4, 2.8, 3.8], ["abs", 5.4, -1.4, 1.5, 2.4], ["lat", -4.4, -5.8, 2.4, 5.6], ["upperback", -4.6, -12.6, 2.2, 2.6], ["trap", -2.4, -16, 2.6, 1.8]],
    "s-ua": [["delt", 0.2, 2.4, 3.6, 4], ["bicep", 1.5, 9.4, 1.7, 4.2], ["tricep", -1.6, 8.8, 1.8, 4.8]],
    "s-fa": [["forearm", 0.4, 4.6, 1.9, 4]],
    "s-th": [["quad", 2.4, 10.6, 3.1, 8.6], ["ham", -2.5, 11.4, 2.6, 8]],
    "s-sn": [["calf", -1.9, 7, 2.1, 5.4]],
    "f-tl": [["abs", 2.1, -7, 1.9, 5.6, 1], ["oblique", 6.6, -6.4, 1.7, 4.6, 1]],
    "f-tu": [["pec", 4.6, -9.8, 3.9, 3.2, 1], ["trap", 5, -15.4, 2.6, 1.2, 1], ["abs", 2.1, -0.6, 1.9, 2.2, 1]],
    "f-ua": [["delt", 0, 2.2, 3.5, 3.9], ["bicep", 0, 9.6, 1.9, 4.3]],
    "f-fa": [["forearm", 0, 4.6, 1.8, 4]],
    "f-th": [["quad", 0, 10.6, 3.5, 8.6]],
    "f-sn": [["calf", 0, 6.6, 2, 4.8]],
    "b-tl": [["lowerback", 0, -8, 2.8, 4.4], ["glute", 4.3, 1.2, 4.2, 4, 1], ["oblique", 7.2, -7, 1.2, 3.2, 1]],
    "b-tu": [["trap", 0, -12, 4.2, 5.2], ["lat", 6.4, -5.4, 2.6, 5.6, 1], ["upperback", 3.6, -9, 2.2, 2.6, 1]],
    "b-ua": [["delt", 0, 2.2, 3.5, 3.9], ["tricep", 0, 9.2, 2.2, 5]],
    "b-fa": [["forearm", 0, 4.6, 1.8, 4]],
    "b-th": [["ham", 0, 11.4, 3.4, 8.4]],
    "b-sn": [["calf", 0, 6.6, 2.6, 5.2]]
  };
  function mus(hi, lay, far, delayed) {
    var list = MUS[lay], out = "";
    if (!list) return "";
    list.forEach(function (m) {
      var cls = hi.p[m[0]] ? "rm-m rm-p" : hi.s[m[0]] ? "rm-m rm-q" : "";
      if (!cls) return;
      if (far) cls += " rm-mf";
      if (delayed && hi.p[m[0]]) cls += " rm-pd";
      var e = function (cx) { return '<ellipse class="' + cls + '" cx="' + cx + '" cy="' + m[2] + '" rx="' + m[3] + '" ry="' + m[4] + '"/>'; };
      out += e(m[1]);
      if (m[5]) out += e(-m[1]);
    });
    return out;
  }

  // Implementos presos ao corpo: [raio p/ enquadramento, svg na origem local]
  var AK = {
    plate: [9.2, '<circle r="8.6" class="rm-eq"/><circle r="2.1" class="rm-hub"/>'],
    plateS: [7, '<circle r="6.4" class="rm-eq"/><circle r="1.8" class="rm-hub"/>'],
    db: [5, '<circle r="4.6" class="rm-eq"/><circle r="1.5" class="rm-hub"/>'],
    dbl: [9.4, '<rect x="-6.4" y="-0.9" width="12.8" height="1.8" class="rm-eq"/><rect x="-9" y="-3.9" width="3.4" height="7.8" rx="1.2" class="rm-eq"/><rect x="5.6" y="-3.9" width="3.4" height="7.8" rx="1.2" class="rm-eq"/>'],
    kb: [11.5, '<path d="M-3.4,1.4C-3.6,-3.4 3.6,-3.4 3.4,1.4" class="rm-eqs" stroke-width="1.6"/><circle cy="6.6" r="5.4" class="rm-eq"/>'],
    bar: [2.4, '<circle r="2" class="rm-eq"/>'],
    hdl: [3.4, '<rect x="-1.7" y="-2.9" width="3.4" height="5.8" rx="1.5" class="rm-eq"/>'],
    rope: [6, '<path d="M-1.2,-1.4L-2.6,4.6M1.2,-1.4L2.6,4.6" class="rm-eqs" stroke-width="1.6"/><circle cx="-2.6" cy="5" r="1.3" class="rm-eq"/><circle cx="2.6" cy="5" r="1.3" class="rm-eq"/>'],
    wheel: [6, '<circle r="5.2" class="rm-eq"/><circle r="1.6" class="rm-hub"/>'],
    roll: [4, '<circle r="3.3" class="rm-pad"/>'],
    sled: [14, '<rect x="-6" y="3.4" width="20" height="3" rx="1" class="rm-fr"/>'],
    bpad: [18, '<rect x="-2.6" y="-17" width="5.2" height="34" rx="2.4" class="rm-pad"/>'],
    spad: [6, '<rect x="-5.5" y="-2.4" width="11" height="4.8" rx="2.2" class="rm-pad"/>'],
    fpad: [9, '<rect x="-2.8" y="-7.5" width="5.6" height="15" rx="2.4" class="rm-pad"/>'],
    kpad: [5, '<rect x="-2.4" y="-3.6" width="4.8" height="7.2" rx="2.2" class="rm-pad"/>'],
    plateF: [7, '<rect x="-1.6" y="-6.4" width="3.2" height="12.8" rx="1" class="rm-eq"/>']
  };

  // ------------------------------------------------------------------
  // Timeline: 0–10% segura A · 10–45% A→B (concêntrica) · 45–55% segura B · 55–100% B→A (excêntrica, mais lenta)
  // ------------------------------------------------------------------
  var T_AB = [0, 0.1, 0.14, 0.18, 0.22, 0.26, 0.3, 0.34, 0.38, 0.42, 0.45, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1];
  function ease(u) { return u * u * (3 - 2 * u); }
  function phaseAB(t) {
    if (t <= 0.1) return 0;
    if (t < 0.45) return ease((t - 0.1) / 0.35);
    if (t <= 0.55) return 1;
    return 1 - ease((t - 0.55) / 0.45);
  }
  function defOf(k) { return /^k[ufts](L|R|2)?$/.test(k) ? 1 : 0; }   // escorço = 1, ângulos/posições = 0
  function lerpPose(a, b, u) {
    var o = {}, k;
    for (k in a) if (has.call(a, k)) o[k] = a[k];
    for (k in b) if (has.call(b, k)) {
      var va = has.call(a, k) ? a[k] : (typeof b[k] === "number" ? defOf(k) : b[k]), vb = b[k];
      if (typeof va === "number" && typeof vb === "number") o[k] = va + (vb - va) * u;
      else if (va && vb && va.length === 2 && vb.length === 2) o[k] = [va[0] + (vb[0] - va[0]) * u, va[1] + (vb[1] - va[1]) * u];
      else o[k] = vb;
    }
    for (k in a) if (has.call(a, k) && !has.call(b, k) && typeof a[k] === "number") o[k] = a[k] + (defOf(k) - a[k]) * u;
    return o;
  }
  function timesOf(a) {
    var out = [], i, n;
    if (a.mode === "ab") return T_AB;
    n = a.mode === "seq" ? a.seq.length * 4 : 24;
    for (i = 0; i <= n; i++) out.push(i / n);
    return out;
  }
  function rawPose(a, t) {
    t = ((t % 1) + 1) % 1;
    if (a.fn) return a.fn(t);
    if (a.seq) {
      var n = a.seq.length, x = t * n, i = Math.floor(x);
      return lerpPose(a.seq[i % n], a.seq[(i + 1) % n], ease(x - i));
    }
    return lerpPose(a.A, a.B, phaseAB(t));
  }
  function poseAt(a, t) {
    var p = rawPose(a, t);
    if (a.alt) {
      var q = rawPose(a, t + 0.5);
      if (q.aik) p.aik2 = q.aik; else { p.sh2 = q.sh; p.el2 = q.el; }
    }
    if (a.v === "s") {
      if (!a.uniA && p.aik2 == null && p.sh2 == null) { if (p.aik) p.aik2 = p.aik; else { p.sh2 = p.sh; p.el2 = p.el; } }
      if (!a.uniL && p.lik2 == null && p.hp2 == null) {
        if (p.lik) p.lik2 = [p.lik[0] - 1.2, p.lik[1]]; else { p.hp2 = p.hp; p.kn2 = p.kn; }
        if (p.fw2 == null) p.fw2 = p.fw;
        if (p.fl2 == null) p.fl2 = p.fl;
      }
    } else {
      if (!a.uniA && p.aikR == null) {
        if (p.aikL) p.aikR = [-p.aikL[0], p.aikL[1]];
        else ["sh", "el", "ku", "kf"].forEach(function (k) { if (p[k + "R"] == null && p[k + "L"] != null) p[k + "R"] = p[k + "L"]; });
      }
      if (!a.uniL) ["hp", "kn", "kt", "ks"].forEach(function (k) { if (p[k + "R"] == null && p[k + "L"] != null) p[k + "R"] = p[k + "L"]; });
    }
    return p;
  }
  function solve(a, p) { return a.v === "s" ? solveSide(p, a) : solveFront(p); }

  // ------------------------------------------------------------------
  // Transform animado (gera @keyframes) ou estático
  // ------------------------------------------------------------------
  function T(kind, v, css) {
    if (kind === "r") return css ? "rotate(" + r1(v) + "deg)" : "rotate(" + r1(v) + ")";
    if (kind === "t") return css ? "translate(" + r2(v[0]) + "px," + r2(v[1]) + "px)" : "translate(" + r2(v[0]) + " " + r2(v[1]) + ")";
    if (kind === "tr") return T("t", v, css) + " " + T("r", v[2], css);
    if (kind === "s") return css ? "scale(1," + r2(v) + ")" : "scale(1 " + r2(v) + ")";
    if (kind === "trs") return T("tr", v, css) + (css ? " scale(" + r2(v[3]) + ",1)" : " scale(" + r2(v[3]) + " 1)");
    return "";
  }
  function unwrapList(a) {
    var out = [a[0]], i;
    for (i = 1; i < a.length; i++) out.push(out[i - 1] + wrap(a[i] - out[i - 1]));
    return out;
  }
  function same(a, b) {
    if (typeof a === "number") return Math.abs(a - b) < 0.05;
    for (var i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) >= 0.05) return false;
    return true;
  }
  function pct(t) { return (Math.round(t * 10000) / 100) + "%"; }
  function tf(ctx, key, kind, get) {
    var vals = ctx.frames.map(function (f, j) { return get(f, j); }), i;
    if (kind === "r") vals = unwrapList(vals);
    else if (kind === "tr" || kind === "trs") {
      var rs = unwrapList(vals.map(function (v) { return v[2]; }));
      vals.forEach(function (v, j) { v[2] = rs[j]; });
    }
    var attr = ' transform="' + T(kind, vals[0]) + '"', moving = false;
    for (i = 1; i < vals.length; i++) if (!same(vals[i], vals[0])) { moving = true; break; }
    if (!ctx.anim || !moving) return attr;
    var name = ctx.pre + key;
    if (!has.call(ctx.kf, name)) {
      ctx.kf[name] = "@keyframes " + name + "{" + vals.map(function (v, j) { return pct(ctx.times[j]) + "{transform:" + T(kind, v, true) + "}"; }).join("") + "}";
    }
    return ' class="rm-a" style="animation-name:' + name + '"' + attr;
  }

  // ------------------------------------------------------------------
  // Montagem
  // ------------------------------------------------------------------
  var ATT_PARENT = { gr: "fa", gr2: "fa2", grL: "faL", grR: "faR", tu: "tu", tl: "tl", th: "th", th2: "th2", sn: "sn", sn2: "sn2", ft: "ft", ft2: "ft2", thL: "thL", thR: "thR" };
  function atts(ctx, a, key, z) {
    var out = "";
    (a.at || []).forEach(function (q, i) {
      if (q[0] !== key) return;
      if ((key === "tu" || key === "tl") && (q[5] || "f") !== z) return;
      var shape = '<g transform="translate(' + num(q[2]) + " " + num(q[3]) + ')">' + AK[q[1]][1] + "</g>";
      if (typeof q[4] === "number") {
        var par = ATT_PARENT[key];
        shape = "<g" + tf(ctx, "w" + i, "r", function (f) { return q[4] - f[par].a; }) + ">" + shape + "</g>";
      }
      out += shape;
    });
    return out;
  }
  function rotTL(ctx) { return tf(ctx, "tl", "r", function (f) { return f.tl.a - f.root.a; }); }
  function rotTU(ctx) { return tf(ctx, "tu", "r", function (f) { return f.tu.a - f.tl.a; }); }

  function armS(ctx, a, s, hi) {
    var cls = s ? "rm-f" : "rm-n", far = !!s, dl = !!(a.alt && s);
    return "<g" + tf(ctx, "sg" + s, "t", function (f) { var l = f["shl" + s]; return [l.x, l.y]; }) + ">" +
      "<g" + tf(ctx, "ua" + s, "r", function (f) { return f["ua" + s].a - f.tu.a; }) + ">" +
      U("ua", cls) + mus(hi, "s-ua", far, dl) +
      '<g transform="translate(0 16)"><g' + tf(ctx, "fa" + s, "r", function (f) { return f["fa" + s].a - f["ua" + s].a; }) + ">" +
      U("fa", cls) + mus(hi, "s-fa", far, dl) + U("hand", cls) +
      '<g transform="translate(0 16.5)">' + atts(ctx, a, "gr" + s) + "</g>" +
      "</g></g></g></g>";
  }
  function legS(ctx, a, s, hi) {
    var cls = s ? "rm-f" : "rm-n", far = !!s;
    return '<g transform="translate(' + (far ? "-1 -0.6" : "0 0") + ')"><g' + tf(ctx, "th" + s, "r", function (f) { return f["th" + s].a - f.root.a; }) + ">" +
      U("th", cls) + mus(hi, "s-th", far) + atts(ctx, a, "th" + s) +
      '<g transform="translate(0 23)"><g' + tf(ctx, "sn" + s, "r", function (f) { return f["sn" + s].a - f["th" + s].a; }) + ">" +
      U("sn", cls) + mus(hi, "s-sn", far) + atts(ctx, a, "sn" + s) +
      '<g transform="translate(0 22)"><g' + tf(ctx, "ft" + s, "r", function (f) { return f["ft" + s].a - f["sn" + s].a; }) + ">" + U("ft", cls) + atts(ctx, a, "ft" + s) + "</g></g>" +
      "</g></g></g></g>";
  }
  function proxyS(ctx, a, inner, z) {
    return "<g" + rotTL(ctx) + '><g transform="translate(0 -13)"><g' + rotTU(ctx) + ">" + atts(ctx, a, "tu", z === "f" ? "x" : "b") + inner + (z === "f" ? atts(ctx, a, "tu", "f") : "") + "</g></g>" + (z === "f" ? atts(ctx, a, "tl", "f") : atts(ctx, a, "tl", "b")) + "</g>";
  }
  function torsoS(ctx, a, hi) {
    return "<g" + rotTL(ctx) + ">" + U("tl", "rm-n") + mus(hi, "s-tl") +
      '<g transform="translate(0 -13)"><g' + rotTU(ctx) + ">" + U("tu", "rm-n") + mus(hi, "s-tu") + U("nk", "rm-n") +
      '<g transform="translate(0.8 -21)"><g' + tf(ctx, "hd", "r", function (f) { return f.hd.a - f.tu.a; }) + ">" + U("hd", "rm-n") + U("hair", "rm-hair") + "</g></g>" +
      "</g></g></g>";
  }
  function buildSide(ctx, a, hi) {
    return "<g" + tf(ctx, "root", "tr", function (f) { return [f.root.x, f.root.y, f.root.a]; }) + ">" +
      legS(ctx, a, "2", hi) + proxyS(ctx, a, armS(ctx, a, "2", hi), "b") + torsoS(ctx, a, hi) +
      legS(ctx, a, "", hi) + proxyS(ctx, a, armS(ctx, a, "", hi), "f") + "</g>";
  }

  function armF(ctx, a, s, hi, back) {
    var L = back ? "b-" : "f-";
    return "<g" + tf(ctx, "sg" + s, "t", function (f) { var l = f["shl" + s]; return [l.x, l.y]; }) + ">" +
      "<g" + tf(ctx, "ua" + s, "r", function (f) { return f["ua" + s].a - f.tu.a; }) + ">" +
      "<g" + tf(ctx, "ku" + s, "s", function (f) { return f["ua" + s].k; }) + ">" + U("ua", "rm-n") + mus(hi, L + "ua") + "</g>" +
      "<g" + tf(ctx, "pu" + s, "t", function (f) { return [0, 16 * f["ua" + s].k]; }) + ">" +
      "<g" + tf(ctx, "fa" + s, "r", function (f) { return f["fa" + s].a - f["ua" + s].a; }) + ">" +
      "<g" + tf(ctx, "kf" + s, "s", function (f) { return f["fa" + s].k; }) + ">" + U("fa", "rm-n") + mus(hi, L + "fa") + U("hand", "rm-n") + "</g>" +
      "<g" + tf(ctx, "pf" + s, "t", function (f) { return [0, ARM2 * f["fa" + s].k]; }) + ">" + atts(ctx, a, "gr" + s) + "</g>" +
      "</g></g></g></g>";
  }
  function legF(ctx, a, s, hi, back) {
    var g = s === "L" ? 1 : -1, L = back ? "b-" : "f-";
    return '<g transform="translate(' + (-5.4 * g) + ' 1.4)"><g' + tf(ctx, "th" + s, "r", function (f) { return f["th" + s].a - f.root.a; }) + ">" +
      "<g" + tf(ctx, "kt" + s, "s", function (f) { return f["th" + s].k; }) + ">" + U("fth", "rm-n") + mus(hi, L + "th") + "</g>" +
      "<g" + tf(ctx, "pt" + s, "t", function (f) { return [0, 23 * f["th" + s].k]; }) + ">" +
      "<g" + tf(ctx, "sn" + s, "r", function (f) { return f["sn" + s].a - f["th" + s].a; }) + ">" +
      "<g" + tf(ctx, "ks" + s, "s", function (f) { return f["sn" + s].k; }) + ">" + U("fsn", "rm-n") + mus(hi, L + "sn") + "</g>" +
      "<g" + tf(ctx, "ps" + s, "t", function (f) { return [0, 22 * f["sn" + s].k]; }) + ">" + U("ffoot", "rm-n") + "</g>" +
      "</g></g>" + atts(ctx, a, "th" + s) + "</g></g>";
  }
  // Vista de costas: braços atrás do tronco (à frente do peito ficam escondidos, como na realidade).
  // a.lf (pernas à frente): sentado com joelhos para cima (rotação russa) -> pernas e braços depois do tronco.
  function buildFront(ctx, a, hi, back) {
    var L = back ? "b-" : "f-";
    var legs = legF(ctx, a, "L", hi, back) + legF(ctx, a, "R", hi, back);
    var arms = armF(ctx, a, "L", hi, back) + armF(ctx, a, "R", hi, back);
    var torso = "<g" + rotTL(ctx) + ">" + U("ftl", "rm-n") + mus(hi, L + "tl") +
      '<g transform="translate(0 -13)"><g' + rotTU(ctx) + ">" + (back ? arms : "") + U("ftu", "rm-n") + mus(hi, L + "tu") + U("fnk", "rm-n") +
      '<g transform="translate(0 -20.6)"><g' + tf(ctx, "hd", "r", function (f) { return f.hd.a - f.tu.a; }) + ">" + U("fhd", "rm-n") + U(back ? "bhair" : "fhair", "rm-hair") + "</g></g>" +
      (!back && !a.lf ? arms : "") + atts(ctx, a, "tu", "f") +
      "</g></g>" + atts(ctx, a, "tl", "f") + "</g>";
    var after = a.lf ? legs + "<g" + rotTL(ctx) + '><g transform="translate(0 -13)"><g' + rotTU(ctx) + ">" + arms + "</g></g></g>" : "";
    return "<g" + tf(ctx, "root", "tr", function (f) { return [f.root.x, f.root.y, f.root.a]; }) + ">" +
      (a.lf ? "" : legs) + torso + after + "</g>";
  }

  function trackPt(f, k) {
    var m = /^(kn|sh|el|ft|toe)(2|L|R)?$/.exec(k), s;
    if (k === "root") return V(f.root.x, f.root.y);
    if (k === "hd") return f.v === "s" ? wpt(f.hd, 1.2, -6.4) : wpt(f.hd, 0, -6.4);
    if (m) {
      s = m[2] || (f.v === "s" ? "" : "L");
      if (m[1] === "kn") return V(f["sn" + s].x, f["sn" + s].y);
      if (m[1] === "sh") return V(f["ua" + s].x, f["ua" + s].y);
      if (m[1] === "el") return V(f["fa" + s].x, f["fa" + s].y);
      if (m[1] === "ft") return V(f["ft" + s].x, f["ft" + s].y);
      return wpt(f["ft" + s], 9, 3);
    }
    var p = f[k];
    return p && typeof p.x === "number" ? V(p.x, p.y) : V(f.root.x, f.root.y);
  }

  function cables(ctx, a) {
    var out = "";
    (a.cab || []).forEach(function (c, i) {
      var from = V(c[0], c[1]), thick = c[3];
      out += "<g" + tf(ctx, "cb" + i, "trs", function (f) {
        var d = sub(trackPt(f, c[2]), from);
        return [from.x, from.y, atan2d(d.y, d.x), Math.max(0.01, len(d) + (thick ? 3 : 0))];
      }) + '><line x2="1" class="' + (thick ? "rm-lm" : "rm-cab") + '"' + (thick ? ' stroke-width="' + thick + '"' : "") + "/></g>";
    });
    return out;
  }

  function props(list) {
    return (list || []).map(function (q) {
      var cls = q[6] === "pad" ? "rm-pad" : "rm-fr";
      switch (q[0]) {
        case "R": return '<rect class="' + cls + '" x="' + r2(-q[3] / 2) + '" y="' + r2(-q[4] / 2) + '" width="' + r2(q[3]) + '" height="' + r2(q[4]) + '" rx="' + r2(Math.min(2.2, q[3] / 2, q[4] / 2)) + '" transform="translate(' + r2(q[1]) + " " + r2(q[2]) + ") rotate(" + r1(q[5] || 0) + ')"/>';
        case "l": return '<line class="rm-frl" x1="' + r2(q[1]) + '" y1="' + r2(q[2]) + '" x2="' + r2(q[3]) + '" y2="' + r2(q[4]) + '" stroke-width="' + (q[5] || 2) + '"/>';
        case "c": return '<circle class="rm-fr" cx="' + r2(q[1]) + '" cy="' + r2(q[2]) + '" r="' + r2(q[3]) + '"/>';
        case "p": return '<circle class="rm-fr" cx="' + r2(q[1]) + '" cy="' + r2(q[2]) + '" r="' + (q[3] || 2.6) + '"/><circle class="rm-hubf" cx="' + r2(q[1]) + '" cy="' + r2(q[2]) + '" r="0.9"/>';
        default: return "";
      }
    }).join("");
  }
  function propPts(list, add) {
    (list || []).forEach(function (q) {
      if (q[0] === "R") { var h = Math.max(q[3], q[4]) / 2; add(q[1] - h, q[2] - h); add(q[1] + h, q[2] + h); }
      else if (q[0] === "l") { add(q[1], q[2]); add(q[3], q[4]); }
      else if (q[0] === "c" || q[0] === "p") { var rr = q[3] || 2.6; add(q[1] - rr, q[2] - rr); add(q[1] + rr, q[2] + rr); }
    });
  }

  function guide(ctx, a) {
    if (!a.tk || a.iso) return "";
    var pts = [], i;
    ctx.times.forEach(function (t, j) {
      if (a.mode !== "ab" || (t >= 0.1 - 1e-6 && t <= 0.45 + 1e-6)) pts.push(trackPt(ctx.frames[j], a.tk));
    });
    var L = 0;
    for (i = 1; i < pts.length; i++) L += len(sub(pts[i], pts[i - 1]));
    if (L < 6) return "";
    var closed = a.mode !== "ab";
    if (!closed && a.go !== 0) {
      var ch = sub(pts[pts.length - 1], pts[0]), cl = len(ch) || 1, nrm = V(-ch.y / cl, ch.x / cl);
      var mid = pts[Math.floor(pts.length / 2)], c0 = trackPt(ctx.frames[0], "root");
      if (len(sub(add(mid, nrm), c0)) < len(sub(sub(mid, nrm), c0))) nrm = scl(nrm, -1);
      var off = a.go || 7;
      pts = pts.map(function (p) { return add(p, scl(nrm, off)); });
    }
    var d = "M" + pts.map(function (p) { return r2(p.x) + "," + r2(p.y); }).join("L");
    var ai = closed ? Math.floor(pts.length * 0.35) : pts.length - 1;
    var pe = pts[ai], pb = pts[Math.max(0, ai - 1)], dir = sub(pe, pb), dl = len(dir) || 1;
    dir = scl(dir, 1 / dl);
    var w1 = add(pe, scl(rot(dir, 152), 4.2)), w2 = add(pe, scl(rot(dir, -152), 4.2));
    return '<g class="rm-guide" aria-hidden="true"><path class="rm-gl" d="' + d + '"/><path class="rm-ga" d="M' + r2(w1.x) + "," + r2(w1.y) + "L" + r2(pe.x) + "," + r2(pe.y) + "L" + r2(w2.x) + "," + r2(w2.y) + '"/></g>';
  }

  var ROPE_D = "M0,0C17,8 20,46 2,52C-12,50 -11,14 0,0";
  function overlays(ctx, a) {
    var out = "";
    if (a.rope) {
      out += "<g" + tf(ctx, "rope", "tr", function (f, j) { var g = trackPt(f, "gr"); return [g.x, g.y, 180 + 360 * ctx.times[j]]; }) + '><path class="rm-rope" d="' + ROPE_D + '"/></g>';
    }
    return out;
  }

  function bbox(ctx, a, opt) {
    var b = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
    function addp(x, y) { if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y; }
    function P(p, r) { r = r || 0; addp(p.x - r, p.y - r); addp(p.x + r, p.y + r); }
    ctx.frames.forEach(function (f) {
      P(f.root, 1); P(f.tu, 1);
      if (f.v === "s") {
        P(wpt(f.tl, -8.4, 1.6)); P(wpt(f.tl, 6.6, 4)); P(wpt(f.tl, -3, 7)); P(wpt(f.tu, 8.8, -9)); P(wpt(f.tu, -7.2, -12)); P(wpt(f.tu, 0, -17.6));
        P(wpt(f.hd, 1.2, -6.4), 7.6);
        ["", "2"].forEach(function (s) {
          P(f["ua" + s], 3.4); P(f["fa" + s], 2.6); P(f["gr" + s], 3.2); P(f["th" + s], 5); P(f["sn" + s], 3.6); P(f["ft" + s], 3);
          P(wpt(f["ft" + s], 10, 3)); P(wpt(f["ft" + s], -3.8, 3));
        });
      } else {
        P(wpt(f.tl, -9.4, 4)); P(wpt(f.tl, 9.4, 4)); P(wpt(f.tu, -11.4, -14)); P(wpt(f.tu, 11.4, -14));
        P(wpt(f.hd, 0, -6.4), 7.2);
        ["L", "R"].forEach(function (s) {
          P(f["ua" + s], 3.4); P(f["fa" + s], 2.6); P(f["gr" + s], 3.2); P(f["th" + s], 4.6); P(f["sn" + s], 3.4); P(f["ft" + s], 1); P(add(f["ft" + s], V(0, 4.6)), 3);
        });
      }
      (a.at || []).forEach(function (q) {
        var k = q[0], c;
        if (/^gr/.test(k)) c = f[k];
        else { var s = f[ATT_PARENT[k]]; c = wpt(s, num(q[2]), num(q[3])); }
        if (c) P(c, AK[q[1]][0] + Math.abs(num(q[2])) + Math.abs(num(q[3])) * (/^gr/.test(k) ? 1 : 0));
      });
      if (a.rope) { var g = trackPt(f, "gr"); P(g, 52); }
    });
    if (typeof a.floor === "number") addp(ctx.frames[0].root.x, a.floor + 1.2);
    if (opt.props) {
      propPts(a.pr, addp);
      (a.cab || []).forEach(function (c) { addp(c[0], c[1]); });
    }
    return b;
  }

  // ------------------------------------------------------------------
  // Destaque muscular (regiões iguais às do svg-kit)
  // ------------------------------------------------------------------
  var GROUP_REGIONS = {
    peito: { pec: 1 },
    costas: { lat: 1, upperback: 1, trap: 0.8, lowerback: 0.6 },
    ombros: { delt: 1, trap: 0.3 },
    biceps: { bicep: 1, forearm: 0.4 },
    triceps: { tricep: 1 },
    quadriceps: { quad: 1 },
    posterior: { ham: 1, glute: 0.25 },
    gluteos: { glute: 1, ham: 0.25 },
    panturrilha: { calf: 1 },
    core: { abs: 1, oblique: 1, lowerback: 0.5 },
    cardio: {},
    mobilidade: {},
    corpo_todo: {}
  };
  var REGION_GROUP = { pec: "peito", lat: "costas", upperback: "costas", trap: "costas", lowerback: "costas", delt: "ombros", bicep: "biceps", forearm: "biceps", tricep: "triceps", abs: "core", oblique: "core", quad: "quadriceps", ham: "posterior", glute: "gluteos", calf: "panturrilha" };
  function highlight(a, ex) {
    var p = {}, s = {};
    var exact = !!(ex && ex.id && has.call(MAP, ex.id));
    var gm = (ex && GROUP_REGIONS[ex.grupo]) || {};
    var hasGroupRegions = Object.keys(gm).length > 0;
    if (a.hi && (exact || !hasGroupRegions)) {
      (a.hi[0] || []).forEach(function (r) { p[r] = 1; });
      (a.hi[1] || []).forEach(function (r) { if (!p[r]) s[r] = 1; });
      return { p: p, s: s };
    }
    Object.keys(gm).forEach(function (r) { if (gm[r] >= 0.8) p[r] = 1; else s[r] = 1; });
    ((ex && ex.sec) || []).forEach(function (g) {
      var m = GROUP_REGIONS[g] || {};
      Object.keys(m).forEach(function (r) { if (!p[r] && m[r] >= 0.5) s[r] = 1; });
    });
    return { p: p, s: s };
  }

  // ------------------------------------------------------------------
  // Arquétipos
  // ------------------------------------------------------------------
  var AR = {}, AR_ORDER = [], FAMILIES = {};
  function def(key, fam, o) {
    o.key = key;
    o.fam = fam;
    o.v = o.v || "s";
    o.mode = o.fn ? "fn" : o.seq ? "seq" : "ab";
    if (!o.uniL && o.ltoe) o.ltoe2 = 1;
    if (!o.uniA && o.arel) o.arel2 = o.arel;
    if (o.floor === undefined) o.floor = 48;
    AR[key] = o;
    AR_ORDER.push(key);
    FAMILIES[fam] = (FAMILIES[fam] || 0) + 1;
  }
  function SW(p, c) { return solveSide(p, c || {}); }
  function shW(p) { var o = SW(p); return V(o.ua.x, o.ua.y); }
  function segW(p, key, lx, ly) { return wpt(SW(p)[key], lx, ly); }
  function soleY(p) { var o = SW(p); return r2(Math.max(wpt(o.ft, 9, 3).y, wpt(o.ft, -3, 3).y)); }
  function hangA(p, el) { return ext(p, { sh: num(p.r) + num(p.tr) + num(p.sp), el: el == null ? 4 : el }); }
  function seatProps(p, floor, back) {
    var gl = segW(p, "tl", -3.4, 7.2), pr = [["R", gl.x + 3, gl.y + 2.2, 22, 4.4, 0, "pad"], ["l", gl.x + 3, gl.y + 4.4, gl.x + 3, floor, 2.4], ["l", gl.x - 8, floor, gl.x + 14, floor, 2]];
    if (back) {
      var o = SW(p), c = wpt(o.tu, -9.6, -5);
      pr.push(["R", c.x, c.y, 4.6, 30, o.tu.a, "pad"]);
      pr.push(["l", c.x, c.y + 8, gl.x - 4, gl.y + 4, 2]);
    }
    return pr;
  }
  function benchFlat(y, x0, x1) {
    return [["R", (x0 + x1) / 2, y + 2.2, x1 - x0, 4.4, 0, "pad"], ["l", x0 + 5, y + 4.4, x0 + 5, 48, 2.2], ["l", x1 - 5, y + 4.4, x1 - 5, 48, 2.2]];
  }
  function fitY(base, y0, y1, fnOk) {
    var y;
    for (y = y0; y <= y1; y += 0.25) if (fnOk(ext(base, { y: y }))) return ext(base, { y: y });
    return ext(base, { y: y1 });
  }
  function dist(a, b) { return len(sub(a, b)); }

  var CUE = {};

  // ---------- PEITO ----------
  function bench(key, incl, eq, cue) {
    var b = { x: 0, y: 12, r: -90 + incl, lik: [incl ? 24 : 22, 45] };
    var S = shW(b), db = eq === "db", A, pr;
    if (incl) A = db ? [S.x + 9.4, S.y - 4.6] : [S.x + 8.6, S.y - 8];
    else A = db ? [S.x + 5.4, S.y - 7.6] : eq === "close" ? [S.x + 8.6, S.y - 11.2] : [S.x + 6, S.y - 12];
    if (incl) {
      var o = SW(b), c = wpt(o.tu, -9.6, -3), gl = wpt(o.tl, -5.6, 5.2);
      pr = [["R", c.x, c.y, 4.6, 36, o.tu.a, "pad"], ["R", gl.x + 5, gl.y + 2.4, 22, 4.4, 0, "pad"], ["l", gl.x + 5, gl.y + 4.6, gl.x + 5, 48, 2.4], ["l", c.x + 2, c.y + 10, gl.x - 2, gl.y + 3, 2], ["l", gl.x - 10, 48, gl.x + 18, 48, 2]];
    } else pr = benchFlat(b.y + 8.2, -50, 8);
    def(key, "supino", {
      A: ext(b, { aik: A }), B: ext(b, { aik: [S.x + 0.6, S.y - 31.6] }),
      at: db ? [["gr", "db"], ["gr2", "db"]] : [["gr", "plate"]], pr: pr, tk: "gr", cue: cue
    });
  }
  bench("bench_bar", 0, "bar", "Pés firmes, escápulas encaixadas no banco. Desça a barra até o meio do peito e empurre até estender os braços.");
  bench("bench_close", 0, "close", "Pegada na largura dos ombros e cotovelos perto do corpo. Desça até a parte baixa do peito e estenda os braços.");
  bench("incl_bar", 35, "bar", "Banco a 30–45°. Desça a barra até a parte alta do peito e empurre para cima, sem tirar o quadril do banco.");
  bench("bench_db", 0, "db", "Halteres ao lado do peito, punhos firmes. Empurre para cima aproximando os halteres e desça devagar.");
  bench("incl_db", 35, "db", "Banco inclinado. Desça os halteres até a linha do peito alto e empurre para cima sem bater um no outro.");

  (function () {
    var b = { hpL: 8, ksL: 0.3 };
    def("fly_db", "crucifixo", {
      v: "f", floor: null,
      A: ext(b, { shL: 90, elL: 14 }), B: ext(b, { shL: 90, elL: 4, kuL: -0.4, kfL: -0.28 }),
      at: [["grL", "dbl"], ["grR", "dbl"]], pr: [["R", 0, -20, 17, 60, 0, "pad"]], tk: "grL", go: 0,
      cue: "Vista de cima, deitado no banco. Abra os braços em arco com os cotovelos levemente dobrados e feche sobre o peito."
    });
  })();
  def("crossover", "crucifixo", {
    v: "f", floor: 50.6,
    A: { hpL: 6, shL: 112, elL: -16 }, B: { hpL: 6, shL: -6, elL: -14, kuL: 0.74, kfL: 0.7 },
    at: [["grL", "hdl"], ["grR", "hdl"]], cab: [[-46, -56, "grL"], [46, -56, "grR"]],
    pr: [["l", -49, -62, -49, 50.6, 2.6], ["l", 49, -62, 49, 50.6, 2.6], ["p", -46, -56], ["p", 46, -56]], tk: "grL", go: 0,
    cue: "Polias no alto. Traga as mãos em arco para baixo e para a frente até se encontrarem na frente do quadril."
  });
  def("peckdeck", "crucifixo", {
    v: "f", floor: 36.6,
    A: { hpL: 12, ktL: 0.38, knL: -12, shL: 90, elL: 90, kuL: 1 }, B: { hpL: 12, ktL: 0.38, knL: -12, shL: 90, elL: 90, kuL: -0.55 },
    at: [["grL", "fpad", 0, -7], ["grR", "fpad", 0, -7]],
    pr: [["R", 0, -22, 24, 36, 0, "pad"], ["R", 0, 3.4, 26, 6, 0, "pad"], ["l", -30, -60, 30, -60, 2.4], ["l", -30, -60, -30, 36.6, 2.4], ["l", 30, -60, 30, 36.6, 2.4]], tk: "elL", go: 0,
    cue: "Costas no encosto, antebraços nas almofadas. Feche os braços na frente do peito e volte devagar."
  });
  (function () {
    var b = { x: 0, y: 0, tr: -6, hp: 88, kn: 86 }, fl = soleY(b);
    def("chest_press_mq", "supino_maquina", {
      A: ext(b, { aik: [9, -19.5] }), B: ext(b, { aik: [28.5, -19] }), floor: fl,
      at: [["gr", "hdl"]], pr: seatProps(b, fl, 1).concat([["l", -16, -44, -16, fl, 2.6], ["l", -16, -44, 30, -30, 2.2]]), tk: "gr",
      cue: "Costas apoiadas, pegadas na altura do peito. Empurre à frente até quase estender e volte controlando."
    });
  })();
  (function () {
    function pl(beta) { var r = 90 - beta, root = sub(V(-44, 38.8), rot(V(0, 45), r)); return { x: root.x, y: root.y, r: r, hp: 0, kn: 0, fw: 78 }; }
    var A = pl(6), B = pl(20), SB = shW(B), H = [SB.x + 1.5, 46.4];
    def("pushup", "flexao", {
      A: ext(A, { aik: H }), B: ext(B, { aik: H }), tk: "sh",
      cue: "Corpo em linha reta da cabeça aos pés. Desça o peito perto do chão e empurre até estender os braços."
    });
  })();

  // ---------- COSTAS ----------
  def("pullup", "barra_fixa", {
    floor: null,
    A: { x: -1, y: -4.6, tr: -8, hp: -12, kn: 42, fw: 30, aik: [5, -62] }, B: { x: -2.5, y: -26, tr: -12, hp: -6, kn: 42, fw: 30, aik: [5, -62] },
    pr: [["l", -16, -62, 24, -62, 2.4]], tk: "hd",
    cue: "Pendure com os braços estendidos. Puxe levando o peito em direção à barra e desça até estender de novo."
  });
  (function () {
    var b = { x: 0, y: 0, hp: 86, kn: 92 }, fl = soleY(b);
    function pd(key, sup, cue) {
      def(key, "puxada", {
        A: ext(b, { tr: -4, aik: [5, -58] }), B: ext(b, { tr: sup ? -9 : -16, aik: sup ? [8, -29] : [7, -31] }), floor: fl,
        at: [["gr", "bar"]], cab: [[5, -78, "gr"]],
        pr: seatProps(b, fl).concat([["R", 20, -6.6, 9, 4, 0, "pad"], ["l", -22, -80, 12, -80, 2.4], ["l", -22, -80, -22, fl, 2.6], ["p", 5, -78]]), tk: "gr",
        cue: cue
      });
    }
    pd("pulldown", 0, "Coxas presas no apoio, tronco levemente inclinado para trás. Puxe a barra até o peito alto e suba devagar.");
    pd("pulldown_sup", 1, "Pegada supinada (palmas para você), mais fechada. Puxe até o peito alto levando os cotovelos para baixo.");
  })();
  (function () {
    var b = { x: -7, y: 3, tr: 50, sp: -2, nk: -26, lik: [0, 45] }, S = shW(b), Bp = segW(b, "tu", 10.5, -0.5);
    def("row_bar", "remada_curvada", {
      A: ext(b, { aik: [S.x + 1.5, S.y + 31.2] }), B: ext(b, { aik: [Bp.x, Bp.y] }), at: [["gr", "plate"]], tk: "gr",
      cue: "Quadril para trás e coluna neutra. Puxe a barra até o abdômen levando os cotovelos para trás e desça controlando."
    });
    def("row_tbar", "remada_curvada", {
      A: ext(b, { aik: [S.x + 1.5, S.y + 30.6] }), B: ext(b, { aik: [Bp.x, Bp.y] }), at: [["gr", "plateS"], ["gr", "hdl"]], cab: [[-38, 47, "gr", 2.4]], tk: "gr",
      cue: "Barra entre as pernas, tronco inclinado e firme. Puxe o pegador até o peito baixo e volte devagar."
    });
  })();
  (function () {
    var b = { x: -4, y: 2, tr: 78, nk: -20, lik: [2, 45], hp2: 8, kn2: 92, fw2: 175 }, S = shW(b), Bp = segW(b, "tu", 2, 4);
    var far = { aik2: [S.x + 2, 26.4] };
    def("row_db1", "remada_unilateral", {
      uniA: 1, uniL: 1,
      A: ext(ext(b, far), { aik: [S.x + 1, S.y + 31.4] }), B: ext(ext(b, far), { aik: [Bp.x, Bp.y] }),
      at: [["gr", "db"]], pr: [["R", 2, 29.6, 64, 4.4, 0, "pad"], ["l", -24, 31.8, -24, 48, 2.2], ["l", 28, 31.8, 28, 48, 2.2]], tk: "gr",
      cue: "Joelho e mão de apoio no banco, costas retas. Puxe o halter até o quadril com o cotovelo junto ao corpo."
    });
  })();
  def("row_cable", "remada_baixa", {
    floor: 14,
    A: { x: 0, y: 0, tr: 22, sp: 6, nk: -10, lik: [37, 9], fw: -62, aik: [37.5, -6.5] }, B: { x: 0, y: 0, tr: -6, sp: 0, nk: 0, lik: [37, 9], fw: -62, aik: [9, -7] },
    at: [["gr", "hdl"]], cab: [[46, 3, "gr"]],
    pr: [["R", -4, 9.2, 30, 4.4, 0, "pad"], ["l", -4, 11.4, -4, 14, 2.4], ["R", 42.5, 4, 3, 18, 0, "pad"], ["p", 46, 3, 2], ["l", -22, 14, 52, 14, 2]], tk: "gr",
    cue: "Sentado, joelhos levemente dobrados. Puxe o triângulo até o abdômen com o peito aberto e estenda os braços devagar."
  });
  (function () {
    var b = { x: 0, y: 0, tr: 4, hp: 86, kn: 88 }, fl = soleY(b);
    def("row_mq", "remada_maquina", {
      A: ext(b, { aik: [32, -18] }), B: ext(b, { aik: [5, -16] }), floor: fl,
      at: [["gr", "hdl"]], pr: seatProps(b, fl).concat([["R", 13.6, -14, 4.4, 17, 0, "pad"], ["l", 13.6, -6, 13.6, fl, 2.2], ["l", 42, -44, 42, fl, 2.6]]), tk: "gr",
      cue: "Peito no apoio. Puxe as pegadas aproximando as escápulas e estenda os braços sem tirar o peito do apoio."
    });
  })();
  def("straight_pulldown", "pulldown_reto", {
    A: { x: -3, y: 2, tr: 24, nk: -12, lik: [0, 45], aik: [30, -45.5] }, B: { x: -3, y: 2, tr: 24, nk: -12, lik: [0, 45], aik: [12, 8] },
    at: [["gr", "bar"]], cab: [[40, -76, "gr"]], pr: [["l", 44, -82, 44, 48, 2.6], ["p", 40, -76]], tk: "gr",
    cue: "Braços quase estendidos, tronco levemente inclinado. Leve a barra em arco até as coxas e volte devagar."
  });
  (function () {
    function ir(beta) { var r = -90 + beta, root = sub(V(38, 44.4), rot(V(0, 45), r)); return { x: root.x, y: root.y, r: r, hp: 0, kn: 0, fw: -78 }; }
    var B = ir(38), bar = add(segW(B, "tu", 8.8, -9), V(0, -4)), A = ir(8), be;
    for (be = 38; be >= 4; be -= 0.5) { A = ir(be); if (dist(shW(A), bar) >= 31.6) break; }
    def("inv_row", "barra_australiana", {
      A: ext(A, { aik: [bar.x, bar.y] }), B: ext(B, { aik: [bar.x, bar.y] }),
      pr: [["c", bar.x, bar.y, 2], ["l", bar.x - 3, bar.y, bar.x - 3, 48, 1.6]], tk: "sh",
      cue: "Corpo reto sob a barra, calcanhares no chão. Puxe o peito até a barra e desça até estender os braços."
    });
  })();
  (function () {
    var bar = V(5, 39.4);
    var A = fitY({ x: -12, tr: 63, nk: -34, lik: [0, 45] }, 8, 30, function (p) { return dist(shW(p), bar) <= 31.8; });
    def("deadlift", "terra", {
      A: ext(A, { aik: [bar.x, bar.y] }), B: { x: 0, y: 0, tr: 0, nk: 0, lik: [0, 45], aik: [3.6, 4.8] },
      at: [["gr", "plate"]], th: 0.12, tk: "gr",
      cue: "Barra sobre o meio do pé, coluna neutra. Empurre o chão e estenda quadril e joelhos juntos, barra rente às pernas."
    });
  })();
  def("shrug", "encolhimento", {
    A: hangA({ x: 0, y: 0, lik: [0, 45], sg: 0 }, 3), B: hangA({ x: 0, y: 0, lik: [0, 45], sg: 3.6 }, 3),
    at: [["gr", "db"], ["gr2", "db"]], hi: [["trap"], ["forearm", "upperback"]], tk: "sh", go: 9,
    cue: "Braços estendidos ao lado do corpo. Suba os ombros em direção às orelhas, segure 1 segundo e desça."
  });

  // ---------- OMBROS ----------
  (function () {
    var b = { x: 0, y: 0, tr: -4, hp: 86, kn: 84 }, fl = soleY(b);
    def("ohp_db", "desenvolvimento", {
      A: ext(b, { aik: [6, -31] }), B: ext(b, { aik: [2, -57.5] }), floor: fl,
      at: [["gr", "db"], ["gr2", "db"]], pr: seatProps(b, fl, 1), tk: "gr",
      cue: "Sentado com as costas apoiadas. Empurre os halteres acima da cabeça sem travar os cotovelos e desça até a orelha."
    });
    def("ohp_mq", "desenvolvimento", {
      A: ext(b, { aik: [5, -31] }), B: ext(b, { aik: [2, -56.5] }), floor: fl,
      at: [["gr", "hdl"]], pr: seatProps(b, fl, 1).concat([["l", -18, -66, -18, fl, 2.6], ["l", -18, -64, 6, -64, 2.2]]), tk: "gr",
      cue: "Costas no encosto, pegadas na altura dos ombros. Empurre para cima e desça controlando."
    });
  })();
  def("ohp_bar", "desenvolvimento", {
    A: { x: 0, y: 0, lik: [0, 45], nk: -6, aik: [7, -31] }, B: { x: 0, y: 0, lik: [0, 45], nk: 0, aik: [1.4, -58.6] },
    at: [["gr", "plate"]], tk: "gr",
    cue: "Em pé, abdômen e glúteos firmes. Empurre a barra do peito para cima da cabeça, passando rente ao rosto."
  });
  def("lat_raise", "elevacao_lateral", {
    v: "f", floor: 50.6,
    A: { hpL: 5, shL: 12, elL: 10 }, B: { hpL: 5, shL: 88, elL: 14 },
    at: [["grL", "db"], ["grR", "db"]], tk: "grL", go: 0,
    cue: "Cotovelos levemente dobrados. Eleve os braços pelas laterais até a altura dos ombros e desça devagar."
  });
  def("lat_raise_cable", "elevacao_lateral", {
    v: "f", floor: 50.6, uniA: 1,
    A: { hpL: 5, hpR: 5, shL: -22, elL: -8, shR: 50, elR: 40 }, B: { hpL: 5, hpR: 5, shL: 86, elL: 8, shR: 50, elR: 40 },
    at: [["grL", "hdl"]], cab: [[36, 46, "grL"]], pr: [["l", 39, -44, 39, 50.6, 2.6], ["p", 36, 46]], tk: "grL", go: 0,
    cue: "Polia baixa do lado oposto. Eleve o braço pela lateral até a altura do ombro e desça sem deixar o cabo bater."
  });
  def("front_raise", "elevacao_frontal", {
    A: { x: 0, y: 0, lik: [0, 45], sh: 6, el: 8 }, B: { x: 0, y: 0, lik: [0, 45], sh: 92, el: 8 },
    at: [["gr", "db"], ["gr2", "db"]], tk: "gr",
    cue: "Tronco firme. Eleve os halteres à frente até a altura dos ombros e desça controlando, sem balançar."
  });
  def("rev_fly", "crucifixo_inverso", {
    v: "b", floor: 36.6,
    A: { hpL: 10, ktL: 0.38, knL: -10, shL: 90, elL: 6, kuL: -0.42, kfL: -0.35 }, B: { hpL: 10, ktL: 0.38, knL: -10, shL: 90, elL: 6, kuL: 1, kfL: 1 },
    at: [["grL", "hdl"], ["grR", "hdl"]], hi: [["delt", "upperback"], ["trap"]],
    pr: [["l", -36, -58, 36, -58, 2.4], ["l", -36, -58, -36, 36.6, 2.4], ["l", 36, -58, 36, 36.6, 2.4]], tk: "grL", go: 0,
    cue: "Vista de costas. Peito no apoio, braços à frente. Abra os braços para trás até a linha dos ombros e volte devagar."
  });
  def("face_pull", "face_pull", {
    v: "b", floor: 50.6,
    A: { hpL: 6, shL: 86, elL: 0, kuL: -0.32, kfL: -0.3 }, B: { hpL: 6, shL: 88, elL: 86, kuL: 0.95, kfL: 1 },
    at: [["grL", "hdl"], ["grR", "hdl"]], cab: [[0, -36, "grL"], [0, -36, "grR"]], hi: [["delt", "upperback"], ["trap"]], tk: "grL", go: 0,
    cue: "Vista de costas. Puxe a corda em direção ao rosto abrindo os cotovelos para fora e para cima. Volte devagar."
  });

  // ---------- BÍCEPS ----------
  def("curl_bar", "rosca", {
    A: { x: 0, y: 0, lik: [0, 45], sh: 4, el: 8 }, B: { x: 0, y: 0, lik: [0, 45], sh: 12, el: 140 },
    at: [["gr", "plate"]], tk: "gr",
    cue: "Cotovelos colados ao corpo. Suba a barra dobrando só os cotovelos e desça até estender, sem balançar o tronco."
  });
  def("curl_alt", "rosca", {
    alt: 1, A: { x: 0, y: 0, lik: [0, 45], sh: 4, el: 8 }, B: { x: 0, y: 0, lik: [0, 45], sh: 12, el: 140 },
    at: [["gr", "db"], ["gr2", "db"]], tk: "gr",
    cue: "Um braço de cada vez. Suba girando a palma para cima e desça devagar enquanto o outro sobe."
  });
  def("curl_hammer", "rosca", {
    A: { x: 0, y: 0, lik: [0, 45], sh: 4, el: 8 }, B: { x: 0, y: 0, lik: [0, 45], sh: 12, el: 138 },
    at: [["gr", "dbl"], ["gr2", "dbl"]], tk: "gr",
    cue: "Palmas viradas uma para a outra (pegada neutra). Suba os halteres sem afastar os cotovelos do corpo."
  });
  (function () {
    var b = { x: 0, y: 0, tr: 8, hp: 80, kn: 86, sh: 52 }, fl = soleY(b), o = SW(ext(b, { el: 20 })), c = wpt(o.ua, -4, 8);
    def("curl_preacher", "rosca", {
      A: ext(b, { el: 14 }), B: ext(b, { el: 118 }), floor: fl,
      at: [["gr", "bar"]], pr: seatProps(b, fl).concat([["R", c.x, c.y, 4.4, 22, o.ua.a, "pad"], ["l", c.x - 2, c.y + 6, c.x - 2, fl, 2.4]]), tk: "gr",
      cue: "Braço apoiado no banco Scott. Suba até contrair o bíceps e desça até quase estender, sem tirar o braço do apoio."
    });
  })();
  def("curl_cable", "rosca", {
    A: { x: 0, y: 0, lik: [0, 45], sh: 4, el: 10 }, B: { x: 0, y: 0, lik: [0, 45], sh: 10, el: 135 },
    at: [["gr", "bar"]], cab: [[30, 45, "gr"]], pr: [["l", 33, -10, 33, 48, 2.6], ["p", 30, 45]], tk: "gr",
    cue: "De frente para a polia baixa. Suba a barra mantendo os cotovelos parados e desça controlando."
  });
  (function () {
    var b = { x: 0, y: 0, tr: 38, nk: -20, hp: 85, kn: 95, aik2: [21, -3] }, fl = soleY(b);
    def("curl_conc", "rosca", {
      uniA: 1, A: ext(b, { sh: 38, el: 14 }), B: ext(b, { sh: 38, el: 140 }), floor: fl,
      at: [["gr", "db"]], pr: seatProps(b, fl), tk: "gr",
      cue: "Sentado, cotovelo apoiado na parte interna da coxa. Suba o halter devagar e desça até estender."
    });
  })();

  // ---------- TRÍCEPS ----------
  def("tri_rope", "triceps_polia", {
    A: { x: -2, y: 1, tr: 14, lik: [0, 45], sh: 10, el: 100 }, B: { x: -2, y: 1, tr: 14, lik: [0, 45], sh: 10, el: 4 },
    at: [["gr", "rope"]], cab: [[22, -72, "gr"]], pr: [["l", 26, -78, 26, 48, 2.6], ["p", 22, -72]], tk: "gr",
    cue: "Cotovelos colados ao corpo. Estenda os braços abrindo a corda no final e volte até 90° devagar."
  });
  (function () {
    var b = { x: 0, y: 12, r: -90, lik: [22, 45], sh: 100 };
    def("skull", "triceps_testa", {
      A: ext(b, { el: 118 }), B: ext(b, { el: 6 }), at: [["gr", "plateS"]], pr: benchFlat(20.2, -50, 8), tk: "gr",
      cue: "Deitado, braços apontando para cima. Dobre só os cotovelos levando a barra perto da testa e estenda de novo."
    });
  })();
  (function () {
    var b = { x: 0, y: 0, tr: -4, hp: 86, kn: 84, sh: 168 }, fl = soleY(b);
    def("tri_oh", "triceps_frances", {
      A: ext(b, { el: 135 }), B: ext(b, { el: 6 }), floor: fl, at: [["gr", "db"]], pr: seatProps(b, fl, 1), tk: "gr",
      cue: "Halter acima da cabeça com as duas mãos. Desça atrás da cabeça dobrando os cotovelos e estenda sem abrir os braços."
    });
  })();
  def("bench_dip", "mergulho", {
    A: { x: -10, y: 31, tr: -10, aik: [-15, 20.5], lik: [26, 44.4], fw: -72 }, B: { x: -10, y: 18, tr: -10, aik: [-15, 20.5], lik: [26, 44.4], fw: -72 },
    pr: [["R", -24, 23.8, 22, 4.4, 0, "pad"], ["l", -32, 26, -32, 48, 2.2], ["l", -16, 26, -16, 48, 2.2]], tk: "sh",
    cue: "Mãos no banco atrás do corpo, quadril perto do banco. Desça dobrando os cotovelos até ~90° e empurre para subir."
  });
  (function () {
    var b = { x: -6, y: 5, tr: 62, nk: -28, lik: [0, 45], sh2: 76, el2: 24 };
    def("kickback", "triceps_coice", {
      uniA: 1, A: ext(b, { sh: -12, el: 95 }), B: ext(b, { sh: -16, el: 2 }),
      at: [["gr", "hdl"]], cab: [[38, 45, "gr"]], pr: [["l", 41, -20, 41, 48, 2.6], ["p", 38, 45]], tk: "gr",
      cue: "Tronco inclinado e braço colado ao corpo. Estenda o cotovelo para trás até o braço ficar reto e volte devagar."
    });
  })();
  def("dips", "paralelas", {
    floor: null,
    A: { x: -7, y: 9, tr: 20, hp: -24, kn: 70, aik: [5, -1] }, B: { x: -2.5, y: -6, tr: 10, hp: -24, kn: 70, aik: [5, -1] },
    pr: [["c", 5, -1, 2.2], ["l", 5, 1, 5, 44, 2.2]], tk: "sh",
    cue: "Braços estendidos nas barras. Desça inclinando levemente o tronco até ~90° nos cotovelos e empurre para subir."
  });

  // ---------- QUADRÍCEPS ----------
  def("squat_bar", "agachamento", {
    arel: "tu",
    A: { x: -11, y: 20, tr: 42, nk: -24, lik: [0, 45], aik: [-4.4, -11] }, B: { x: 0, y: 0, tr: 4, nk: 0, lik: [0, 45], aik: [-4.4, -11] },
    at: [["tu", "plate", -4.6, -15.6, null, "f"]], th: 0, tk: "root",
    cue: "Barra apoiada no trapézio, pés na largura dos ombros. Desça empurrando o quadril para trás e suba estendendo tudo junto."
  });
  def("squat_goblet", "agachamento", {
    arel: "tu",
    A: { x: -8, y: 21, tr: 24, nk: -12, lik: [0, 45], aik: [9.8, -6.4] }, B: { x: 0, y: 0, tr: 2, nk: 0, lik: [0, 45], aik: [9.8, -6.4] },
    at: [["gr", "kb", 0, 0, 0]], th: 0, tk: "root",
    cue: "Kettlebell junto ao peito, cotovelos para baixo. Desça entre os joelhos com o tronco alto e suba."
  });
  def("squat_bw", "agachamento", {
    A: { x: -10, y: 21, tr: 34, nk: -18, lik: [0, 45], sh: 88, el: 4 }, B: { x: 0, y: 0, tr: 2, lik: [0, 45], sh: 20, el: 10 },
    th: 0, tk: "root",
    cue: "Pés na largura dos ombros. Desça empurrando o quadril para trás e suba estendendo joelhos e quadril."
  });
  (function () {
    var b = { x: 0, y: 0, r: -56, sh: 20, el: 30, fw: -135 }, o = SW(b), c = wpt(o.tu, -9.6, -4), gl = wpt(o.tl, -5, 5);
    def("legpress", "leg_press", {
      A: ext(b, { lik: [17, -13] }), B: ext(b, { lik: [33, -29] }), floor: 26,
      at: [["ft", "sled"]], pr: [["R", c.x, c.y, 4.6, 34, o.tu.a, "pad"], ["R", gl.x + 4, gl.y + 2.6, 18, 4.4, -20, "pad"], ["l", 10, 8, 52, -34, 2.4], ["l", gl.x - 14, 26, 46, 26, 2.4], ["l", gl.x + 4, gl.y + 4, gl.x + 4, 26, 2.4], ["l", 40, -22, 40, 26, 2.2]], tk: "ft",
      cue: "Costas e quadril colados no encosto. Desça a plataforma até onde o joelho fica confortável e empurre sem travar."
    });
  })();
  (function () {
    var b = { x: 0, y: 0, tr: -10, hp: 88, fl: 0, sh: -8, el: 20 }, fl = soleY(ext(b, { kn: 90 }));
    def("leg_ext", "extensora", {
      A: ext(b, { kn: 92 }), B: ext(b, { kn: 6 }), floor: fl, at: [["sn", "roll", 4.6, 18.6]], pr: seatProps(b, fl, 1), tk: "ft",
      cue: "Costas apoiadas, rolo no peito do pé. Estenda os joelhos até quase travar, segure 1 segundo e desça devagar."
    });
  })();
  def("hack", "agachamento_maquina", {
    arel: "tu",
    A: { x: -14, y: 19, tr: -22, nk: 4, lik: [10, 44], fw: -16, aik: [5, -16] }, B: { x: 0, y: 1, tr: -22, nk: 4, lik: [10, 44], fw: -16, aik: [5, -16] },
    at: [["tu", "bpad", -9.8, -4, null, "b"], ["tu", "spad", 0.6, -18.6, null, "f"]],
    pr: [["l", -30, 30, 2, -30, 2.4], ["R", 14, 47, 20, 3, -16, "fr"]], th: 0, tk: "root",
    cue: "Costas no encosto e ombros sob as almofadas. Desça até onde o joelho fica confortável e empurre a plataforma."
  });
  def("lunge", "afundo", {
    uniL: 1, ltoe2: 1,
    A: hangA({ x: -4, y: 17, tr: 2, lik: [14, 45], lik2: [-24, 47.6], fw2: 50 }), B: hangA({ x: -3, y: 4.5, tr: 2, lik: [14, 45], lik2: [-24, 47.6], fw2: 50 }),
    at: [["gr", "db"], ["gr2", "db"]], th: 0, tk: "root",
    cue: "Passada longa, tronco reto. Desça até o joelho de trás quase tocar o chão e suba empurrando com a perna da frente."
  });
  def("bulgarian", "afundo", {
    uniL: 1,
    A: hangA({ x: -6, y: 19, tr: 10, lik: [12, 45], lik2: [-30, 24.6], fw2: 165 }), B: hangA({ x: -5, y: 5, tr: 6, lik: [12, 45], lik2: [-30, 24.6], fw2: 165 }),
    at: [["gr", "db"], ["gr2", "db"]], pr: [["R", -34, 29.4, 18, 4.4, 0, "pad"], ["l", -40, 31.6, -40, 48, 2.2], ["l", -28, 31.6, -28, 48, 2.2]], th: 0, tk: "root",
    cue: "Pé de trás apoiado no banco. Desça com o tronco levemente à frente e suba empurrando com a perna da frente."
  });
  def("stepup", "subida_banco", {
    uniL: 1,
    A: hangA({ x: -5, y: 5, tr: 10, lik: [17, 27], lik2: [-6, 45] }), B: hangA({ x: 12, y: -15.5, tr: 2, lik: [17, 27], lik2: [13, 14] }),
    at: [["gr", "db"], ["gr2", "db"]], pr: [["R", 19, 39, 26, 18, 0, "fr"]], tk: "root",
    cue: "Pé inteiro no banco. Suba empurrando com a perna de cima, sem impulso da de baixo, e desça controlando."
  });

  // ---------- POSTERIOR ----------
  function hinge(key, fam, eq, cue, hands) {
    var A = { x: -10, y: 4, tr: 76, sp: 4, nk: -34, lik: [0, 45] }, B = { x: 0, y: 0, tr: 2, nk: 0, lik: [0, 45] };
    var o = { A: hands ? ext(A, { aik: hands }) : hangA(A, 3), B: hands ? ext(B, { aik: hands }) : hangA(B, 3), th: 0, tk: "gr", cue: cue };
    if (hands) { o.arel = "tl"; o.tk = "hd"; o.hi = [["ham", "glute"], ["lowerback"]]; }
    if (eq) o.at = eq === "plate" ? [["gr", "plate"]] : [["gr", "db"], ["gr2", "db"]];
    def(key, fam, o);
  }
  hinge("stiff_bar", "stiff", "plate", "Joelhos levemente dobrados e coluna neutra. Desça a barra rente às pernas levando o quadril para trás e suba contraindo os glúteos.");
  hinge("rdl_db", "stiff", "db", "Halteres rente às coxas. Leve o quadril para trás com a coluna reta até sentir o posterior e volte em pé.");
  (function () {
    var b = { x: 0, y: 13, r: 90, hp: 0, fl: 22, sh: 90, el: 30, nk: -24 };
    def("leg_curl_lying", "flexora", {
      A: ext(b, { kn: 4 }), B: ext(b, { kn: 112 }), at: [["sn", "roll", -4.2, 19]],
      pr: benchFlat(21.4, -20, 40), tk: "ft",
      cue: "Deitado de bruços, rolo atrás do tornozelo. Dobre os joelhos trazendo o rolo em direção ao glúteo e desça devagar."
    });
  })();
  (function () {
    var b = { x: 0, y: 0, tr: -12, hp: 80, fl: 0, sh: -8, el: 20 }, fl = soleY(ext(b, { kn: 96 }));
    def("leg_curl_seated", "flexora", {
      A: ext(b, { kn: 6 }), B: ext(b, { kn: 96 }), floor: fl, at: [["sn", "roll", -4.2, 18.6]],
      pr: seatProps(b, fl, 1).concat([["R", 17, -7.2, 14, 4, 0, "pad"]]), tk: "ft",
      cue: "Coxas presas pelo apoio, rolo atrás do tornozelo. Puxe o rolo para baixo dobrando os joelhos e volte devagar."
    });
  })();

  // ---------- GLÚTEOS ----------
  (function () {
    function ht(r, P, nk) { var rt = sub(P, rot(V(0, -27), r)); return { x: rt.x, y: rt.y, r: r, nk: nk }; }
    var P = V(-26, 17);
    def("hip_thrust", "elevacao_pelvica", {
      arel: "tl",
      A: ext(ht(-60, P, 0), { lik: [17, 45], aik: [8, -1.6] }), B: ext(ht(-90, P, 26), { lik: [17, 45], aik: [8, -1.6] }),
      at: [["tl", "plate", 7.6, -1.4, null, "f"]], pr: [["R", -36, 27.4, 30, 6.8, 0, "pad"], ["l", -36, 30.8, -36, 48, 2.4]], tk: "root",
      cue: "Escápulas no banco, pés firmes. Suba o quadril até alinhar com o tronco, contraia os glúteos e desça devagar."
    });
    var P2 = V(-26, 40.4);
    def("glute_bridge", "elevacao_pelvica", {
      A: ext(ht(-90, P2, 0), { lik: [11, 45], aik: [5, 46] }), B: ext(ht(-112, P2, 10), { lik: [11, 45], aik: [5, 46] }),
      pr: [["R", -14, 47.4, 76, 1.6, 0, "pad"]], tk: "root",
      cue: "Deitado, pés apoiados perto do quadril. Suba o quadril contraindo os glúteos, segure 1 segundo e desça."
    });
  })();
  def("abduction", "abducao", {
    v: "f", floor: 37,
    A: { hpL: 5, knL: -5, ktL: 0.42, shL: 22, elL: 30 }, B: { hpL: 32, knL: -32, ktL: 0.42, shL: 22, elL: 30 },
    at: [["thL", "kpad", -5, 9.4], ["thR", "kpad", 5, 9.4]],
    pr: [["R", 0, -20, 24, 32, 0, "pad"], ["R", 0, 4, 28, 6, 0, "pad"], ["l", -24, 37, 24, 37, 2]], tk: "knL", go: 0,
    cue: "Sentado com as costas apoiadas. Abra as pernas contra as almofadas, segure 1 segundo e feche devagar."
  });
  def("cable_kickback", "coice_gluteo", {
    uniL: 1,
    A: { x: -2, y: 1, tr: 26, nk: -14, lik2: [-1.2, 45], aik: [24, -22], hp: 10, kn: 34, fl: -20 }, B: { x: -2, y: 1, tr: 26, nk: -14, lik2: [-1.2, 45], aik: [24, -22], hp: -34, kn: 14, fl: 24 },
    cab: [[34, 45.5, "ft"]], pr: [["l", 37, -40, 37, 48, 2.6], ["p", 34, 45.5], ["l", 26, -24, 37, -24, 2]], tk: "ft",
    cue: "Tronco levemente inclinado e abdômen firme. Leve a perna para trás estendendo o quadril, sem arquear a lombar."
  });
  def("kb_swing", "swing", {
    A: { x: -10, y: 7, tr: 66, nk: -30, lik: [0, 45], sh: 48, el: 0 }, B: { x: 0, y: 0, tr: -4, nk: 0, lik: [0, 45], sh: 88, el: 0 },
    at: [["gr", "kb"]], th: 0.5, tk: "gr",
    cue: "O movimento vem do quadril, não dos braços. Leve o quadril para trás e projete à frente; o kettlebell sobe até o peito."
  });

  // ---------- PANTURRILHA ----------
  (function () {
    function stand(T0, fw) { var an = sub(T0, rot(V(9, 3), fw)); return { x: an.x, y: an.y - 44.9, fw: fw }; }
    var T0 = V(8, 44);
    def("calf_stand", "panturrilha", {
      ltoe: 1, arel: "tu",
      A: ext(stand(T0, -16), { lik: [T0.x, T0.y], aik: [6.4, -17.4] }), B: ext(stand(T0, 32), { lik: [T0.x, T0.y], aik: [6.4, -17.4] }),
      at: [["tu", "spad", 0.4, -19.4, null, "f"]], pr: [["R", 8, 46, 14, 4, 0, "fr"], ["l", -14, -66, -14, 48, 2.4]], tk: "toe", go: 0, th: 0.5,
      cue: "Ponta dos pés na borda, calcanhar livre. Suba o máximo que conseguir, segure 1 segundo e desça alongando."
    });
    var T1 = V(9.4, 34.4);
    def("calf_single", "panturrilha", {
      ltoe: 1, uniL: 1,
      A: ext(stand(T1, -20), { lik: [T1.x, T1.y], hp2: -8, kn2: 84, fl2: 30, aik: [23.6, -21] }), B: ext(stand(T1, 28), { lik: [T1.x, T1.y], hp2: -8, kn2: 84, fl2: 30, aik: [23.6, -21] }),
      pr: [["R", 14.5, 41.2, 19, 13.6, 0, "fr"], ["l", 26.6, -54, 26.6, 48, 2.2]], tk: "toe", go: 0,
      cue: "Um pé na borda do degrau, mão na parede para equilíbrio. Suba na ponta do pé e desça devagar abaixo da linha do degrau."
    });
  })();
  def("calf_seated", "panturrilha", {
    ltoe: 1, floor: 29.8,
    A: { x: 0, y: 0, lik: [25, 25.6], fw: -18, sh: -6, el: 30 }, B: { x: 0, y: 0, lik: [25, 25.6], fw: 26, sh: -6, el: 30 },
    at: [["th", "roll", 6.2, 20]], pr: [["R", 4, 9.6, 22, 4.4, 0, "pad"], ["l", 4, 11.8, 4, 29.8, 2.4], ["R", 26, 27.8, 10, 4, 0, "fr"], ["l", -10, 29.8, 34, 29.8, 2]], tk: "kn", go: 0,
    cue: "Sentado, apoio sobre os joelhos e ponta dos pés na plataforma. Suba os calcanhares o máximo e desça alongando."
  });
  (function () {
    var b = { x: 0, y: 0, r: -56, sh: 20, el: 30, lik: [33, -29] }, o = SW(b), c = wpt(o.tu, -9.6, -4), gl = wpt(o.tl, -5, 5);
    def("calf_press", "panturrilha", {
      A: ext(b, { fl: -12 }), B: ext(b, { fl: 28 }), floor: 26,
      at: [["ft", "sled"]], pr: [["R", c.x, c.y, 4.6, 34, o.tu.a, "pad"], ["R", gl.x + 4, gl.y + 2.6, 18, 4.4, -20, "pad"], ["l", 10, 8, 52, -34, 2.4], ["l", gl.x - 14, 26, 46, 26, 2.4], ["l", gl.x + 4, gl.y + 4, gl.x + 4, 26, 2.4]], tk: "toe", go: 0,
      cue: "Pernas estendidas sem travar, só a ponta dos pés na plataforma. Empurre com os tornozelos e volte alongando."
    });
  })();

  // ---------- CORE ----------
  (function () {
    function pk(beta) { var r = 90 - beta, rt = sub(V(-44, 38.6), rot(V(0, 45), r)); return { x: rt.x, y: rt.y, r: r, hp: 0, kn: 0, fw: 78 }; }
    var be = Math.asin((38.6 - 29.6) / 72) / D2R, M = pk(be), S = shW(M), H = [S.x + 14.6, 45.6];
    def("plank", "prancha", {
      A: ext(pk(be - 0.5), { aik: H }), B: ext(pk(be + 0.6), { aik: H }), iso: 1, base: 4.2, hi: [["abs", "oblique"], ["delt", "glute"]],
      cue: "Isométrico: antebraços no chão e corpo em linha reta. Contraia abdômen e glúteos e respire sem deixar o quadril cair."
    });
  })();
  def("hang_knee", "elevacao_joelhos", {
    floor: null,
    A: { x: -1, y: -4.6, tr: -4, hp: 5, kn: 8, fw: 20, aik: [5, -62] }, B: { x: 0, y: -7, tr: -12, hp: 100, kn: 88, fw: 20, aik: [5, -62] },
    pr: [["l", -16, -62, 24, -62, 2.4]], tk: "kn",
    cue: "Pendurado com os braços estendidos. Suba os joelhos em direção ao peito sem balançar e desça devagar."
  });
  def("crunch", "abdominal", {
    arel: "tu",
    A: { x: 0, y: 40.6, r: -90, lik: [17, 45], aik: [8.2, -9.4], tr: 0, sp: 0, nk: 0 }, B: { x: 0, y: 40.6, r: -90, lik: [17, 45], aik: [8.2, -9.4], tr: 14, sp: 22, nk: 12 },
    pr: [["R", -14, 47.4, 76, 1.6, 0, "pad"]], tk: "hd",
    cue: "Lombar no chão, braços cruzados no peito. Enrole o tronco tirando as escápulas do chão e desça devagar."
  });
  def("cable_crunch", "abdominal", {
    arel: "tu",
    A: { x: 0, y: 22.6, hp: 0, kn: 90, fw: 172, tr: 12, sp: 4, nk: 0, aik: [6.4, -18.6] }, B: { x: -2, y: 22.6, hp: 0, kn: 90, fw: 172, tr: 48, sp: 36, nk: 18, aik: [6.4, -18.6] },
    at: [["gr", "rope"]], cab: [[26, -62, "gr"]], pr: [["l", 30, -68, 30, 48, 2.6], ["p", 26, -62]], tk: "hd",
    cue: "Ajoelhado, corda ao lado da cabeça. Enrole o tronco levando os cotovelos em direção às coxas; o quadril fica parado."
  });
  (function () {
    var L = { hpL: 166, ktL: 0.42, knL: -150, ksL: 0.62 };
    def("russian_twist", "rotacao", {
    v: "f", floor: 7.6, lf: 1,
    seq: [
      ext(L, { tr: 0, aikL: [0, -17], aikR: [0, -17] }),
      ext(L, { tr: -10, nk: -6, aikL: [-18, -15], aikR: [-15, -15] }),
      ext(L, { tr: 0, aikL: [0, -17], aikR: [0, -17] }),
      ext(L, { tr: 10, nk: 6, aikL: [15, -15], aikR: [18, -15] })
    ],
    at: [["grL", "db"]], hi: [["oblique", "abs"], []], tk: "grL", base: 3.2,
    cue: "Sentado, tronco inclinado para trás e coluna reta. Gire o tronco levando o peso de um lado para o outro."
    });
  })();
  (function () {
    var K = V(0, 45.4);
    function aw(phi, tr, sp, nk) { var rt = sub(K, scl(dn(phi), 23)); return { x: rt.x, y: rt.y, hp: -phi, kn: 90 - phi, fw: 172, tr: tr, sp: sp, nk: nk }; }
    def("ab_wheel", "roda", {
      A: ext(aw(-12, 70, 22, -10), { aik: [20, 43] }), B: ext(aw(56, 64, -2, -16), { aik: [62, 43] }),
      at: [["gr", "wheel"]], th: 0.5, tk: "gr",
      cue: "Ajoelhado, abdômen firme. Role à frente só até onde consegue manter a lombar neutra e volte puxando com o abdômen."
    });
  })();
  def("leg_raise", "elevacao_pernas", {
    A: { x: 0, y: 40.6, r: -90, kn: 4, fl: 12, aik: [5, 46.4], hp: 6 }, B: { x: 0, y: 40.6, r: -90, kn: 4, fl: 12, aik: [5, 46.4], hp: 88 },
    pr: [["R", -14, 47.4, 76, 1.6, 0, "pad"]], tk: "ft",
    cue: "Deitado, lombar colada no chão. Suba as pernas quase estendidas até 90° e desça devagar sem encostar no chão."
  });
  def("pallof", "pallof", {
    A: { x: -1, y: 2, tr: 3, lik: [1, 45], lik2: [-3, 45], aik: [9, -20] }, B: { x: -1, y: 2, tr: 3, lik: [1, 45], lik2: [-3, 45], aik: [31, -20] },
    at: [["gr", "hdl"]], cab: [[-24, -21, "gr"]], pr: [["l", -27, -40, -27, 48, 2.6], ["p", -24, -21]], hi: [["abs", "oblique"], []], tk: "gr",
    cue: "Cabo vindo do lado. Empurre as mãos à frente do peito sem deixar o tronco girar, segure e volte."
  });

  // ---------- CARDIO ----------
  function gait(o) {
    o = o || {};
    var amp = o.amp || 20, arm = o.arm == null ? 16 : o.arm;
    return function (t) {
      var w = 2 * Math.PI * t, s = Math.sin(w), c = Math.cos(w);
      function knee(cc) { return 6 + 36 * Math.pow(Math.max(0, cc), 1.6); }
      function toe(ss, cc) { return 16 * Math.max(0, -ss) * Math.max(0, cc + 0.3); }
      function foot(ss, cc) { return cc > 0 ? 4 * cc : toe(ss, cc); }   // ângulo absoluto do pé: quase plano no balanço
      var p = { x: 0, y: 2.6 * Math.abs(s) * amp / 20 - 0.4, tr: o.tr || 4, nk: -2, hp: amp * s, kn: knee(c), fw: foot(s, c), hp2: -amp * s, kn2: knee(-c), fw2: foot(-s, -c) };
      if (o.hang) { p.sh = p.tr; p.el = 3; p.sh2 = p.tr; p.el2 = 3; }
      else { p.sh = -arm * s; p.el = 20 + 12 * Math.max(0, s); p.sh2 = arm * s; p.el2 = 20 + 12 * Math.max(0, -s); }
      return p;
    };
  }
  def("walk", "caminhada", {
    fn: gait({}), base: 1.8, scroll: [48, -60, 60], hi: [["quad", "ham", "glute", "calf"], []], tk: "ft", th: 0.2,
    cue: "Passos naturais, braços soltos acompanhando. Postura alta e ritmo em que ainda dá para conversar."
  });
  def("treadmill", "caminhada", {
    fn: gait({ amp: 22 }), base: 1.6, scroll: [48.6, -30, 30], floor: 50.4, hi: [["quad", "ham", "glute", "calf"], []], tk: "ft", th: 0.2,
    pr: [["R", 2, 50.6, 64, 4, 0, "fr"], ["c", -29, 50.6, 2.6], ["c", 33, 50.6, 2.6], ["l", 30, 48, 36, -16, 2.4], ["R", 34, -18, 10, 4.4, -12, "fr"]],
    cue: "Caminhe no centro da esteira sem se apoiar no painel. Ajuste velocidade e inclinação aos poucos."
  });
  def("farmer", "caminhada", {
    fn: gait({ amp: 15, hang: 1 }), base: 1.8, scroll: [48, -60, 60], at: [["gr", "db"], ["gr2", "db"]],
    hi: [["forearm", "trap", "abs"], ["quad", "glute"]], tk: "ft", th: 0.2,
    cue: "Halteres pesados ao lado do corpo, ombros para trás e abdômen firme. Passos curtos e firmes."
  });
  def("bike", "bicicleta", {
    floor: 50,
    fn: function (t) {
      var a = 360 * t, C = V(15, 30.5), R = 9.2;
      function ped(g) { return [C.x + R * cos(g) - 3.6, C.y + R * sin(g) - 2.6]; }
      return { x: 0, y: 0, tr: 30, sp: 4, nk: -24, lik: ped(a), fw: 8 + 10 * sin(a), lik2: ped(a + 180), fw2: 8 + 10 * sin(a + 180), aik: [33, -17], aik2: [33, -17] };
    },
    base: 1.6, hi: [["quad", "glute"], ["calf", "ham"]], tk: "ft", th: 0.1,
    pr: [["R", -1, 7.6, 14, 3.6, 0, "pad"], ["l", 0, 9, 8, 30.5, 2.4], ["c", 15, 30.5, 12], ["c", 15, 30.5, 2.2], ["l", 8, 30.5, 30, -6, 2.4], ["l", 30, -6, 34, -17, 2.2], ["l", -6, 50, 34, 50, 2.6]],
    cue: "Ajuste o banco para o joelho ficar levemente dobrado embaixo. Pedale em ritmo constante com o tronco estável."
  });
  def("elliptical", "eliptico", {
    floor: 50,
    fn: function (t) {
      var a = 360 * t;
      function pd(g) { return [2 + 11 * cos(g), 40.4 + 3.4 * sin(g)]; }
      return { x: -1, y: 1 + 0.8 * sin(2 * a), tr: 6, lik: pd(a), lik2: pd(a + 180), fw: -4 * cos(a), fw2: 4 * cos(a), aik: [20 - 8 * cos(a), -12], aik2: [20 + 8 * cos(a), -12] };
    },
    base: 2, at: [["ft", "sled"], ["ft2", "sled"]], cab: [[30, 10, "gr", 1.8], [30, 10, "gr2", 1.8]], hi: [["quad", "glute", "ham"], ["calf", "delt"]], tk: "ft",
    pr: [["l", -22, 50, 40, 50, 2.6], ["l", 34, 50, 30, 4, 2.6], ["R", 30, -6, 8, 5, -10, "fr"]],
    cue: "Postura alta, pés inteiros nos pedais. Empurre e puxe as alças acompanhando o movimento das pernas."
  });
  def("jump_rope", "pular_corda", {
    fn: function (t) {
      var s = Math.sin(Math.PI * t), h = s * s;
      return { x: 0, y: 1 - 4 * h, tr: 2, lik: [0, 44.2 - 4 * h], fw: 18 * h, sh: 12, el: 62 };
    },
    rope: 1, base: 1.2, hi: [["calf"], ["quad", "delt"]], tk: "root", th: 0.5,
    cue: "Saltos baixos na ponta dos pés, joelhos levemente dobrados. Gire a corda com os punhos, não com os braços."
  });

  // ---------- MOBILIDADE ----------
  def("arm_circles", "mobilidade", {
    v: "f", floor: 50.6,
    fn: function (t) { var w = 2 * Math.PI * t; return { hpL: 5, shL: 88 + 12 * Math.sin(w), elL: 4, kuL: 0.93 + 0.07 * Math.cos(w), kfL: 0.93 + 0.07 * Math.cos(w) }; },
    base: 2.4, hi: [["delt"], ["trap"]], tk: "grL",
    cue: "Braços abertos na altura dos ombros. Faça círculos pequenos e controlados, aumentando aos poucos; depois inverta."
  });
  (function () {
    var b = { x: 0, y: 22.6, r: 78, hp: 78, kn: 90, fw: 175 }, S = shW(b), H = [S.x + 0.6, 47.4];
    def("cat_cow", "mobilidade", {
      A: ext(b, { tr: 8, sp: -14, nk: -26, aik: H }), B: ext(b, { tr: -10, sp: 22, nk: 26, aik: H }), base: 4,
      hi: [["lowerback", "abs"], ["upperback"]], tk: "hd", go: 0,
      cue: "Em quatro apoios. Arredonde as costas olhando para o umbigo (gato) e depois afunde a lombar olhando à frente (vaca)."
    });
  })();
  def("trunk_rot", "mobilidade", {
    v: "f", floor: 50.6,
    seq: [
      { hpL: 6, tr: 0, aikL: [0, -21], aikR: [0, -21] },
      { hpL: 6, tr: -6, nk: -8, aikL: [-17, -20], aikR: [-14, -20] },
      { hpL: 6, tr: 0, aikL: [0, -21], aikR: [0, -21] },
      { hpL: 6, tr: 6, nk: 8, aikL: [14, -20], aikR: [17, -20] }
    ],
    base: 3.6, hi: [["oblique"], ["abs"]], tk: "grL",
    cue: "Em pé, quadril parado. Gire o tronco devagar para um lado e para o outro, sem forçar no fim do movimento."
  });
  hinge("hip_hinge", "mobilidade", null, "Mãos no quadril, joelhos levemente dobrados. Leve o quadril para trás com a coluna reta e volte contraindo os glúteos.", [2.8, -10.5]);
  def("ankle_mob", "mobilidade", {
    uniL: 1, arel: "tl",
    A: { x: -6, y: 20, tr: 2, lik: [14, 45], lik2: [-30, 45.2], fw2: 172, aik: [2.6, -10.5] }, B: { x: 1.5, y: 19, tr: 6, lik: [14, 45], lik2: [-30, 45.2], fw2: 172, aik: [2.6, -10.5] },
    hi: [["calf"], ["quad"]], tk: "kn", base: 3.2,
    cue: "Meio ajoelhado. Leve o joelho da frente para a frente, por cima dos dedos, sem tirar o calcanhar do chão."
  });
  (function () {
    var b = { x: 0, y: 0, nk: -10, lik: [38, 23.4], fw: -66, hp2: 88, kn2: 88 };
    def("chair_stretch", "mobilidade", {
      uniL: 1, floor: 26.4,
      A: ext(b, { tr: -2, aik: [14, -6] }), B: ext(b, { tr: 36, sp: 2, aik: [28, 2] }), base: 4,
      pr: [["R", 2, 8.4, 22, 3.6, 0, "pad"], ["l", -9, 8, -9, -24, 2.4], ["l", -8, 10, -8, 26.4, 2.2], ["l", 11, 10, 11, 26.4, 2.2]],
      hi: [["ham"], ["calf"]], tk: "hd", go: 0,
      cue: "Na ponta da cadeira, calcanhar apoiado e joelho estendido. Incline o tronco pelo quadril com as costas retas e segure."
    });
  })();
  def("seated_fold", "mobilidade", {
    A: { x: 0, y: 41.4, lik: [40, 45], fw: -70, tr: -4, sh: 30, el: 10 }, B: { x: 0, y: 41.4, lik: [40, 45], fw: -70, tr: 42, sp: 14, nk: 10, sh: 70, el: 4 },
    base: 4, pr: [["R", -2, 47.2, 30, 1.6, 0, "pad"]], hi: [["ham", "lowerback"], ["calf"]], tk: "gr",
    cue: "Sentado na toalha, joelhos levemente dobrados. Incline o tronco à frente devagar, levando as mãos em direção aos pés."
  });

  // ---------- CORPO TODO / PADRÃO ----------
  (function () {
    var P0 = { x: 0, y: 0, r: 0, tr: 0, nk: 0, lik: [0, 45], fw: 0, aik: [0.6, 4.6] };
    var P1 = { x: -9, y: 24, r: 0, tr: 70, nk: -20, lik: [0, 45], fw: 0, aik: [16, 46.6] };
    var r = 72, S2 = V(16, 15), rt = sub(S2, scl(V(sin(r), -cos(r)), 27)), an = add(rt, scl(dn(r), 44.8));
    var P2 = { x: rt.x, y: rt.y, r: r, tr: 0, nk: 0, lik: [an.x, an.y], fw: 76, aik: [16, 46.6] };
    var P4 = { x: 0, y: -7, r: 0, tr: -2, nk: 0, lik: [0.6, 38.5], fw: 34, aik: [-1, -65] };
    def("burpee", "burpee", {
      seq: [P0, P1, P2, P1, P0, P4], base: 4.2, hi: [["pec", "quad", "abs", "glute"], ["delt", "tricep"]], tk: "root", th: 0.4,
      cue: "Agache e apoie as mãos, leve os pés para trás em prancha, volte agachando e salte com os braços para cima."
    });
  })();
  def("idle", "padrao", {
    A: hangA({ x: 0, y: 0, lik: [0, 45] }), B: hangA({ x: 0, y: -0.5, lik: [0, 45.5] }), iso: 1, base: 3.2,
    cue: "Demonstração genérica. Defina o músculo trabalhado no exercício para ver a animação correspondente."
  });

  // ------------------------------------------------------------------
  // Mapa explícito dos 85 exercícios de exercises.js
  // ------------------------------------------------------------------
  var MAP = {
    supino_reto_barra: "bench_bar", supino_inclinado_barra: "incl_bar", supino_reto_halter: "bench_db", supino_inclinado_halter: "incl_db",
    crucifixo_halter: "fly_db", crossover_cabo: "crossover", voador_peck_deck: "peckdeck", supino_maquina: "chest_press_mq", flexao_braco: "pushup",
    barra_fixa: "pullup", puxada_frontal: "pulldown", puxada_supinada: "pulldown_sup", remada_curvada_barra: "row_bar",
    remada_unilateral_halter: "row_db1", remada_baixa_cabo: "row_cable", remada_maquina: "row_mq", pulldown_braco_reto: "straight_pulldown",
    remada_cavalinho: "row_tbar", barra_australiana: "inv_row", levantamento_terra: "deadlift", encolhimento_halter: "shrug",
    desenvolvimento_halter: "ohp_db", desenvolvimento_militar: "ohp_bar", desenvolvimento_maquina: "ohp_mq", elevacao_lateral_halter: "lat_raise",
    elevacao_lateral_cabo: "lat_raise_cable", elevacao_frontal: "front_raise", crucifixo_inverso_maquina: "rev_fly", face_pull: "face_pull",
    rosca_direta_barra: "curl_bar", rosca_alternada: "curl_alt", rosca_martelo: "curl_hammer", rosca_scott: "curl_preacher", rosca_cabo: "curl_cable",
    rosca_concentrada: "curl_conc",
    triceps_corda: "tri_rope", triceps_testa: "skull", triceps_frances: "tri_oh", mergulho_banco: "bench_dip", triceps_coice: "kickback",
    supino_fechado: "bench_close", paralelas: "dips",
    agachamento_livre: "squat_bar", agachamento_goblet: "squat_goblet", leg_press_45: "legpress", cadeira_extensora: "leg_ext",
    agachamento_hack: "hack", afundo_halter: "lunge", agachamento_bulgaro: "bulgarian", subida_banco: "stepup",
    stiff_barra: "stiff_bar", terra_romeno_halter: "rdl_db", mesa_flexora: "leg_curl_lying", cadeira_flexora: "leg_curl_seated",
    elevacao_pelvica: "hip_thrust", ponte_gluteo: "glute_bridge", abducao_maquina: "abduction", gluteo_cabo: "cable_kickback", kettlebell_swing: "kb_swing",
    panturrilha_em_pe: "calf_stand", panturrilha_sentado: "calf_seated", panturrilha_leg_press: "calf_press", panturrilha_unilateral: "calf_single",
    prancha: "plank", elevacao_joelhos_barra: "hang_knee", abdominal_crunch: "crunch", abdominal_cabo: "cable_crunch",
    rotacao_russa: "russian_twist", roda_abdominal: "ab_wheel", elevacao_pernas: "leg_raise", pallof_press: "pallof",
    caminhada: "walk", esteira: "treadmill", bicicleta: "bike", eliptico: "elliptical", pular_corda: "jump_rope",
    circulos_bracos: "arm_circles", gato_vaca: "cat_cow", rotacao_tronco: "trunk_rot", dobradica_quadril: "hip_hinge",
    mobilidade_tornozelo: "ankle_mob", alongamento_cadeira: "chair_stretch", flexao_frontal_chao: "seated_fold",
    burpee: "burpee", caminhada_fazendeiro: "farmer"
  };

  // Exercícios criados pelo usuário: 1) palavras do nome, 2) grupo + equipamento, 3) grupo, 4) genérico
  var NAME_RULES = [
    [/supino incl/, "incl_bar"], [/supino fechado/, "bench_close"], [/supino.*maquina/, "chest_press_mq"], [/supino.*halter/, "bench_db"], [/supino/, "bench_bar"],
    [/crucifixo inv|voador inv|reverse fly/, "rev_fly"], [/crucifixo|fly\b/, "fly_db"], [/crossover/, "crossover"], [/voador|peck/, "peckdeck"],
    [/flexao de braco|flexoes|push ?up/, "pushup"], [/barra fixa|pull ?up|chin ?up/, "pullup"], [/australiana|inverted row/, "inv_row"],
    [/puxada.*supin/, "pulldown_sup"], [/pulldown.*reto|braco reto/, "straight_pulldown"], [/puxada|pulldown|pulley/, "pulldown"],
    [/cavalinho|barra t\b|t-bar/, "row_tbar"], [/remada.*(unilateral|serrote)/, "row_db1"], [/remada baixa|remada.*cabo/, "row_cable"],
    [/remada.*maquina/, "row_mq"], [/remada/, "row_bar"], [/terra romeno|rdl/, "rdl_db"], [/stiff/, "stiff_bar"], [/terra|deadlift/, "deadlift"],
    [/encolh|shrug/, "shrug"], [/desenvolvimento.*maquina/, "ohp_mq"], [/militar|desenvolvimento.*barra/, "ohp_bar"], [/desenvolv|shoulder press|arnold/, "ohp_db"],
    [/elevacao lateral.*cabo/, "lat_raise_cable"], [/elevacao lateral/, "lat_raise"], [/elevacao frontal/, "front_raise"], [/face ?pull/, "face_pull"],
    [/martelo|hammer/, "curl_hammer"], [/scott|preacher/, "curl_preacher"], [/rosca.*cabo/, "curl_cable"], [/concentrada/, "curl_conc"],
    [/rosca.*barra|rosca direta/, "curl_bar"], [/rosca|curl\b/, "curl_alt"], [/testa|skull/, "skull"], [/frances|overhead/, "tri_oh"],
    [/mergulho|bench dip/, "bench_dip"], [/paralela|\bdips?\b/, "dips"], [/coice.*(gluteo|perna)|gluteo.*coice/, "cable_kickback"], [/coice|kickback/, "kickback"],
    [/triceps|pushdown|pulley/, "tri_rope"], [/panturrilha.*leg press/, "calf_press"], [/leg ?press/, "legpress"], [/extensora/, "leg_ext"], [/hack/, "hack"],
    [/bulgaro/, "bulgarian"], [/afundo|lunge|passada|avanco/, "lunge"], [/step|subida/, "stepup"], [/goblet/, "squat_goblet"],
    [/agachamento livre|agachamento.*barra/, "squat_bar"], [/agach|squat/, "squat_bw"], [/flexora.*sentad|cadeira flexora/, "leg_curl_seated"], [/flexora|leg curl/, "leg_curl_lying"],
    [/hip thrust|elevacao pelvica/, "hip_thrust"], [/ponte/, "glute_bridge"], [/abducao/, "abduction"], [/swing/, "kb_swing"],
    [/panturrilha.*sentad/, "calf_seated"], [/panturrilha.*(unilateral|degrau)/, "calf_single"], [/panturrilha|calf/, "calf_stand"],
    [/prancha|plank/, "plank"], [/elevacao de joelhos|joelhos na barra/, "hang_knee"], [/elevacao de pernas|leg raise/, "leg_raise"],
    [/abdominal.*(cabo|polia)/, "cable_crunch"], [/abdominal|crunch/, "crunch"], [/russa|twist/, "russian_twist"], [/roda|wheel|rollout/, "ab_wheel"],
    [/pallof/, "pallof"], [/esteira|treadmill/, "treadmill"], [/bicicleta|bike|spinning/, "bike"], [/eliptico/, "elliptical"], [/corda/, "jump_rope"],
    [/fazendeiro|farmer/, "farmer"], [/caminhada|walk|corrida/, "walk"], [/burpee/, "burpee"], [/circulo/, "arm_circles"], [/gato|vaca/, "cat_cow"],
    [/rotacao.*tronco/, "trunk_rot"], [/dobradica|good morning/, "hip_hinge"], [/tornozelo/, "ankle_mob"], [/alongamento|cadeira/, "chair_stretch"]
  ];
  var GROUP_EQ = {
    peito: { barra: "bench_bar", halter: "bench_db", maquina: "chest_press_mq", cabo: "crossover", peso_corporal: "pushup", kettlebell: "bench_db", _: "bench_bar" },
    costas: { barra: "row_bar", halter: "row_db1", maquina: "row_mq", cabo: "pulldown", peso_corporal: "pullup", kettlebell: "row_db1", _: "row_bar" },
    ombros: { barra: "ohp_bar", halter: "ohp_db", maquina: "ohp_mq", cabo: "lat_raise_cable", kettlebell: "ohp_db", _: "lat_raise" },
    biceps: { barra: "curl_bar", halter: "curl_alt", maquina: "curl_preacher", cabo: "curl_cable", _: "curl_alt" },
    triceps: { barra: "skull", halter: "tri_oh", maquina: "tri_rope", cabo: "tri_rope", peso_corporal: "bench_dip", _: "tri_rope" },
    quadriceps: { barra: "squat_bar", halter: "lunge", maquina: "legpress", kettlebell: "squat_goblet", _: "squat_bw" },
    posterior: { barra: "stiff_bar", halter: "rdl_db", maquina: "leg_curl_lying", kettlebell: "rdl_db", cabo: "cable_kickback", _: "hip_hinge" },
    gluteos: { barra: "hip_thrust", halter: "hip_thrust", maquina: "abduction", cabo: "cable_kickback", kettlebell: "kb_swing", _: "glute_bridge" },
    panturrilha: { maquina: "calf_stand", _: "calf_single" },
    core: { cabo: "cable_crunch", peso_corporal: "crunch", _: "plank" },
    cardio: { maquina: "treadmill", _: "walk" },
    mobilidade: { _: "hip_hinge" },
    corpo_todo: { halter: "farmer", kettlebell: "kb_swing", _: "burpee" }
  };
  function resolve(ex) {
    if (typeof ex === "string") ex = { id: ex };
    ex = ex || {};
    if (ex.id && has.call(MAP, ex.id)) return { key: MAP[ex.id], exact: true, via: "id" };
    var n = norm(ex.nome), i;
    if (n) for (i = 0; i < NAME_RULES.length; i++) if (NAME_RULES[i][0].test(n)) return { key: NAME_RULES[i][1], exact: false, via: "nome" };
    var g = GROUP_EQ[ex.grupo];
    if (g) return { key: g[ex.eq] || g._, exact: false, via: "grupo" };
    return { key: "idle", exact: false, via: "padrao" };
  }

  // ------------------------------------------------------------------
  // Render
  // ------------------------------------------------------------------
  var injected = {};
  function injectKF(kf) {
    if (typeof document === "undefined" || !document.head) return;
    var css = "", k, el;
    for (k in kf) if (has.call(kf, k) && !injected[k]) { injected[k] = 1; css += kf[k]; }
    if (!css) return;
    el = document.getElementById("rm-kf");
    if (!el) { el = document.createElement("style"); el.id = "rm-kf"; document.head.appendChild(el); }
    el.appendChild(document.createTextNode(css));
  }
  function thumbT(a) { return a.th != null ? a.th : a.mode === "ab" ? 0.5 : 0.25; }
  function baseDur(a) { return a.base || 2.8; }

  function render(a, ex, o) {
    var anim = !!o.anim, times = anim ? timesOf(a) : [o.t != null ? o.t : thumbT(a)];
    var frames = times.map(function (t) { return solve(a, poseAt(a, t)); });
    var ctx = { frames: frames, times: times, anim: anim, kf: {}, pre: "rm-" + a.key + "-" };
    var hi = highlight(a, ex);
    var stage = o.mode === "stage";
    var fig = a.v === "s" ? buildSide(ctx, a, hi) : buildFront(ctx, a, hi, a.v === "b");
    var inner = props(a.pr) + cables(ctx, a) + fig + overlays(ctx, a) + (stage ? guide(ctx, a) : "");
    var bctx = ctx;
    if (!anim && stage) bctx = { frames: timesOf(a).map(function (t) { return solve(a, poseAt(a, t)); }), times: timesOf(a) };
    var bb = bbox(bctx, a, { props: stage });
    if (stage && a.tk && !a.iso) {
      var gpts = [];
      bctx.frames.forEach(function (f) { var p = trackPt(f, a.tk); gpts.push(p); });
      gpts.forEach(function (p) { var m = a.go === 0 ? 2 : (a.go || 7) + 3; if (p.x - m < bb.x0) bb.x0 = p.x - m; if (p.x + m > bb.x1) bb.x1 = p.x + m; if (p.y - m < bb.y0) bb.y0 = p.y - m; if (p.y + m > bb.y1) bb.y1 = p.y + m; });
    }
    var W = stage ? 320 : 64, H = stage ? 200 : 64, pad = stage ? 8 : 3;
    var bw = bb.x1 - bb.x0 + pad * 2, bh = bb.y1 - bb.y0 + pad * 2;
    var s = Math.min(W / bw, H / bh);
    var tx = (W - (bb.x1 - bb.x0) * s) / 2 - bb.x0 * s, ty = (H - (bb.y1 - bb.y0) * s) / 2 - bb.y0 * s;
    var floor = typeof a.floor === "number" ? '<path class="rm-floor" d="M-400,' + r2(a.floor) + 'H400"/>' : "";
    var scroll = a.scroll ? '<g class="rm-scroll"><path class="rm-tick" d="' + ticks(a.scroll) + '"/></g>' : "";
    var cls = "rm-svg " + (stage ? "rm-stage-svg" : "rm-thumb") + (anim ? " rm-anim" : "") + (o.paused ? " is-paused" : "");
    var a11y = o.title ? ' role="img" aria-label="' + esc(o.title) + '"' : ' aria-hidden="true" focusable="false"';
    var size = stage ? "" : ' width="' + (o.size || 44) + '" height="' + (o.size || 44) + '"';
    var tile = stage ? "" : '<rect class="rm-tile" width="64" height="64" rx="15"/>';
    if (anim) injectKF(ctx.kf);
    return {
      kf: ctx.kf,
      svg: '<svg class="' + cls + '" viewBox="0 0 ' + W + " " + H + '"' + size + ' style="--rm-base:' + baseDur(a) + 's" data-rm-key="' + a.key + '" xmlns="http://www.w3.org/2000/svg"' + a11y + ">" +
        tile + '<g transform="translate(' + r2(tx) + " " + r2(ty) + ") scale(" + r2(s * 100) / 100 + ')">' + floor + scroll + inner + "</g></svg>"
    };
  }
  function ticks(sc) {
    var d = "", x;
    for (x = sc[1] - 36; x <= sc[2] + 36; x += 12) d += "M" + x + "," + sc[0] + "h5";
    return d;
  }

  function exObj(ex) {
    if (typeof ex === "string") {
      var list = root.RITMO_EXERCISES || [], i;
      for (i = 0; i < list.length; i++) if (list[i].id === ex) return list[i];
      return { id: ex, nome: ex };
    }
    return ex || {};
  }
  var THUMB_CACHE = {}, THUMB_N = 0;
  function thumb(ex, opts) {
    opts = opts || {};
    ex = exObj(ex);
    ensureSprite();
    var r = resolve(ex), a = AR[r.key];
    var anim = !!opts.animate && !reducedMotion();
    if (anim || opts.title) return render(a, ex, { anim: anim, size: opts.size || 44, title: opts.title }).svg;
    var ck = a.key + "|" + (r.exact ? 1 : 0) + "|" + (ex.grupo || "") + "|" + (ex.sec || []).join(",") + "|" + (opts.size || 44);
    if (!has.call(THUMB_CACHE, ck)) {
      if (++THUMB_N > 400) { THUMB_CACHE = {}; THUMB_N = 1; }
      THUMB_CACHE[ck] = render(a, ex, { anim: false, size: opts.size || 44 }).svg;
    }
    return THUMB_CACHE[ck];
  }
  function playIcon(size) {
    if (root.RITMO_SVG && root.RITMO_SVG.icon) return root.RITMO_SVG.icon("play", { size: size });
    return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" aria-hidden="true" focusable="false"><path d="M7.5 4.8v14.4L19 12 7.5 4.8Z" fill="currentColor"/></svg>';
  }
  function pauseIcon(size) {
    if (root.RITMO_SVG && root.RITMO_SVG.icon) return root.RITMO_SVG.icon("pause", { size: size, strokeWidth: 2.4 });
    return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" aria-hidden="true" focusable="false"><path d="M8.5 5v14M15.5 5v14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  }
  function thumbButton(ex, opts) {
    opts = opts || {};
    ex = exObj(ex);
    return '<button type="button" class="rm-thumb-btn' + (opts.cls ? " " + esc(opts.cls) : "") + '" data-tact="' + esc(opts.tact || "ex-demo") + '" data-id="' + esc(ex.id) + '" aria-label="Como executar: ' + esc(ex.nome || "exercício") + '">' +
      thumb(ex, opts) + '<span class="rm-badge" aria-hidden="true">' + playIcon(9) + "</span></button>";
  }
  function stageSvg(ex, opts) {
    opts = opts || {};
    ex = exObj(ex);
    ensureSprite();
    var r = resolve(ex), a = AR[r.key];
    return render(a, ex, { anim: true, mode: "stage", paused: !!opts.paused, title: opts.title || ("Demonstração animada: " + (ex.nome || "exercício")) }).svg;
  }

  var GROUP_LABEL = { peito: "Peito", costas: "Costas", ombros: "Ombros", biceps: "Bíceps", triceps: "Tríceps", quadriceps: "Quadríceps", posterior: "Posterior de coxa", gluteos: "Glúteos", panturrilha: "Panturrilha", core: "Core / abdômen", cardio: "Cardio", mobilidade: "Mobilidade", corpo_todo: "Corpo todo" };
  var EQ_LABEL = { barra: "Barra", halter: "Halter", maquina: "Máquina", cabo: "Cabo / polia", peso_corporal: "Peso corporal", kettlebell: "Kettlebell" };
  function gLabel(g) { var K = root.RITMO_SVG; return (K && K.GROUPS && K.GROUPS[g]) || GROUP_LABEL[g] || "Sem grupo"; }
  function eLabel(e) { var K = root.RITMO_SVG; return (K && K.EQUIP && K.EQUIP[e]) || EQ_LABEL[e] || "Outro"; }

  // Preferências da sessão (velocidade e vista) para o palco não "esquecer" ao re-renderizar.
  var PREF = { slow: false, view: "move" };
  function stageHtml(ex, opts) {
    opts = opts || {};
    ex = exObj(ex);
    var r = resolve(ex), a = AR[r.key], rm = reducedMotion(), K = root.RITMO_SVG, mv = PREF.view !== "musc";
    var hi = highlight(a, ex), heat = {};
    Object.keys(hi.s).forEach(function (rg) { var g = REGION_GROUP[rg]; if (g) heat[g] = Math.max(heat[g] || 0, 1); });
    Object.keys(hi.p).forEach(function (rg) { var g = REGION_GROUP[rg]; if (g) heat[g] = 2; });
    var musc = K && K.bodyMap ? K.bodyMap(heat, { title: "Músculos trabalhados: " + gLabel(ex.grupo) }) : "";
    var sec = (ex.sec || []).filter(function (g) { return g && g !== ex.grupo; }).map(gLabel);
    var tags = '<span class="tag treino">' + esc(gLabel(ex.grupo)) + '</span><span class="tag">' + esc(eLabel(ex.eq)) + "</span>" +
      (sec.length ? '<span class="tag">Também: ' + esc(sec.join(", ")) + "</span>" : "") +
      (a.iso ? '<span class="tag">Isométrico</span>' : "") +
      (!r.exact ? '<span class="tag warn">Demonstração aproximada</span>' : "");
    var knee = ex.joelho ? '<div class="knee-banner rm-knee" role="note">' + (K ? K.icon("joelho", { size: 20 }) : "") + "<span>" + esc(opts.kneeText || "Atenção ao joelho: use uma amplitude confortável e pare se doer.") + "</span></div>" : "";
    return '<div class="rm-stage-wrap" data-rm-stage data-rm-ex="' + esc(ex.id) + '">' +
      '<div class="segmented rm-seg" role="radiogroup" aria-label="Vista da demonstração">' +
      '<button type="button" role="radio" aria-checked="' + mv + '" data-rm="view" data-v="move">Movimento</button>' +
      '<button type="button" role="radio" aria-checked="' + !mv + '" data-rm="view" data-v="musc">Músculos</button></div>' +
      '<div class="rm-stage">' +
      '<div class="rm-pane rm-pane-move" data-rm-pane="move"' + (mv ? "" : " hidden") + ">" + stageSvg(ex, { paused: rm }).replace('class="rm-svg ', 'class="rm-svg' + (PREF.slow ? " is-slow" : "") + " ") + "</div>" +
      '<div class="rm-pane rm-pane-musc" data-rm-pane="musc"' + (mv ? " hidden" : "") + ">" + musc + "</div>" +
      '<div class="rm-ctrl" data-rm-ctrl' + (mv ? "" : " hidden") + ">" +
      '<button type="button" class="rm-play" data-rm="play" aria-label="' + (rm ? "Tocar animação" : "Pausar animação") + '">' + (rm ? playIcon(18) : pauseIcon(18)) + "</button>" +
      '<div class="rm-speed" role="group" aria-label="Velocidade da animação">' +
      '<button type="button" data-rm="speed" data-v="0.5" aria-pressed="' + PREF.slow + '">0,5×</button>' +
      '<button type="button" data-rm="speed" data-v="1" aria-pressed="' + !PREF.slow + '">1×</button>' +
      "</div></div></div>" +
      '<div class="row-wrap rm-tags">' + tags + "</div>" +
      (ex.dica ? '<p class="rm-dica"><strong>Lembrete:</strong> ' + esc(ex.dica) + "</p>" : "") +
      '<p class="rm-cue">' + esc(a.cue || "") + "</p>" + knee +
      "</div>";
  }

  function bindStage(scope) {
    if (!scope || !scope.querySelectorAll) return;
    var list = [];
    if (scope.matches && scope.matches("[data-rm-stage]")) list.push(scope);
    Array.prototype.forEach.call(scope.querySelectorAll("[data-rm-stage]"), function (el) { list.push(el); });
    list.forEach(function (w) {
      if (w._rmBound) return;
      w._rmBound = true;
      w.addEventListener("click", function (e) {
        var b = e.target && e.target.closest ? e.target.closest("[data-rm]") : null;
        if (!b || !w.contains(b)) return;
        var svg = w.querySelector(".rm-stage-svg"), act = b.getAttribute("data-rm");
        if (act === "view") {
          var v = b.getAttribute("data-v");
          PREF.view = v;
          Array.prototype.forEach.call(w.querySelectorAll('[data-rm="view"]'), function (x) { x.setAttribute("aria-checked", x === b ? "true" : "false"); });
          Array.prototype.forEach.call(w.querySelectorAll("[data-rm-pane]"), function (p) { p.hidden = p.getAttribute("data-rm-pane") !== v; });
          var ctrl = w.querySelector("[data-rm-ctrl]");
          if (ctrl) ctrl.hidden = v !== "move";
        } else if (act === "play" && svg) {
          var paused = !svg.classList.contains("is-paused");
          svg.classList.toggle("is-paused", paused);
          if (!paused && reducedMotion()) svg.classList.add("rm-force");
          b.setAttribute("aria-label", paused ? "Tocar animação" : "Pausar animação");
          b.innerHTML = paused ? playIcon(18) : pauseIcon(18);
        } else if (act === "speed" && svg) {
          var slow = b.getAttribute("data-v") === "0.5";
          PREF.slow = slow;
          svg.classList.toggle("is-slow", slow);
          Array.prototype.forEach.call(w.querySelectorAll('[data-rm="speed"]'), function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        }
      });
    });
    observe(scope);
  }

  var IO = null, watched = [];
  function observe(scope) {
    if (!scope || !scope.querySelectorAll || typeof root.IntersectionObserver !== "function") return;
    if (!IO) {
      IO = new root.IntersectionObserver(function (entries) {
        entries.forEach(function (en) { en.target.classList.toggle("rm-off", !en.isIntersecting); });
      }, { rootMargin: "80px" });
    }
    watched = watched.filter(function (el) { if (el.isConnected) return true; IO.unobserve(el); return false; });
    Array.prototype.forEach.call(scope.querySelectorAll("svg.rm-anim"), function (el) {
      if (el._rmObs) return;
      el._rmObs = true;
      watched.push(el);
      IO.observe(el);
    });
  }

  function keyframesCss(key) {
    var a = AR[key];
    if (!a) return "";
    var kf = render(a, null, { anim: true, mode: "stage" }).kf, out = "", k;
    for (k in kf) if (has.call(kf, k)) out += kf[k];
    return out;
  }
  function frame(key, t, opts) {
    opts = opts || {};
    var a = AR[key];
    if (!a) return "";
    return render(a, opts.ex || null, { anim: false, mode: opts.stage ? "stage" : "thumb", t: t, size: opts.size || 96 }).svg;
  }

  function coverage(list) {
    var out = { total: 0, mapped: 0, missing: [], invalid: [], archetypes: AR_ORDER.length, families: Object.keys(FAMILIES).length, used: {} };
    (list || []).forEach(function (ex) {
      out.total++;
      var key = has.call(MAP, ex.id) ? MAP[ex.id] : null;
      if (!key || !AR[key]) { out.missing.push(ex.id); return; }
      out.mapped++;
      out.used[key] = (out.used[key] || 0) + 1;
      try {
        var a = AR[key];
        var s = render(a, ex, { anim: false, size: 44 }).svg + render(a, ex, { anim: true, size: 44 }).svg + render(a, ex, { anim: true, mode: "stage" }).svg + keyframesCss(key);
        if (/NaN|undefined|Infinity/.test(s) || s.indexOf("<svg") < 0) out.invalid.push(ex.id);
      } catch (e) {
        out.invalid.push(ex.id + ": " + e.message);
      }
    });
    out.ok = out.total > 0 && out.mapped === out.total && !out.invalid.length;
    return out;
  }

  root.RITMO_MOTION = {
    version: VERSION,
    MAP: MAP,
    archetypes: function () { return AR_ORDER.slice(); },
    families: function () { return Object.keys(FAMILIES); },
    resolve: resolve,
    thumb: thumb,
    thumbButton: thumbButton,
    stageSvg: stageSvg,
    stageHtml: stageHtml,
    bindStage: bindStage,
    observe: observe,
    coverage: coverage,
    frame: frame,
    keyframesCss: keyframesCss,
    sprite: sprite,
    ensureSprite: ensureSprite,
    reducedMotion: reducedMotion,
    _solve: function (key, t) { var a = AR[key]; return a ? solve(a, poseAt(a, t)) : null; },
    _arch: function (key) { return AR[key] || null; },
    _pose: function (key, t) { var a = AR[key]; return a ? poseAt(a, t) : null; },
    _times: function (key) { var a = AR[key]; return a ? timesOf(a) : []; }
  };
})(typeof window !== "undefined" ? window : this);
