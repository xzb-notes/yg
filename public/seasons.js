'use strict';
const fullTurn = 2 * Math.PI;
const randomBetween = (low, high) => low + Math.random() * (high - low);
const clamp01 = x => Math.max(0, Math.min(1, x));
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
let motionPaused = loadValue('yg-motionPaused', false) === true;

// The wet path curves from the lamp to the foreground. Project each impact
// from the original 2:1 artwork through its responsive object-fit crop.
function makeSpringRain() {
 const drops = Array.from({length: 29}, (_, index) => {
  const depth = Math.random();
  return {
   phase: (index * .618 + Math.random() * .05) % 1,
   depth, start: randomBetween(.46, 1.08), period: 1.8 - depth * .76,
   lands: index % 5 === 0, ground: randomBetween(0, 1), offset: randomBetween(-1, 1)
  };
 });
 return (ctx, w, h, time) => {
  const small = w < 590;
  const imageWidth = Math.max(w, h * 2);
  const imageHeight = imageWidth / 2;
  const crop = innerWidth <= 720 ? .7 : .6;
  const breeze = .087 + Math.sin(time * .84) * .018;
  ctx.lineCap = 'round';
  for (let i = 0; i < (small ? 17 : drops.length); i++) {
   const drop = drops[i];
   const ground = .70 + drop.ground * Math.min(.275, (h/2 - 5) / imageHeight - .20);
   const yEnd = drop.lands ? h / 2 + (ground - .5) * imageHeight : h + 32;
   const fraction = clamp01((ground - .70) / .28);
   const pathX = .675 + .042 * Math.sin(fraction * Math.PI) + drop.offset * (.018 + fraction * .045);
   const xEnd = drop.lands ? (pathX - crop) * imageWidth + crop * w : drop.start * w;
   const cycle = drop.period + (drop.lands ? .86 : 0);
   const elapsed = (time + drop.phase * cycle) % cycle;
   if (elapsed > drop.period) {
    const ripple = (elapsed - drop.period) / .86;
    const radius = (small ? 8 : 11) * Math.sqrt(ripple);
    ctx.lineWidth = .8;
    ctx.globalAlpha = (1 - ripple) * .38;
    for (const edge of [0, 1]) {
     ctx.strokeStyle = edge || document.documentElement.classList.contains('night') ? '#f4fff7' : '#506c66';
     ctx.beginPath();
     ctx.ellipse(xEnd, yEnd + edge, radius, radius * .23, 0, 0, fullTurn);
     ctx.stroke();
    }
    continue;
   }
   const y = (yEnd + 6) * elapsed / drop.period - 6;
   const x = xEnd + (yEnd - y) * breeze;
   const length = (9 + 15 * drop.depth) * (small ? .8 : 1);
   ctx.globalAlpha = (.13 + drop.depth * .27) * (document.documentElement.classList.contains('night') ? .8 : 1);
   ctx.lineWidth = .56 + drop.depth * .48;
   ctx.strokeStyle = document.documentElement.classList.contains('night') || drop.depth > .28 ? '#f4fffc' : '#628682';
   ctx.beginPath();
   ctx.moveTo(x + length * breeze, y - length);
   ctx.lineTo(x, y);
   ctx.stroke();
  }
 };
}

const butterflyPalette = ['#ffe5a6', '#da9c54', '#815636', '#fff6d8'];
function drawButterfly(context, x, y, size, heading, flutter, palette) {
 const [light, shade, edge, spot] = palette;
 context.save();
 context.translate(x, y);
 context.rotate(heading);
 context.scale(size, size);
 const paint = context.createLinearGradient(0, -13, 12, 6);
 paint.addColorStop(0, light);
 paint.addColorStop(.72, shade);
 paint.addColorStop(1, edge);

 for (const side of [-1, 1]) {
  context.save();
  context.scale(side * flutter, 1);
  context.fillStyle = paint;
  context.strokeStyle = edge;
  context.lineWidth = .85;
  context.beginPath();
  context.moveTo(1, 1);
  context.bezierCurveTo(6, -8, 13, -17, 17, -11);
  context.bezierCurveTo(20, -8, 17, -2, 12, 1);
  context.bezierCurveTo(16, 7, 10, 11, 5, 8);
  context.bezierCurveTo(3, 7, 2, 4, 1, 1);
  context.fill();
  context.stroke();
  context.fillStyle = spot;
  context.beginPath();
  context.ellipse(12, -7, 2.7, 1.7, -.7, 0, fullTurn);
  context.moveTo(9.6, 5);
  context.ellipse(8, 5, 1.6, 1.1, 0, 0, fullTurn);
  context.fill();
  context.restore();
 }

 context.strokeStyle = edge;
 context.lineCap = 'round';
 context.lineWidth = 1.5;
 context.beginPath();
 context.moveTo(0, -5);
 context.lineTo(0, 7);
 context.stroke();
 context.lineWidth = .65;
 context.beginPath();
 context.moveTo(0, -5);
 context.quadraticCurveTo(-1, -10, -4, -11);
 context.moveTo(0, -5);
 context.quadraticCurveTo(1, -10, 4, -11);
 context.stroke();
 context.restore();
}



function makeSummerButterfly() {
 const pollen = Array.from({length: 11}, () => ({
  x: randomBetween(.49, .98), y: randomBetween(.36, .93),
  phase: randomBetween(0, fullTurn), radius: randomBetween(.6, 1.6)
 }));
 return (ctx, w, h, time) => {
  const compact = w < 590;
  ctx.fillStyle = '#fff3bb';
  for (const grain of pollen) {
   const wave = grain.phase + time * .63;
   const x = grain.x * w + Math.sin(wave * .62) * 13;
   const y = grain.y * h + Math.cos(wave * .79) * 10;
   ctx.globalAlpha = (.24 + .23 * Math.sin(wave)) * (document.documentElement.classList.contains('night') ? .72 : 1);
   ctx.beginPath();
   ctx.arc(x, y, grain.radius, 0, fullTurn);
   ctx.fill();
  }
  // Bank gradually into turns and glide between bursts of wing strokes.
  const pass = (time + 2.1) % 24;
  const presence = clamp01(Math.min(pass / 1.8, (14.5 - pass) / 2.5));
  if (!presence) return;
  const t = time + 1.2;
  const travel = t * .38;
  const horizontal = compact ? .132 : .17;
  const x = w * ((compact ? .791 : .75) + horizontal * Math.sin(travel) + .015 * Math.sin(t * 1.27));
  const y = h * (.68 + .114 * Math.sin(travel * 2 - .68) + .046 * Math.cos(t * 1.75) + .008 * Math.sin(t * 4.3));
  const bank = 1.19 * Math.tanh(3.1 * Math.cos(travel)) + .2 * Math.cos(t * 1.7);
  const stroke = Math.cos(t * 25 + 2.6 * Math.sin(t * 2.2));
  const coast = Math.pow((1 + Math.cos(t * 2.2)) / 2, 3);
  const flutter = .94 - (.30 + stroke * .30) * (1 - coast * .82);
  const scale = (compact ? .60 : .79) * (1 + .094 * Math.sin(travel * 2));
  ctx.globalAlpha = (document.documentElement.classList.contains('night') ? .67 : .73) * presence;
  drawButterfly(ctx, x, y, scale, bank, flutter, butterflyPalette);
 };
}

const leafPalettes = [
 ['#f4c274', '#a04b2e', '#774022'],
 ['#e9a453', '#a7582f', '#794525'],
 ['#e6bf72', '#8f682b', '#694317'],
 ['#cc7953', '#91442e', '#72351f']
];

function drawAutumnLeaf(context, x, y, size, spin, roll, shape, palette) {
 const [light, dark, vein] = palette;
 context.save();
 context.translate(x, y);
 context.rotate(spin);
 context.scale(size * roll, size);
 const color = context.createLinearGradient(-7, -9, 7, 8);
 color.addColorStop(0, light);
 color.addColorStop(1, dark);
 context.fillStyle = color;
 context.strokeStyle = vein;
 context.lineJoin = 'round';
 context.lineWidth = .65;
 context.beginPath();
 context.moveTo(0, -12);
 if (shape === 0) {
  context.quadraticCurveTo(14, -4, 7, 5);
  context.quadraticCurveTo(4, 8, 0, 10);
  context.quadraticCurveTo(-10, 4, -8, -2);
  context.quadraticCurveTo(-7, -7, 0, -12);
 } else {
  context.lineTo(3, -4);
  context.lineTo(9, -8);
  context.lineTo(7, -1);
  context.lineTo(11, 0);
  context.quadraticCurveTo(8, 7, 0, 10);
  context.quadraticCurveTo(-9, 6, -11, 1);
  context.lineTo(-7, 0);
  context.lineTo(-9, -7);
  context.lineTo(-3, -4);
  context.closePath();
 }
 context.fill();
 context.stroke();
 context.beginPath();
 context.moveTo(0, -8);
 context.quadraticCurveTo(1, 2, 0, 13);
 context.moveTo(1, 4);
 context.lineTo(5, 0);
 context.moveTo(0, 7);
 context.lineTo(-4, 3);
 context.stroke();
 context.restore();
}



function makeAutumnLeaves() {
 const leaves = Array.from({length: 7}, (_, i) => ({
  origin: .585 + (i * .267 % .42), phase: (i * .618 + Math.random() * .055) % 1,
  duration: randomBetween(7.8, 12.2), angle: randomBetween(0, fullTurn),
  size: randomBetween(.5, .93), sway: randomBetween(.022, .048)
 }));
 return (ctx, w, h, time) => {
  const small = w < 590;
  const gust = Math.sin(time * .63) * .018 + Math.sin(time * 1.09) * .009;
  for (let i = 0; i < (small ? 4 : leaves.length); i++) {
   const leaf = leaves[i];
   const t = (leaf.phase + time / leaf.duration) % 1;
   const swing = leaf.angle + t * fullTurn * 2.2;
   const drift = Math.sin(swing) * leaf.sway + gust;
   const x = w * (leaf.origin + (small ? .064 : 0) - .074 * t + drift);
   const y = (h + 38) * t - 19 + Math.sin(swing * 2) * 4.6;
   const angle = leaf.angle + .94 * Math.sin(swing + 1.1) + .55 * t;
   const roll = .18 + .82 * Math.abs(Math.cos(swing * .78 + leaf.angle));
   const size = leaf.size * (small ? .72 : 1);
   ctx.globalAlpha = (document.documentElement.classList.contains('night') ? .61 : .7) * Math.min(1, t * 12, (1 - t) * 12);
   drawAutumnLeaf(ctx, x, y, size, angle, roll, i % 2, leafPalettes[i % leafPalettes.length]);
  }
 };
}

function addSnow(){const cover=document.getElementById('cover');if(!cover)return;const layer=document.createElement('div');layer.className='snowfall';layer.setAttribute('aria-hidden','true');for(let i=0;i<18;i++){const f=document.createElement('span');f.className='flake';f.textContent='·';f.style.cssText='left:'+((i*37)%100)+'%;font-size:'+(8+i%4*4)+'px;animation-duration:'+(8+i%6*2)+'s;animation-delay:-'+(i%9)+'s';layer.append(f)}cover.append(layer)}


const seasonRenderers = {
 spring: makeSpringRain, summer: makeSummerButterfly,
 autumn: makeAutumnLeaves, winter: addSnow
};
const seasonNames = {spring: '春', summer: '夏', autumn: '秋', winter: '冬'};
function calendarSeason() {
 return ['winter', 'spring', 'summer', 'autumn'][Math.floor((new Date().getMonth() + 1) % 12 / 3)];
}
function applySeason() {
 document.documentElement.dataset.season = Object.hasOwn(seasonRenderers, season) ? season : calendarSeason();
}
const selector = document.getElementById('seasonSelect');
let season = loadValue('yg-season', 'auto');
if (!Object.hasOwn(seasonRenderers, season)) season = 'auto';
selector.value = season;
selector.options[0].textContent = '自动 · ' + seasonNames[calendarSeason()];
selector.addEventListener('change', () => switchSeason(selector.value));

const trigger = document.getElementById('season-trigger');
const panel = document.getElementById('season-options');
const symbols = {
 auto: 'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M12 6v6l4 2',
 spring: 'M4 15a4 4 0 0 1 2-7.5 6 6 0 0 1 11.5 1A3.5 3.5 0 0 1 20 15M9 13l-2 5m7-5-3 8m8-8-2 5',
 summer: 'M12 9C0-5-1 13 6 13c-6 5 4 12 6 1 2 11 12 4 6-1 7 0 6-18-6-4Zm0 0-2-5m2 5 2-5',
 autumn: 'M5 17C2 5 14 7 20 3c0 12-6 19-15 14Zm-2 4 12-11',
 winter: 'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l3-1-1-3M20 14l-3 1 1 3M4 14l3 1-1 3M20 10l-3-1 1-3'
};
function showMenu(open) {
 panel.hidden = !open;
 trigger.setAttribute('aria-expanded', String(open));
 if (open) panel.querySelector('[aria-pressed=true]').focus({preventScroll:true});
}
function paintSelector() {
 trigger.querySelector('span').textContent = selector.selectedOptions[0].textContent;
 document.getElementById('season-symbol').setAttribute('d', symbols[season]);
 for (const button of panel.children) {
  button.setAttribute('aria-pressed', String(button.value === season));
 }
}
for (const option of selector.options) {
 const button = document.createElement('button');
 button.type = 'button';
 button.value = option.value;
 const icon = trigger.firstElementChild.cloneNode(true);
 icon.firstElementChild.removeAttribute('id');
 icon.firstElementChild.setAttribute('d', symbols[option.value]);
 button.append(icon, option.textContent);
 button.addEventListener('click', () => {
  selector.value = option.value;
  selector.dispatchEvent(new Event('change'));
  showMenu(false);
  trigger.focus({preventScroll:true});
 });
 panel.append(button);
}
selector.hidden = true;
trigger.hidden = false;
paintSelector();
trigger.addEventListener('click', () => showMenu(panel.hidden));
document.addEventListener('click', event => {
 if (!event.target.closest('.seasonPicker')) showMenu(false);
});
document.addEventListener('focusin', event => {
 if (!event.target.closest('.seasonPicker')) showMenu(false);
});
document.addEventListener('keydown', event => {
 if (panel.hidden) return;
 if (event.key === 'Escape') {
  showMenu(false);
  trigger.focus();
 } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
  event.preventDefault();
  const buttons = [...panel.children];
  const step = event.key === 'ArrowDown' ? 1 : -1;
  buttons[(buttons.indexOf(document.activeElement) + step + buttons.length) % buttons.length].focus();
 }
});

function activeSeason() {
 return document.documentElement.dataset.season;
}

let stopCoverEffects = () => {};
async function switchSeason(value) {
 season = value;
 paintSelector();
 saveValue('yg-season', season);
 applySeason();
 const name = activeSeason();
 const hero = document.getElementById('cover');
 if (!hero || hero.dataset.season === name) return;
 const next = document.importNode(document.getElementById('art-' + name).content, true);
 const image = next.querySelector('img');
 // Only the last requested season can take over, and only on the same page.
 try { await image.decode() } catch {
  if (!image.naturalWidth) {
   if (hero.isConnected && name === activeSeason()) {
    season = hero.dataset.season;
    saveValue('yg-season', season);
    selector.value = season;
    applySeason();
    paintSelector();
   }
   return;
  }
 }
 if (!hero.isConnected || name !== activeSeason() || hero.dataset.season === name) return;
 stopCoverEffects();
 hero.classList.remove('firstView');
 const previous = hero.querySelector('img:not(.outgoing)');
 hero.querySelector('.outgoing')?.remove();
 const intro = next.querySelector('.intro');
 const hadFocus = hero.querySelector('.read') === document.activeElement;
 hero.dataset.season = name;
 hero.setAttribute('aria-label', intro.querySelector('.kicker').textContent);
 hero.querySelector('.intro').replaceWith(intro);
 if (hadFocus) intro.querySelector('.read').focus({preventScroll:true});
 hero.prepend(image);
 const rect = hero.getBoundingClientRect();
 if (!motionPreference.matches && !motionPaused && rect.bottom > 0 && rect.top < innerHeight) {
  previous.className = 'outgoing';
  const fade = previous.animate([{opacity:1}, {opacity:0}], {duration:460, easing:'ease-in-out'});
  fade.finished.then(() => previous.remove(), () => previous.remove());
  intro.classList.add('arriving');
 } else previous.remove();
 addSeasonEffects();
}

function addSeasonEffects() {
 const hero = document.getElementById('cover');
 if (!hero) return;
 const name = hero.dataset.season;
 // Winter retains the existing 18 flakes, paths, speeds and negative delays.
 const winter = name === 'winter';
 if (winter) addSnow();
 const layer = winter ? hero.querySelector('.snowfall') : document.createElement('canvas');
 const ctx = winter ? null : layer.getContext('2d');
 if (!winter && !ctx) return;
 const paint = winter ? null : seasonRenderers[name]();
 if (!winter) {
  layer.className = 'seasonEffects';
  layer.setAttribute('aria-hidden', 'true');
  hero.append(layer);
 }
 layer.dataset.effect = name;
 const toggle = document.createElement('button');
 toggle.type = 'button';
 toggle.className = 'motionToggle';
 hero.append(toggle);

 let frame = 0, lastTime = 0, elapsed = 0, nextTime = 0;
 let width = 0, height = 0, visible = false, disposed = false;
 const interval = 1000 / (name === 'autumn' ? 30 : 60);
 function draw(now) {
  if (disposed) return;
  if (now >= nextTime - 1) {
   elapsed += lastTime ? Math.min(now - lastTime, 100) / 1000 : 0;
   lastTime = now;
   nextTime = Math.max(nextTime + interval, now + interval * .5);
   ctx.clearRect(0, 0, width, height);
   paint(ctx, width, height, elapsed);
  }
  frame = requestAnimationFrame(draw);
 }
 function sync() {
  const playing = Boolean(!disposed && visible && !document.hidden &&
   !motionPaused && !motionPreference.matches && (winter || (width && height)));
  if (winter) {
   layer.classList.toggle('playing', playing);
   return;
  }
  if (playing && !frame) frame = requestAnimationFrame(draw);
  if (!playing && frame) {
   cancelAnimationFrame(frame);
   frame = lastTime = nextTime = 0;
  }
 }
 function updateButton() {
  const label = motionPaused ? '播放封面动效' : '暂停封面动效';
  toggle.title = label;
  toggle.setAttribute('aria-label', label);
  toggle.innerHTML = motionPaused
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4l14 8-14 8z"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h3v14H6zM15 5h3v14h-3z"/></svg>';
  hero.classList.toggle('paused', motionPaused);
 }
 toggle.onclick = () => {
  motionPaused = !motionPaused;
  saveValue('yg-motionPaused', motionPaused);
  updateButton();
  sync();
 };
 function resize() {
  width = hero.clientWidth;
  height = hero.clientHeight;
  const ratio = Math.min(2, devicePixelRatio || 1);
  const left = layer.offsetLeft;
  layer.width = Math.round((width - left) * ratio);
  layer.height = Math.round(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, -left * ratio, 0);
  if (motionPaused && !motionPreference.matches) paint(ctx, width, height, elapsed);
  sync();
 }
 const sizeObserver = winter ? null : new ResizeObserver(resize);
 const visibilityObserver = new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  sync();
 });
 sizeObserver?.observe(hero);
 visibilityObserver.observe(hero);
 motionPreference.addEventListener('change', sync);
 document.addEventListener('visibilitychange', sync);
 updateButton();
 stopCoverEffects = () => {
  disposed = true;
  sync();
  sizeObserver?.disconnect();
  visibilityObserver.disconnect();
  motionPreference.removeEventListener('change', sync);
  document.removeEventListener('visibilitychange', sync);
  layer.remove();
  toggle.remove();
  stopCoverEffects = () => {};
 };
}


applySeason();
if (document.getElementById('cover')) {
 if (activeSeason() === 'winter') addSeasonEffects();
 else switchSeason(season);
}
