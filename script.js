/* Hako bento builder: state -> render, plus a pointer-driven drag engine. */
'use strict';

const $ = id => document.getElementById(id);
const byId = Object.fromEntries(FOODS.map(f => [f.id, f]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const ms = n => (reduced.matches ? 1 : n);
const wait = n => new Promise(r => setTimeout(r, ms(n)));

/* ---------- state ---------- */
const state = {
  step: 0,
  tray: Object.fromEntries(Object.keys(SLOTS).map(k => [k, []])),  // slot -> food ids
  packed: false
};
const selected = () => Object.values(state.tray).flat().map(id => byId[id]);
const total = () => selected().reduce((sum, f) => sum + f.price, 0);
const has = id => state.tray[byId[id].compartment].includes(id);
const completed = () => STEPS.map(s => state.tray[s.slot].length > 0);

/* ---------- sound hooks (replace Sound.play to use your own audio) ---------- */
const Sound = {
  on: false, ctx: null,
  notes: { grab: [320, .05], drop: [190, .12], remove: [140, .09], error: [90, .16], pack: [520, .35] },
  play(name) {
    if (!this.on) return;
    this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
    const [freq, len] = this.notes[name], t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * .6, t + len);
    gain.gain.setValueAtTime(.12, t);
    gain.gain.exponentialRampToValueAtTime(.001, t + len);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + len);
  }
};

/* ---------- element helpers ---------- */
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}
/* Food image with a drawn fallback if the file or URL fails. */
function picture(food) {
  const img = el('img');
  img.alt = ''; img.draggable = false; img.src = food.image;
  img.onerror = () => {
    const blob = el('span', 'fallback', food.name);
    blob.style.background = food.color;
    img.replaceWith(blob);
  };
  return img;
}

let toastTimer;
function toast(message) {
  const t = $('toast');
  t.textContent = message;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ---------- build static parts ---------- */
const slotEls = {};
function buildTray() {
  Object.entries(SLOTS).forEach(([key, slot], i) => {
    const box = el('div', `slot slot-${key}`);
    box.dataset.slot = key;
    const label = el('span', 'slot-label', slot.label);
    const items = el('div', 'slot-items');
    box.append(label, items);
    $('tray').append(box);
    slotEls[key] = box;
  });
}
function buildSteps() {
  STEPS.forEach((step, i) => {
    const b = el('button', '', String(i + 1));
    b.type = 'button';
    b.setAttribute('aria-label', `Step ${i + 1}: ${step.title}`);
    b.onclick = () => goTo(i);
    $('steps').append(b);
  });
}
function card(food) {
  const b = el('button', 'food');
  b.type = 'button';
  b.dataset.id = food.id;
  const bowl = el('span', 'bowl');
  bowl.append(picture(food));
  const tag = el('span', 'tag');
  tag.append(el('span', 'name', food.name), el('span', 'price', `$${food.price}`));
  b.append(bowl, tag);
  b.addEventListener('pointerdown', e => Drag.arm(e, food, b, null));
  b.addEventListener('click', () => { if (!Drag.justDragged) tapFood(food, bowl); });
  b.addEventListener('pointermove', tilt);
  b.addEventListener('pointerleave', () => { b.style.removeProperty('--rx'); b.style.removeProperty('--ry'); });
  return b;
}
function tilt(e) {
  if (e.pointerType !== 'mouse' || reduced.matches) return;
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - .5) * 14}deg`);
  e.currentTarget.style.setProperty('--rx', `${(.5 - (e.clientY - r.top) / r.height) * 14}deg`);
}

/* ---------- render ---------- */
function renderDock() {
  const step = STEPS[state.step];
  $('stepCount').textContent = `Step ${state.step + 1} / ${STEPS.length}`;
  $('stepTitle').textContent = step.title;
  $('stepHint').textContent = step.hint;
  $('foods').replaceChildren(...FOODS.filter(f => f.compartment === step.slot).map(f => {
    const li = el('li'); li.append(card(f)); return li;
  }));
  $('foods').scrollTo(0, 0);
  renderSelection();
}
function renderSelection() {
  document.querySelectorAll('.food').forEach(b => {
    const food = byId[b.dataset.id], on = has(food.id);
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
    b.setAttribute('aria-label', `${food.name}, $${food.price}. ${on ? 'In your box, press to remove' : 'Press to add, or drag into the box'}`);
  });
  const done = completed();
  [...$('steps').children].forEach((b, i) => {
    b.classList.toggle('is-done', done[i]);
    if (i === state.step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
  });
  Object.entries(slotEls).forEach(([key, box]) =>
    box.classList.toggle('wanted', key === STEPS[state.step].slot && !state.tray[key].length));
  $('prev').disabled = state.step === 0;
  $('next').textContent = state.step === STEPS.length - 1 ? 'Pack my bento' : 'Next step';
}
/* Reconcile each compartment so only new food animates. */
function renderTray() {
  Object.entries(slotEls).forEach(([key, box]) => {
    const wrap = box.lastElementChild, ids = state.tray[key];
    [...wrap.children].forEach(n => { if (!ids.includes(n.dataset.id)) n.remove(); });
    ids.forEach(id => {
      if (wrap.querySelector(`[data-id="${id}"]`)) return;
      const food = byId[id], b = el('button', 'placed');
      b.type = 'button';
      b.dataset.id = id;
      b.setAttribute('aria-label', `${food.name} in your box. Click to change or remove, or drag out`);
      b.append(picture(food), el('span', 'tip', 'Click to change · drag out to remove'));
      b.addEventListener('pointerdown', e => Drag.arm(e, food, b, key));
      b.addEventListener('click', e => { e.stopPropagation(); if (!Drag.justDragged && !state.packed) openMenu(food, b); });
      wrap.append(b);
    });
    wrap.dataset.count = ids.length;
    box.classList.toggle('filled', ids.length > 0);
  });
}
function renderReceipt() {
  const list = $('lines'), items = selected();
  const keep = new Set(items.map(f => f.id));
  [...list.children].forEach(li => { if (!keep.has(li.dataset.id)) li.remove(); });
  items.forEach((food, i) => {
    let li = list.querySelector(`[data-id="${food.id}"]`);
    if (!li) {
      li = el('li'); li.dataset.id = food.id;
      const x = el('button', 'x', '×');
      x.type = 'button';
      x.setAttribute('aria-label', `Remove ${food.name}`);
      x.onclick = () => remove(food.id);
      li.append(el('span', '', food.name), el('i'), el('span', '', `$${food.price}`), x);
    }
    if (list.children[i] !== li) list.insertBefore(li, list.children[i] || null);
  });
  $('empty').hidden = items.length > 0;
  $('pack').disabled = items.length === 0;
  tweenTotal(total());
}
let shown = 0, tween = 0;
function tweenTotal(target) {
  const from = shown, start = performance.now(), out = $('total');
  if (from === target) return;
  cancelAnimationFrame(tween);
  out.classList.remove('bump'); void out.offsetWidth; out.classList.add('bump');
  const frame = now => {
    const k = Math.min(1, (now - start) / ms(400));
    shown = Math.round(from + (target - from) * k);
    out.textContent = `$${shown}`;
    if (k < 1) tween = requestAnimationFrame(frame);
  };
  tween = requestAnimationFrame(frame);
}
function render() { renderTray(); renderReceipt(); renderSelection(); }

/* ---------- actions ---------- */
let advanceTimer;
function goTo(i) {
  clearTimeout(advanceTimer);
  state.step = Math.max(0, Math.min(STEPS.length - 1, i));
  closeMenu();
  renderDock();
}
/* Returns false when the food does not fit (compartment full). */
function canAdd(food) {
  const slot = SLOTS[food.compartment], ids = state.tray[food.compartment];
  return ids.includes(food.id) || slot.cap === 1 || ids.length < slot.cap;
}
function add(food) {
  const key = food.compartment, ids = state.tray[key];
  if (!canAdd(food)) { reject(slotEls[key], `${SLOTS[key].label} is full. Remove one first.`); return false; }
  if (ids.includes(food.id)) return true;
  const wasEmpty = ids.length === 0;
  if (SLOTS[key].cap === 1) ids.length = 0;
  ids.push(food.id);
  $('hint').classList.add('gone');
  render();
  // Single-choice steps move on by themselves the first time they are filled.
  clearTimeout(advanceTimer);
  if (wasEmpty && SLOTS[key].cap === 1 && STEPS[state.step].slot === key && state.step < STEPS.length - 1) {
    advanceTimer = setTimeout(() => { if (!Drag.active && has(food.id)) goTo(state.step + 1); }, 1100);
  }
  return true;
}
function remove(id) {
  const ids = state.tray[byId[id].compartment], i = ids.indexOf(id);
  if (i < 0) return;
  ids.splice(i, 1);
  clearTimeout(advanceTimer);
  closeMenu();
  Sound.play('remove');
  render();
}
function reject(node, message) {
  node.classList.remove('nope'); void node.offsetWidth; node.classList.add('nope');
  Sound.play('error');
  if (message) toast(message);
}
/* Click / tap / keyboard alternative to dragging. */
function tapFood(food, from) {
  if (has(food.id)) { remove(food.id); return; }
  if (!canAdd(food)) { add(food); return; }
  const rect = from.getBoundingClientRect();
  const ghost = makeGhost(food, rect.width);
  place(ghost, rect.left + rect.width / 2, rect.top + rect.height / 2, 1, 0);
  land(food, ghost);
}

/* ---------- ghost + landing ---------- */
function makeGhost(food, size) {
  const g = el('div', 'ghost');
  g.style.width = g.style.height = `${size}px`;
  g.append(picture(food));
  document.body.append(g);
  return g;
}
const transformFor = (x, y, s, r) => `translate3d(${x}px,${y}px,0) translate(-50%,-50%) scale(${s}) rotate(${r}deg)`;
function place(g, x, y, s, r) { g.style.transform = transformFor(x, y, s, r); g.pos = { x, y, s, r }; }

/* Fly the ghost into its compartment, then settle the real item with a bounce. */
async function land(food, ghost) {
  if (!add(food)) { ghost.remove(); return; }
  const box = slotEls[food.compartment];
  const item = box.querySelector(`.placed[data-id="${food.id}"]`);
  item.classList.add('incoming');
  // On small screens make sure the box is in view before measuring.
  const r0 = $('tray').getBoundingClientRect();
  if (r0.top < 0 || r0.bottom > innerHeight) $('tray').scrollIntoView({ block: 'center' });
  const r = item.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const scale = Math.max(r.width, r.height) / ghost.offsetWidth * (food.compartment === 'rice' ? 1 : .96);
  const { x: fx, y: fy, s, r: rot } = ghost.pos;
  await ghost.animate([
    { transform: transformFor(fx, fy, s, rot) },
    { transform: transformFor((fx + x) / 2, Math.min(fy, y) - 36, Math.max(s, scale) * 1.08, rot / 2), offset: .55 },
    { transform: transformFor(x, y, scale, 0) }
  ], { duration: ms(380), easing: 'cubic-bezier(.4,.1,.3,1)', fill: 'forwards' }).finished;
  ghost.remove();
  item.classList.remove('incoming');
  item.classList.add(food.compartment === 'sauce' ? 'pour' : 'settle');
  box.classList.add('thud');
  setTimeout(() => box.classList.remove('thud'), 400);
  Sound.play('drop');
  navigator.vibrate?.(12);
  Fx.burst(x, y, [food.color, '#fff4cf'], 12, 3);
}

/* ---------- drag engine (Pointer Events: mouse, pen and touch) ---------- */
const Drag = {
  active: null, pending: null, justDragged: false,

  arm(e, food, source, fromSlot) {
    if (e.button > 0 || state.packed || this.active) return;
    this.pending = { food, source, fromSlot, id: e.pointerId, x: e.clientX, y: e.clientY };
  },
  move(e) {
    const p = this.pending, d = this.active;
    if (d && e.pointerId === d.id) { d.tx = e.clientX; d.ty = e.clientY; return; }
    if (p && e.pointerId === p.id && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 7) this.begin(e);
  },
  begin(e) {
    const { food, source, fromSlot, id } = this.pending;
    this.pending = null;
    clearTimeout(advanceTimer);
    closeMenu();
    const visual = fromSlot ? source : source.querySelector('.bowl');
    const rect = visual.getBoundingClientRect();
    const size = fromSlot ? Math.min(180, Math.max(rect.width, rect.height)) : Math.max(110, rect.width);
    const ghost = makeGhost(food, size);
    ghost.classList.add('held');
    const lift = e.pointerType === 'touch' ? 56 : 0;   // keep food visible above the finger
    this.active = {
      food, source, fromSlot, id, ghost, size, lift,
      tx: e.clientX, ty: e.clientY, x: e.clientX, y: e.clientY - lift,
      tilt: (Math.random() - .5) * 12, rot: 0, scale: 1, over: null, home: rect
    };
    source.classList.add('lifted');
    $('hint').classList.add('gone');
    document.body.classList.add('dragging');
    slotEls[food.compartment].classList.add('target');
    this.measure();
    Sound.play('grab');
    this.tick();
  },
  measure() {   // cached so the animation frame never forces layout
    const d = this.active;
    if (!d) return;
    d.rects = Object.entries(slotEls).map(([key, box]) => [key, box.getBoundingClientRect()]);
    d.trayRect = $('tray').getBoundingClientRect();
  },
  /* Which compartment is under the held food? The correct one has a magnetic margin. */
  hit(x, y) {
    const d = this.active;
    const inside = (r, m) => x > r.left - m && x < r.right + m && y > r.top - m && y < r.bottom + m;
    const own = d.rects.find(([key]) => key === d.food.compartment);
    if (inside(own[1], 22)) return own[0];
    const other = d.rects.find(([, r]) => inside(r, 0));
    return other ? other[0] : null;
  },
  tick() {
    const d = this.active;
    if (!d) return;
    const goalY = d.ty - d.lift, k = reduced.matches ? 1 : .28;
    const vx = d.tx - d.x;
    d.x += vx * k;
    d.y += (goalY - d.y) * k;
    const over = this.hit(d.tx, goalY);
    if (over !== d.over) {
      if (d.over) slotEls[d.over].classList.remove('hover', 'invalid');
      if (over) slotEls[over].classList.add(over === d.food.compartment ? 'hover' : 'invalid');
      d.over = over;
      d.ghost.classList.toggle('bad', !!over && over !== d.food.compartment);
    }
    const t = d.trayRect;
    const near = d.tx > t.left - 80 && d.tx < t.right + 80 && goalY > t.top - 80 && goalY < t.bottom + 80;
    $('tray').classList.toggle('near', near);
    document.body.classList.toggle('removing', !!d.fromSlot && !near);
    d.rot += ((d.tilt + Math.max(-18, Math.min(18, vx * .18))) - d.rot) * .18;
    d.scale += ((over === d.food.compartment ? 1.24 : 1.12) - d.scale) * .2;
    place(d.ghost, d.x, d.y, d.scale, reduced.matches ? 0 : d.rot);
    d.raf = requestAnimationFrame(() => this.tick());
  },
  end(e, cancelled) {
    this.pending = null;
    const d = this.active;
    if (!d || (e && e.pointerId !== d.id)) return;
    if (e && !cancelled) { d.tx = e.clientX; d.ty = e.clientY; }
    cancelAnimationFrame(d.raf);
    const goalY = d.ty - d.lift;
    const over = cancelled ? null : this.hit(d.tx, goalY);
    const t = d.trayRect;
    const onTray = d.tx > t.left && d.tx < t.right && goalY > t.top && goalY < t.bottom;
    this.cleanup();
    this.justDragged = true;
    setTimeout(() => { this.justDragged = false; }, 60);

    if (d.fromSlot) {
      if (!cancelled && !onTray && over !== d.fromSlot) {          // dragged out: remove
        d.ghost.animate({ opacity: 0, scale: '.3' }, { duration: ms(280), fill: 'forwards' })
          .finished.then(() => d.ghost.remove());
        remove(d.food.id);
        toast(`${d.food.name} removed`);
      } else {
        this.goHome(d, false);
      }
    } else if (over === d.food.compartment && canAdd(d.food)) {
      d.ghost.classList.remove('held');
      land(d.food, d.ghost);
    } else {
      let message = '';
      if (over === d.food.compartment) message = `${SLOTS[over].label} is full. Remove one first.`;
      else if (over || onTray) message = `${d.food.name} goes in the ${SLOTS[d.food.compartment].label.toLowerCase()} compartment`;
      if (message) reject(slotEls[d.food.compartment], message);
      this.goHome(d, !!message);
    }
  },
  goHome(d, shake) {
    const h = d.home, { x, y, s, r } = d.ghost.pos || { x: d.x, y: d.y, s: 1, r: 0 };
    const hx = h.left + h.width / 2, hy = h.top + h.height / 2, end = h.width / d.size;
    const frames = [{ transform: transformFor(x, y, s, r) }];
    if (shake) [-16, 14, -9].forEach(dx => frames.push({ transform: transformFor(x + dx, y, s, r) }));
    frames.push({ transform: transformFor(hx, hy, end, 0) });
    d.source.classList.add('lifted');
    d.ghost.animate(frames, { duration: ms(shake ? 560 : 320), easing: 'ease-in-out', fill: 'forwards' })
      .finished.then(() => { d.ghost.remove(); d.source.classList.remove('lifted'); });
  },
  cleanup() {
    const d = this.active;
    this.active = null;
    d.source.classList.remove('lifted');
    document.body.classList.remove('dragging', 'removing');
    $('tray').classList.remove('near');
    Object.values(slotEls).forEach(box => box.classList.remove('target', 'hover', 'invalid'));
  }
};

addEventListener('pointermove', e => Drag.move(e));
addEventListener('pointerup', e => Drag.end(e));
addEventListener('pointercancel', e => Drag.end(e, true));
addEventListener('blur', () => Drag.end(null, true));
/* Touch: once a food is held, the page must not scroll under the finger. */
addEventListener('touchmove', e => { if (Drag.active) e.preventDefault(); }, { passive: false });
addEventListener('contextmenu', e => { if (e.target.closest('.food, .placed')) e.preventDefault(); });
addEventListener('scroll', () => { Drag.measure(); closeMenu(); }, { passive: true, capture: true });
addEventListener('resize', () => { Drag.measure(); closeMenu(); Fx.resize(); });

/* ---------- change / remove menu ---------- */
let menuFood = null, menuAnchor = null;
function openMenu(food, anchor) {
  menuFood = food; menuAnchor = anchor;
  const menu = $('menu'), r = anchor.getBoundingClientRect();
  $('menuName').textContent = food.name;
  menu.hidden = false;
  const x = Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, r.left + r.width / 2 - menu.offsetWidth / 2));
  const y = Math.max(8, r.top + r.height / 2 - menu.offsetHeight / 2);
  menu.style.left = `${x}px`; menu.style.top = `${y}px`;
  $('menuChange').hidden = food.compartment === 'rice';
  ($('menuChange').hidden ? $('menuRemove') : $('menuChange')).focus({ preventScroll: true });
}
function closeMenu() { $('menu').hidden = true; menuFood = null; }
$('menuRemove').onclick = () => remove(menuFood.id);
$('menuChange').onclick = () => {
  const slot = menuFood.compartment;
  goTo(STEPS.findIndex(s => s.slot === slot));
  if (SLOTS[slot].cap > 1) remove(menuAnchor.dataset.id);
  toast('Pick a replacement');
  $('dock').scrollIntoView({ block: 'nearest', behavior: reduced.matches ? 'auto' : 'smooth' });
  $('foods').querySelector('button')?.focus({ preventScroll: true });
};
addEventListener('click', e => { if (!e.target.closest('#menu, .placed')) closeMenu(); });

/* ---------- particles ---------- */
const Fx = {
  canvas: $('fx'), parts: [], running: false,
  resize() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = innerWidth * dpr; this.canvas.height = innerHeight * dpr;
    this.g = this.canvas.getContext('2d');
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
  },
  burst(x, y, colors, n, speed) {
    if (reduced.matches) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, v = speed * (.4 + Math.random());
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * .6, life: 40 + Math.random() * speed * 9,
        size: 3 + Math.random() * 6, spin: Math.random() * 6, color: colors[i % colors.length] });
    }
    if (!this.running) { this.running = true; this.tick(); }
  },
  tick() {
    const g = this.g;
    g.clearRect(0, 0, innerWidth, innerHeight);
    this.parts = this.parts.filter(p => --p.life > 0);
    for (const p of this.parts) {
      p.vy += .18; p.vx *= .98; p.vy *= .985; p.x += p.vx; p.y += p.vy; p.spin += .2;
      g.save(); g.translate(p.x, p.y); g.rotate(p.spin);
      g.globalAlpha = Math.min(1, p.life / 25); g.fillStyle = p.color;
      g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2 * Math.abs(Math.cos(p.spin)) + 1);
      g.restore();
    }
    if (this.parts.length) requestAnimationFrame(() => this.tick());
    else { this.running = false; g.clearRect(0, 0, innerWidth, innerHeight); }
  }
};

/* ---------- pack and order ---------- */
let packing = false;
async function packBento() {
  if (packing || state.packed || !selected().length || Drag.active) return;
  packing = state.packed = true;
  clearTimeout(advanceTimer);
  closeMenu();
  document.querySelectorAll('.ghost').forEach(g => g.remove());
  document.querySelectorAll('.incoming').forEach(n => n.classList.remove('incoming'));
  $('app').inert = true;
  const wrap = $('trayWrap');
  $('app').scrollIntoView({ block: 'start' });
  const r = wrap.getBoundingClientRect();
  const scale = Math.min(1.1, (innerWidth - 24) / r.width, innerHeight * .5 / r.height);
  wrap.style.transform = `translate(${innerWidth / 2 - (r.left + r.width / 2)}px, ${innerHeight * .31 - (r.top + r.height / 2)}px) scale(${scale})`;
  document.body.classList.add('packing');
  await wait(650);
  wrap.classList.add('settling');
  await wait(550);
  wrap.classList.add('closed');
  await wait(750);
  Sound.play('pack');
  wrap.classList.add('bounce');
  await wait(350);
  const c = wrap.getBoundingClientRect();
  Fx.burst(c.left + c.width / 2, c.top + c.height / 2, ['#e0452a', '#f4a12e', '#a9bf5a', '#fff4d6'], 130, 9);
  $('doneTitle').textContent = 'Your bento is ready 🍱';
  $('doneTotal').textContent = `$${total()}`;
  $('doneNote').textContent = `${selected().length} ${selected().length === 1 ? 'item' : 'items'}, packed and tied.`;
  view('card');
  $('done').hidden = false;
  $('order').focus({ preventScroll: true });
  packing = false;
}
function view(name) {   // 'card' | 'checkout' | 'delivery'
  $('done').querySelector('.done-card').hidden = name !== 'card';
  $('checkout').hidden = name !== 'checkout';
  $('delivery').hidden = name !== 'delivery';
  $('done').classList.toggle('full', name !== 'card');
}
function unpack() {
  state.packed = false;
  $('done').hidden = true;
  view('card');
  document.body.classList.remove('packing');
  const wrap = $('trayWrap');
  wrap.classList.remove('closed', 'settling', 'bounce');
  wrap.style.transform = '';
  $('app').inert = false;
  $('pack').focus({ preventScroll: true });
}

/* ---------- checkout (front-end demo: nothing is sent) ---------- */
const DEMO = { name: 'Demo Customer', phone: '00000 00000', address: '12 Sample Street, Demo Nagar, 000000', time: 'In 1 hour' };
let filling = 0, delivering = false;
$('order').onclick = () => {
  view('checkout');
  $('formTotal').textContent = `${selected().length} items, $${total()}`;
  $('autofill').focus();
};
$('back').onclick = () => { filling++; view('card'); $('order').focus(); };
/* Types the demo details field by field. */
$('autofill').onclick = async () => {
  const run = ++filling, form = $('checkout');
  for (const [key, value] of Object.entries(DEMO)) {
    const field = form.elements[key];
    field.classList.add('filling');
    if (field.tagName === 'SELECT') field.value = value;
    else for (let i = 1; i <= value.length; i++) {
      if (run !== filling) return field.classList.remove('filling');
      field.value = value.slice(0, i);
      await wait(14);
    }
    await wait(90);
    field.classList.remove('filling');
  }
};
$('checkout').onsubmit = async e => {
  e.preventDefault();
  if (delivering) return;
  delivering = true;
  filling++;
  const stages = [...$('stages').children];
  const number = Math.floor(1000 + Math.random() * 9000);
  view('delivery');
  $('again').hidden = true;
  $('deliveryNote').textContent = 'Demo animation. Nothing is charged or sent to a kitchen.';
  stages.forEach(li => li.classList.remove('on'));
  for (let i = 0; i < stages.length; i++) {
    stages[i].classList.add('on');
    $('deliveryTitle').textContent = `Order #${number}: ${stages[i].textContent.toLowerCase()}`;
    $('rider').style.left = `calc((100% - 90px) * ${i / (stages.length - 1)})`;
    Sound.play('drop');
    await new Promise(r => setTimeout(r, 1300));
  }
  Sound.play('pack');
  Fx.burst(innerWidth / 2, innerHeight * .45, ['#e0452a', '#f4a12e', '#a9bf5a', '#fff4d6'], 140, 9);
  $('again').hidden = false;
  $('again').focus();
  delivering = false;
};
$('again').onclick = () => {
  Object.values(state.tray).forEach(ids => { ids.length = 0; });
  $('checkout').reset();
  $('hint').classList.remove('gone');
  unpack(); goTo(0); render();
};
$('edit').onclick = unpack;

/* ---------- scroll animations ---------- */
const seen = new IntersectionObserver(entries => entries.forEach(en => {
  if (en.isIntersecting) { en.target.classList.add('in'); seen.unobserve(en.target); }
}), { threshold: .2 });
document.querySelectorAll('.reveal').forEach(n => seen.observe(n));
addEventListener('scroll', () => {
  if (!reduced.matches) $('banner').style.setProperty('--scroll', Math.min(scrollY, innerHeight));
}, { passive: true });

/* ---------- wiring ---------- */
$('pack').onclick = packBento;
$('prev').onclick = () => goTo(state.step - 1);
$('next').onclick = () => {
  if (state.step < STEPS.length - 1) goTo(state.step + 1);
  else if (selected().length) packBento();
  else reject($('tray'), 'Add some food first');
};
$('start').onclick = () => {
  goTo(0);
  $('app').scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth' });
  $('foods').querySelector('button').focus({ preventScroll: true });
};
$('sound').onclick = e => {
  Sound.on = !Sound.on;
  e.currentTarget.setAttribute('aria-pressed', Sound.on);
  e.currentTarget.textContent = Sound.on ? 'Sound on' : 'Sound off';
  Sound.play('drop');
};
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (Drag.active) Drag.end(null, true);
  else if (!$('done').hidden && !delivering) unpack();
  else closeMenu();
});

function endIntro() {
  document.body.classList.remove('intro-on');
  $('intro').classList.add('out');
  setTimeout(() => $('intro').remove(), ms(600));
}
$('intro').onclick = endIntro;
setTimeout(endIntro, reduced.matches ? 0 : 1700);

buildTray();
buildSteps();
$('base').append(card(byId.rice));
renderDock();
render();
Fx.resize();

/* ---------- chopstick cursor (mouse only; touch keeps the finger) ---------- */
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const sticks = el('div', 'chopsticks');
  sticks.setAttribute('aria-hidden', 'true');
  // Both tips meet near (6,6), which is the pointer's hot spot.
  const stick = cls => `<g class="${cls}"><path d="M5 7 7 5 88 74 80 83Z" fill="#e8bd7a" stroke="#211c19" stroke-width="2" stroke-linejoin="round"/><path d="M62 52 88 74 80 83 56 59Z" fill="#211c19"/><path d="M62 52 56 59" stroke="#d8391f" stroke-width="4"/></g>`;
  sticks.innerHTML = `<svg viewBox="0 0 96 96" width="96" height="96">${stick('s1')}${stick('s2')}</svg>`;
  document.body.append(sticks);

  let mx = 0, my = 0, frame = 0;
  const draw = () => {
    const d = Drag.active;   // while holding food, stay with the food as it swings
    const x = d ? d.x : mx, y = d ? d.y : my;
    sticks.style.transform = `translate3d(${x - 6}px, ${y - 6}px, 0)`;
    sticks.classList.toggle('holding', !!d);
    frame = d ? requestAnimationFrame(draw) : 0;
  };
  const update = () => { if (!frame) frame = requestAnimationFrame(draw); };
  addEventListener('pointermove', e => {
    const mouse = e.pointerType === 'mouse';
    // Form fields keep the normal cursor so typing and menus stay easy.
    const field = !!e.target.closest?.('input, textarea, select');
    document.documentElement.classList.toggle('chop-on', mouse);
    sticks.classList.toggle('show', mouse && !field);
    mx = e.clientX; my = e.clientY;
    update();
  });
  addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') sticks.classList.add('pinch'); });
  addEventListener('pointerup', () => { sticks.classList.remove('pinch'); update(); });
  addEventListener('keydown', update);
  document.documentElement.addEventListener('mouseleave', () => sticks.classList.remove('show'));
}
