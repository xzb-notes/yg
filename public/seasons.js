'use strict';
const seasonNames = {spring: '春', summer: '夏', autumn: '秋', winter: '冬'};
function calendarSeason() {
 return ['winter', 'spring', 'summer', 'autumn'][Math.floor((new Date().getMonth() + 1) % 12 / 3)];
}
function applySeason() {
 document.documentElement.dataset.season = Object.hasOwn(seasonNames, season) ? season : calendarSeason();
}
const selector = document.getElementById('seasonSelect');
let season = loadValue('yg-season', 'auto');
if (!Object.hasOwn(seasonNames, season)) season = 'auto';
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
  if (!image.naturalWidth && image.srcset) {
   image.removeAttribute('srcset');
   try { await image.decode() } catch {}
  }
  if (!image.naturalWidth) {
   if (hero.isConnected && name === activeSeason()) {
    season = hero.dataset.season;
    saveValue('yg-season', season);
    selector.value = season;
    applySeason();
    paintSelector();
    notify('封面暂时无法加载，请稍后再试');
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

// 仅在首页且没有开启「减少动态效果」时取动效代码。
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
let motionPaused = loadValue('yg-motionPaused', false) === true;
const artURL = new URL('season-art.js', document.currentScript.src).href;
let fetchingArt = false;
function addSeasonEffects() {
 const hero = document.getElementById('cover');
 if (!hero || motionPreference.matches || hero.querySelector('[data-effect]')) return;
 if (typeof startSeasonArt === 'function') {
  stopCoverEffects = startSeasonArt(hero) || (() => {});
  return;
 }
 if (fetchingArt) return;
 fetchingArt = true;
 const script = document.createElement('script');
 script.src = artURL;
 script.onload = () => {
  fetchingArt = false;
  if (typeof startSeasonArt === 'function') addSeasonEffects();
 };
 script.onerror = () => { fetchingArt = false; };
 document.head.append(script);
}


applySeason();
if (document.getElementById('cover')) {
 motionPreference.addEventListener('change', () => {
  stopCoverEffects();
  addSeasonEffects();
 });
 if (activeSeason() === document.getElementById('cover').dataset.season) addSeasonEffects();
 else switchSeason(season);
}
