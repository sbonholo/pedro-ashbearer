/* TutorialKit: the first-play tutorial, one small file used by every game. Three steps at most, just the basics.
   Nothing is tracked. It draws in its own shadow root, so the game's styles and the tutorial's never touch.
     TutorialKit.init({key, lang, theme, sfx})   once, at start. key: where "seen" is saved (localStorage).
                                                 lang: () => 'en' | 'pt' | 'es'. sfx: k => 0 ('step' | 'done')
     TutorialKit.isNew(hasSave)                  true for a player who never saw it and has no save.
                                                 A returning player (hasSave) is marked as seen, for good.
     TutorialKit.run(steps, {onDone, replay})    shows the steps. onDone(skipped) runs once at the end.
                                                 A coach run left halfway goes on from the same step next time.
     TutorialKit.back()                          Android Back: closes an open card and returns true. With a coach
                                                 bubble it returns false: Back keeps its normal job in the game.
     TutorialKit.active()                        true from run() until onDone.
   A step is one of two kinds:
     card   {title, text, art}                   a picture card over the game (pause the game under it).
                                                 art: SVG/HTML text, an image/canvas element or () => either.
                                                 gesture: a moving hand over the art (see G below).
     coach  {text, done, at, gesture}            a small bubble while the player really plays. Moves on by itself
                                                 when done() is true. at: selector, element or () => {x,y,w,h}
                                                 to point at. side: 'top' | 'bottom' pins the bubble.
                                                 ready: () => bool, waits hidden until true. After `wait`
                                                 seconds (12) a Next button appears, so nobody gets stuck.
   gesture: 'tap' | 'hold' | 'dragx' | 'dragy' | 'drag' | 'swipeup' | 'swipedown' | 'swipex' */
(function () {
  'use strict';
  var T = {
    en: { next: 'Next', go: "Let's go!", skip: 'Skip', step: 'Step {a} of {b}' },
    pt: { next: 'Próximo', go: 'Vamos lá!', skip: 'Pular', step: 'Passo {a} de {b}' },
    es: { next: 'Siguiente', go: '¡Vamos!', skip: 'Saltar', step: 'Paso {a} de {b}' }
  };
  var cfg = { key: 'tutorial-seen', lang: null, theme: {}, sfx: null };
  var host = null, root = null, run = null, raf = 0, memo = false;
  var HAND = '<svg class="hand" viewBox="0 0 48 56" aria-hidden="true"><path d="M17 30V9.5a4.5 4.5 0 0 1 9 0V24l1.2-.2c2-.3 3.6.6 4.2 2.1 2-.7 4 .1 4.8 1.9 2.6-.7 5.3 1 5.3 4V40c0 7.5-5 13-12.5 13h-3c-4.2 0-7.3-1.7-9.7-5L7.6 36.5c-1.2-1.8-.8-4 .9-5.2 1.7-1.2 3.9-.8 5.3.8z" fill="#fff" stroke="#1b2230" stroke-width="2.6" stroke-linejoin="round"/></svg>';
  var CSS = '' +
    ':host{all:initial}*{box-sizing:border-box;margin:0}' +
    '.v{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;font-family:var(--tk-font);color:var(--tk-ink);' +
    'padding:calc(max(env(safe-area-inset-top,0px),var(--safe-area-inset-top,0px)) + 14px) calc(max(env(safe-area-inset-right,0px),var(--safe-area-inset-right,0px)) + 14px) calc(max(env(safe-area-inset-bottom,0px),var(--safe-area-inset-bottom,0px)) + 14px) calc(max(env(safe-area-inset-left,0px),var(--safe-area-inset-left,0px)) + 14px);-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}' +
    '.v.card{background:var(--tk-dim);touch-action:none;animation:f .2s}.v.coach{pointer-events:none}' +
    '.b{background:var(--tk-bg);border:var(--tk-line);border-radius:var(--tk-radius);box-shadow:0 14px 40px rgba(0,0,0,.45)}' +
    '.card .b{width:min(400px,100%);max-height:100%;overflow:auto;padding:18px;text-align:center;animation:p .28s cubic-bezier(.2,1.3,.5,1)}' +
    '.art{position:relative;height:min(200px,32vh);border-radius:calc(var(--tk-radius) - 6px);background:var(--tk-stage);overflow:hidden;display:flex;align-items:center;justify-content:center;margin-bottom:14px}' +
    '.art>svg:not(.hand),.art>img,.art>canvas{width:100%;height:100%;object-fit:contain;display:block}' +
    'h2{font:800 23px/1.2 var(--tk-font);letter-spacing:var(--tk-track,0)}p{font:500 17px/1.4 var(--tk-font);margin-top:6px;text-wrap:balance}' +
    '.f{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:16px}' +
    '.d{display:flex;gap:7px}.d i{width:9px;height:9px;border-radius:9px;background:currentColor;opacity:.28;transition:.2s}.d i.on{opacity:1;background:var(--tk-accent);width:22px}.d i.ok{opacity:.8;background:var(--tk-accent)}' +
    'button{font:700 17px/1 var(--tk-font);color:inherit;background:none;border:0;min-height:48px;min-width:48px;padding:0 14px;cursor:pointer;pointer-events:auto;touch-action:manipulation;border-radius:calc(var(--tk-radius) - 4px)}' +
    'button.n{background:var(--tk-accent);color:var(--tk-on);padding:0 22px;box-shadow:inset 0 -3px 0 rgba(0,0,0,.18)}button.n:active{transform:translateY(1px)}button.s{opacity:.75;font-weight:600;font-size:16px}' +
    'button:focus-visible{outline:3px solid var(--tk-accent);outline-offset:2px}' +
    '.coach .b{position:absolute;left:50%;transform:translateX(-50%);width:min(430px,calc(100% - 24px - max(env(safe-area-inset-left,0px),var(--safe-area-inset-left,0px)) - max(env(safe-area-inset-right,0px),var(--safe-area-inset-right,0px))));padding:10px 8px 10px 16px;display:grid;grid-template-columns:1fr auto;align-items:center;gap:2px 8px;animation:f .25s}' +
    '.coach .b p{margin:0;font-weight:650;font-size:17px;line-height:1.3;text-wrap:pretty}.coach .d{grid-column:1;margin-top:4px}.coach .d i{height:6px;width:6px}.coach .d i.on{width:16px}' +
    '.coach .q{grid-column:2;grid-row:1/3;display:flex}.coach .b.yes{border-color:var(--tk-accent)}' +
    '.hand{position:absolute;width:46px;height:54px;left:0;top:0;pointer-events:none;filter:drop-shadow(0 3px 5px rgba(0,0,0,.45))}' +
    '.art .hand{left:calc(50% - 8px);top:46%}' +
    '.ring{position:absolute;border:3px solid var(--tk-accent);border-radius:14px;animation:r 1.2s ease-in-out infinite;pointer-events:none}' +
    '.g-tap{animation:tap 1.2s ease-in-out infinite}.g-hold{animation:hold 2.2s ease-in-out infinite}.g-dragx,.g-drag{animation:dx 2.2s ease-in-out infinite}.g-drag{animation-name:dxy}.g-dragy{animation:dy 2.2s ease-in-out infinite}' +
    '.g-swipeup{animation:su 1.5s ease-out infinite}.g-swipedown{animation:sd 1.5s ease-out infinite}.g-swipex{animation:sx 1.5s ease-out infinite}' +
    '@keyframes f{from{opacity:0}}@keyframes p{from{opacity:0;transform:scale(.92)}}@keyframes r{50%{opacity:.35;transform:scale(1.05)}}' +
    '@keyframes tap{0%,100%{translate:0 10px}45%,60%{translate:0 0;scale:.88}}@keyframes hold{0%,100%{translate:0 12px}20%,80%{translate:0 0;scale:.88}}' +
    '@keyframes dx{0%,100%{translate:-64px 0}50%{translate:64px 0}}@keyframes dy{0%,100%{translate:0 -40px}50%{translate:0 40px}}@keyframes dxy{0%,100%{translate:-56px 14px}25%{translate:0 -26px}50%{translate:56px 14px}75%{translate:0 30px}}' +
    '@keyframes su{0%{translate:0 40px;opacity:0}20%{opacity:1}70%{translate:0 -46px;opacity:1}100%{translate:0 -56px;opacity:0}}@keyframes sd{0%{translate:0 -40px;opacity:0}20%{opacity:1}70%{translate:0 46px;opacity:1}100%{translate:0 56px;opacity:0}}' +
    '@keyframes sx{0%{translate:-50px 0;opacity:0}20%{opacity:1}70%{translate:50px 0;opacity:1}100%{translate:60px 0;opacity:0}}' +
    '@media (min-width:700px) and (min-height:700px){.card .b{width:480px;padding:24px}.art{height:250px}h2{font-size:28px}p{font-size:20px}.coach .b{width:520px}.coach .b p{font-size:20px}button{font-size:19px}}' +
    '@media (max-height:460px){.card .b{width:min(640px,100%);display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);column-gap:18px;text-align:left;padding:14px}.art{height:auto;min-height:150px;grid-row:1/4;margin:0}h2{font-size:20px;align-self:end}p{font-size:16px}.f{margin-top:8px}.noart .b{display:block}}' +
    '@media (max-width:340px){h2{font-size:20px}p,.coach .b p{font-size:16px}button.n{padding:0 16px}}' +
    '@media (prefers-reduced-motion:reduce){*{animation-duration:.01s!important;animation-iteration-count:1!important}}';

  function lang() {
    var l = ''; try { l = cfg.lang ? (typeof cfg.lang === 'function' ? cfg.lang() : cfg.lang) : navigator.language; } catch (e) {}
    l = String(l || 'en').slice(0, 2).toLowerCase(); return T[l] ? l : 'en';
  }
  function tr(k) { return T[lang()][k]; }
  function val(v) { return typeof v === 'function' ? v() : v; }
  function sfx(k) { try { if (cfg.sfx) cfg.sfx(k); } catch (e) {} }
  function get() { try { return localStorage.getItem(cfg.key); } catch (e) { return memo ? '1' : null; } }
  function seen() { return get() === '1'; }
  function mark() { memo = true; try { localStorage.setItem(cfg.key, '1'); } catch (e) {} }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  function mount() {
    if (host) return;
    host = document.createElement('div'); host.id = 'tutorial-kit';
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483000;pointer-events:none;display:none';
    root = host.attachShadow({ mode: 'open' });
    var t = cfg.theme, v = {
      font: t.font || 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif', bg: t.bg || '#fff', ink: t.ink || '#1b2230',
      accent: t.accent || '#2f7bff', on: t.on || '#fff', line: t.line || '0', radius: t.radius || '20px',
      stage: t.stage || 'rgba(127,127,127,.14)', dim: t.dim || 'rgba(8,12,24,.62)', track: t.track || '0'
    }, vars = ':host{';
    for (var k in v) vars += '--tk-' + k + ':' + v[k] + ';';
    var st = el('style'); st.textContent = CSS + vars + '}'; root.appendChild(st);
    /* the card owns every touch and key while it is open, so the game under it never moves */
    ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchmove', 'touchend', 'mousedown', 'mouseup', 'click', 'wheel'].forEach(function (n) {
      host.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true });
    });
    (document.body || document.documentElement).appendChild(host);
  }
  function onKey(e) {
    if (!run) return;
    if (run.kind !== 'card') return; /* a coach bubble never takes the player's keys */
    if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); if (e.type === 'keydown') finish(true); return; }
    e.stopPropagation();
    if (e.type === 'keydown' && !e.repeat && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight')) {
      e.preventDefault(); if (root.activeElement && root.activeElement.className === 's' && e.key !== 'ArrowRight') finish(true); else next();
    }
  }
  function dots() {
    var d = el('div', 'd'); d.setAttribute('aria-hidden', 'true');
    run.steps.forEach(function (s, i) { d.appendChild(el('i', i === run.i ? 'on' : i < run.i ? 'ok' : '')); }); return d;
  }
  function btn(cls, txt, fn) {
    var b = el('button', cls, txt); b.type = 'button'; var t0 = performance.now();
    b.onclick = function () { if (performance.now() - t0 > 250) fn(); }; /* a double tap never skips a step */
    return b;
  }
  function draw() {
    cancelAnimationFrame(raf); if (run.view) run.view.remove();
    var s = run.steps[run.i], last = run.i === run.steps.length - 1, coach = typeof s.done === 'function';
    run.kind = coach ? 'coach' : 'card'; run.t0 = performance.now(); run.shown = 0; run.yes = 0; run.ring = run.hand = null;
    var v = run.view = el('div', 'v ' + run.kind), b = run.box = el('div', 'b');
    b.setAttribute('role', coach ? 'status' : 'dialog');
    b.setAttribute('aria-label', tr('step').replace('{a}', run.i + 1).replace('{b}', run.steps.length));
    if (coach) {
      if (!seen()) try { localStorage.setItem(cfg.key, 'p' + run.i); } catch (e) {} /* where to go on after a break */
      b.appendChild(el('p', '', val(s.text))); b.appendChild(dots());
      var q = run.q = el('div', 'q'); q.appendChild(btn('s', tr('skip'), function () { finish(true); })); b.appendChild(q);
      v.appendChild(b); host.style.pointerEvents = 'none'; v.style.visibility = 'hidden';
      root.appendChild(v); raf = requestAnimationFrame(tick);
    } else {
      b.setAttribute('aria-modal', 'true');
      var a = val(s.art);
      if (a) {
        var art = el('div', 'art'); if (typeof a === 'string') art.innerHTML = a; else art.appendChild(a);
        if (s.gesture) { art.insertAdjacentHTML('beforeend', HAND); art.lastChild.classList.add('g-' + s.gesture); }
        b.appendChild(art);
      } else v.classList.add('noart');
      b.appendChild(el('h2', '', val(s.title))); b.appendChild(el('p', '', val(s.text)));
      var f = el('div', 'f'); f.appendChild(btn('s', tr('skip'), function () { finish(true); })); f.appendChild(dots());
      var n = btn('n', last ? (val(run.o.go) || tr('go')) : tr('next'), next); f.appendChild(n);
      if (last) f.firstChild.style.visibility = 'hidden';
      b.appendChild(f); v.appendChild(b); host.style.pointerEvents = 'auto'; root.appendChild(v);
      try { n.focus({ preventScroll: true }); } catch (e) {}
    }
  }
  function rectOf(at) {
    var r = null; try { r = typeof at === 'function' ? at() : at; if (typeof r === 'string') r = document.querySelector(r); } catch (e) { r = null; }
    if (r && r.getBoundingClientRect) { var c = r.getBoundingClientRect(); r = c.width && c.height ? { x: c.left, y: c.top, w: c.width, h: c.height, box: 1 } : null; }
    return r;
  }
  function tick(now) {
    if (!run || run.kind !== 'coach') return;
    raf = requestAnimationFrame(tick);
    var s = run.steps[run.i], ok = true;
    if (run.yes) { if (now > run.yes) next(); return; }
    try { if (s.done()) { run.yes = now + 500; run.box.classList.add('yes'); if (run.hand) run.hand.style.display = 'none'; if (run.ring) run.ring.style.display = 'none'; if (!run.shown) run.yes = now; return; } } catch (e) {}
    try { if (s.ready) ok = !!s.ready(); } catch (e) { ok = false; }
    run.view.style.visibility = ok ? 'visible' : 'hidden'; if (!ok) return;
    if (!run.shown) run.shown = now;
    if (!run.nx && now - run.shown > (s.wait || 12) * 1000) { run.nx = 1; run.q.textContent = ''; run.q.appendChild(btn('n', run.i === run.steps.length - 1 ? tr('go') : tr('next'), next)); }
    var r = rectOf(s.at), H = innerHeight, W = innerWidth, bh = run.box.offsetHeight, top;
    if (r) {
      if (r.box && !run.ring) { run.ring = el('div', 'ring'); run.view.insertBefore(run.ring, run.box); }
      if (run.ring) { run.ring.style.cssText = 'left:' + (r.x - 5) + 'px;top:' + (r.y - 5) + 'px;width:' + (r.w + 10) + 'px;height:' + (r.h + 10) + 'px'; }
      if (s.gesture !== null) {
        if (!run.hand) { run.view.insertAdjacentHTML('beforeend', HAND); run.hand = run.view.lastChild; run.hand.classList.add('g-' + (s.gesture || 'tap')); }
        run.hand.style.left = Math.max(4, Math.min(W - 50, r.x + (r.w || 0) / 2 - 21)) + 'px'; run.hand.style.top = Math.max(4, Math.min(H - 58, r.y + (r.h || 0) / 2 - 3)) + 'px';
      }
    }
    if (run.ring) run.ring.style.display = r ? '' : 'none'; if (run.hand) run.hand.style.display = r ? '' : 'none';
    var side = s.side || (r ? (r.y + (r.h || 0) / 2 > H / 2 ? 'top' : 'bottom') : 'top'), pad = 12;
    if (r && !s.side) top = side === 'top' ? r.y - bh - 26 - (r.box ? 0 : 40) : r.y + (r.h || 0) + 62;
    else top = null;
    if (top != null) { top = Math.max(pad + 40, Math.min(H - bh - pad - 20, top)); run.box.style.top = top + 'px'; run.box.style.bottom = ''; }
    else if (side === 'top') { run.box.style.top = 'calc(max(env(safe-area-inset-top,0px),var(--safe-area-inset-top,0px)) + ' + (s.gap || 70) + 'px)'; run.box.style.bottom = ''; }
    else { run.box.style.bottom = 'calc(max(env(safe-area-inset-bottom,0px),var(--safe-area-inset-bottom,0px)) + ' + (s.gap || 24) + 'px)'; run.box.style.top = ''; }
  }
  function next() {
    if (!run) return;
    if (run.i + 1 >= run.steps.length) return finish(false);
    run.i++; run.nx = 0; sfx('step'); draw();
  }
  function finish(skipped) {
    if (!run) return; var r = run; run = null; cancelAnimationFrame(raf);
    if (r.view) r.view.remove(); host.style.display = 'none'; host.style.pointerEvents = 'none';
    window.removeEventListener('keydown', onKey, true); window.removeEventListener('keyup', onKey, true);
    mark(); if (!skipped) sfx('done');
    if (r.o.onDone) try { r.o.onDone(!!skipped); } catch (e) { setTimeout(function () { throw e; }); }
  }
  window.TutorialKit = {
    init: function (o) { for (var k in o) cfg[k] = o[k]; },
    isNew: function (hasSave) { var g = get(); if (g === '1') return false; if (hasSave && !/^p\d$/.test(g || '')) { mark(); return false; } return true; },
    seen: seen, mark: mark,
    run: function (steps, o) {
      if (run) return false; steps = (steps || []).slice(0, 3); if (!steps.length) return false;
      mount(); o = o || {}; var p = /^p(\d)$/.exec(get() || ''), i = p && !o.replay ? Math.min(+p[1], steps.length - 1) : 0;
      run = { steps: steps, i: i, o: o }; host.style.display = 'block';
      window.addEventListener('keydown', onKey, true); window.addEventListener('keyup', onKey, true); draw(); return true;
    },
    next: next, active: function () { return !!run; }, step: function () { return run ? run.i + 1 : 0; },
    back: function () { if (!run || run.kind !== 'card') return false; finish(true); return true; }
  };
})();
