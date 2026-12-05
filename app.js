// The engine (from Skolappar's "grund" starter, extended for a picture dictionary and three word games):
// rounds, a gentle hint and a second try, Kotten showing the answer after two tries, rising difficulty,
// recorded lines, reward, and progress kept on the device. The content is in tasks.js.
import { APP, ROOMS, ACTIVITIES } from './tasks.js';

const $ = (id) => document.getElementById(id);
const screens = ['start', 'rooms', 'room', 'task', 'done'];
const show = (name) => {
  screens.forEach((s) => { $(s).hidden = s !== name; });
  $('progress-wrap').hidden = name !== 'task';
  $('home').hidden = name === 'start';
  document.body.dataset.screen = name;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- progress, on this device only ----
const store = {
  read() {
    try { return JSON.parse(localStorage.getItem(APP.storageKey)) || {}; } catch { return {}; }
  },
  write(patch) {
    try { localStorage.setItem(APP.storageKey, JSON.stringify({ ...this.read(), ...patch })); } catch { /* private mode */ }
  },
};

// ---- today, for the adult: rounds played and words heard (on this device only) ----
const todayKey = () => new Date().toLocaleDateString('sv-SE');
function today() {
  const d = store.read().today;
  return d && d.date === todayKey() ? d : { date: todayKey(), rounds: {}, heard: [] };
}
function noteToday(change) {
  const d = today();
  change(d);
  store.write({ today: d });
}
function paintToday() {
  const d = today();
  const names = { rum: 'Rummen', var: 'Var är …?', vad: 'Vad är det här?', mots: 'Motsatser' };
  const played = Object.entries(d.rounds).map(([k, n]) => `${names[k]} ${n}`);
  const total = Object.values(d.rounds).reduce((s, n) => s + n, 0);
  $('today').innerHTML = total || d.heard.length
    ? `<b>I dag:</b> ${total} ${total === 1 ? 'runda' : 'rundor'}${played.length ? ` (${played.join(', ')})` : ''} · ${d.heard.length} av 24 ord hörda i rummen.`
    : '<b>I dag:</b> inget spelat än på den här enheten.';
}

// ---- anonymous counts through skolappar's snippet (kotten.js), if it is loaded ----
const report = (name, value) => window.skolappar?.event(name, value);

// ---- the revision, shown on the start screen ----
(() => {
  const meta = (name) => document.querySelector(`meta[name="skolappar:${name}"]`)?.content?.trim();
  const at = $('version');
  if (at && meta('version')) at.textContent = `Version ${meta('version')}${meta('updated') ? ` · uppdaterad ${meta('updated')}` : ''}`;
})();

// ---- sound effects, made in the browser ----
let soundOn = store.read().sound !== false;
let ctx;
function tone(notes, type = 'sine', volume = 0.15) {
  if (!soundOn) return;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    let at = ctx.currentTime;
    for (const [hz, seconds] of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(hz, at);
      gain.gain.setValueAtTime(volume, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + seconds);
      at += seconds * 0.8;
    }
  } catch { /* no sound on this device: the app works without it */ }
}
const sounds = {
  pop: () => tone([[520 + Math.random() * 200, 0.09]], 'triangle', 0.12),
  right: () => tone([[660, 0.12], [880, 0.2]]),
  wrong: () => tone([[300, 0.18], [260, 0.22]], 'triangle', 0.1),
  done: () => tone([[523, 0.12], [659, 0.12], [784, 0.12], [1047, 0.3]]),
};
function paintSound() {
  $('sound').textContent = soundOn ? '🔊' : '🔇';
  $('sound').setAttribute('aria-pressed', String(soundOn));
  $('sound').setAttribute('aria-label', soundOn ? 'Ljud på' : 'Ljud av');
}

// ---- speech: recorded lines (ljud/<id>.mp3), one after the other. No browser speech, ever: with the
// sound off or a file missing the line is simply not heard – the picture glows anyway. ----
let speech = 0;     // the current sequence; a new one (or stop) cancels the old
let playing = null;
const talker = () => (!$('task').hidden ? $('task-kotten') : !$('room').hidden ? $('room-kotten') : null);
function stopSpeech() {
  speech += 1;
  if (playing) { playing.pause(); playing = null; }
  document.querySelectorAll('.glow').forEach((el) => el.classList.remove('glow'));
  document.querySelectorAll('.talking').forEach((el) => el.classList.remove('talking'));
}
function playLine(id) {
  return new Promise((resolve) => {
    if (!soundOn || !id) { resolve(false); return; }
    const audio = new Audio(`ljud/${id}.mp3`);
    playing = audio;
    const end = (ok) => { if (playing === audio) playing = null; resolve(ok); };
    audio.addEventListener('ended', () => end(true));
    audio.addEventListener('error', () => end(false));
    audio.play().catch(() => end(false));
  });
}
// steps: a line id, or {line, el} – the element glows while its line plays
async function say(steps) {
  stopSpeech();
  const mine = speech;
  for (const step of steps) {
    if (!step) continue;
    if (mine !== speech) return false;
    const { line, el } = typeof step === 'string' ? { line: step } : step;
    el?.classList.add('glow');
    const kotten = talker();
    if (!el && kotten) kotten.classList.add('talking');
    const ok = await playLine(line);
    if (!ok) await wait(soundOn ? 150 : 650); // without sound the glow still shows the order
    el?.classList.remove('glow');
    kotten?.classList.remove('talking');
    if (mine !== speech) return false;
    await wait(180);
  }
  return mine === speech;
}

// ---- Kotten's mood ----
const MOODS = { ask: 'vantar', think: 'granskar', try: 'forsok', right: 'godkand', show: 'gillar', cheer: 'jublar' };
function mood(name, img = $('task-kotten')) {
  img.src = `kotten/${MOODS[name]}.svg`;
  img.classList.remove('hop');
  void img.offsetWidth;
  if (name === 'right' || name === 'cheer') img.classList.add('hop');
}

function burst(el, symbols = ['⭐', '✨', '⭐', '✨', '🌟']) {
  if (reduced || !el) return;
  const box = document.createElement('span');
  box.className = 'sparks';
  box.setAttribute('aria-hidden', 'true');
  symbols.forEach((s, i, all) => {
    const span = document.createElement('span');
    const angle = (i / all.length) * Math.PI * 2 - Math.PI / 2;
    span.textContent = s;
    span.style.setProperty('--dx', `${Math.cos(angle) * 3}em`);
    span.style.setProperty('--dy', `${Math.sin(angle) * 3}em`);
    box.append(span);
  });
  el.append(box);
  setTimeout(() => box.remove(), 900);
}
function wiggle(el) {
  el.classList.remove('wiggle');
  void el.offsetWidth;
  el.classList.add('wiggle');
}

// ================= the rooms: tap a thing, hear its word =================
let room = null; // { index, heard:Set, done }
function paintPicker() {
  const picker = $('room-picker');
  picker.replaceChildren();
  const seen = store.read().rooms || {};
  ROOMS.forEach((r, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'room-tile';
    b.style.setProperty('--room', r.color);
    b.setAttribute('aria-label', r.name);
    b.innerHTML = `<img src="bilder/${r.icon}.svg" alt="" draggable="false"><span class="room-label">${r.name}</span>${seen[r.id] ? '<span class="room-star" aria-hidden="true">★</span>' : ''}`;
    b.addEventListener('click', () => openRoom(i));
    picker.append(b);
  });
}
function openRooms() {
  stopSpeech();
  round = null;
  paintPicker();
  show('rooms');
  say(['rum-intro']);
}
function openRoom(index) {
  stopSpeech();
  const r = ROOMS[index];
  room = { index, heard: new Set(), done: false };
  document.body.style.setProperty('--room', r.color);
  $('room-name').textContent = `${r.name}. Tryck på en sak och hör vad den heter.`;
  mood('ask', $('room-kotten'));
  const grid = $('room-grid');
  grid.replaceChildren();
  r.words.forEach((w) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'thing';
    b.dataset.word = w.id;
    b.setAttribute('aria-label', w.word);
    b.innerHTML = `<img src="${w.pic}" alt="" draggable="false"><span class="thing-word">${w.word}</span>`;
    b.addEventListener('click', () => tapThing(b, w));
    grid.append(b);
  });
  const dots = $('room-dots');
  dots.replaceChildren(...ROOMS.map((_, i) => {
    const d = document.createElement('span');
    d.className = i === index ? 'on' : '';
    return d;
  }));
  show('room');
  report('round_start');
  report('level', index + 1);
}
async function tapThing(el, w) {
  sounds.pop();
  el.classList.remove('boing');
  void el.offsetWidth;
  el.classList.add('boing', 'heard');
  room.heard.add(w.id);
  noteToday((d) => { if (!d.heard.includes(w.id)) d.heard.push(w.id); });
  mood('show', $('room-kotten'));
  const all = ROOMS[room.index].words.length;
  const ok = await say([{ line: w.sound, el }]);
  if (!ok || !room) return;
  if (room.heard.size === all && !room.done) {
    room.done = true;
    report('round_done', 100);
    noteToday((d) => { d.rounds.rum = (d.rounds.rum || 0) + 1; });
    store.write({ rooms: { ...(store.read().rooms || {}), [ROOMS[room.index].id]: true } });
    mood('cheer', $('room-kotten'));
    sounds.done();
    [...$('room-grid').children].forEach((c, i) => setTimeout(() => burst(c), i * 120));
    $('room-next').classList.add('nudge');
    await say(['ja-2']);
  } else {
    mood('ask', $('room-kotten'));
  }
}
function stepRoom(by) {
  $('room-next').classList.remove('nudge');
  openRoom((room.index + by + ROOMS.length) % ROOMS.length);
}

// ================= the games: rounds of tasks =================
let game = null;   // key in ACTIVITIES
let round = null;  // { tasks, index, firstTry, streak, tries, task, busy }
const levels = () => store.read().levels || {};
function levelOf(key) { return Math.min(levels()[key] || 1, ACTIVITIES[key].maxLevel); }

function paintProgress() {
  const n = round.tasks.length;
  $('progress').style.width = `${(round.index / n) * 100}%`;
  $('progress-wrap').setAttribute('aria-valuenow', String(round.index));
  $('progress-wrap').setAttribute('aria-valuemax', String(n));
}

const choiceEl = (id) => [...$('choices').children].find((c) => c.dataset.word === id);
// the steps say() plays for a list of line ids and the words 'choices' and 'answer'
function steps(list, task = round.task) {
  const out = [];
  for (const part of list) {
    if (part === 'choices') [...$('choices').children].forEach((el, i) => out.push({ line: task.choices[i].sound, el }));
    else if (part === 'answer') out.push({ line: task.choices.find((w) => w.id === task.answer).sound, el: choiceEl(task.answer) });
    else out.push(part);
  }
  return out;
}

function nextTask(first) {
  const task = round.tasks[round.index];
  round.task = task;
  round.tries = 0;
  round.busy = false;
  $('caption').textContent = task.caption;
  $('feedback').textContent = '';
  mood('ask');
  paintProgress();
  const stage = $('stage');
  const choices = $('choices');
  stage.replaceChildren();
  choices.replaceChildren();
  stage.className = `stage kind-${task.kind}`;
  choices.className = `choices kind-${task.kind} n${task.choices.length}`;
  if (task.kind === 'hear') buildHear(task); else buildPick(task);
  const intro = first ? ACTIVITIES[game].intro : null;
  say([intro, ...steps(task.ask, task)]);
}

// ---- pick: tap (or drag up to Kotten) the right picture ----
function buildPick(task) {
  task.choices.forEach((word) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `choice${word.size ? ` size-${word.size}` : ''}`;
    el.setAttribute('aria-label', word.word);
    el.dataset.word = word.id;
    el.innerHTML = `<img src="${word.pic}" alt="" draggable="false">`;
    makeDraggable(el, () => choose(el, word.id), () => $('task-kotten'));
    $('choices').append(el);
  });
}

// ---- hear: a picture, and two words to choose from ----
const SPEAKER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
function buildHear(task) {
  const target = document.createElement('div');
  target.className = 'card target drop';
  target.innerHTML = `<img src="${task.target.pic}" alt="${task.target.word.split(' ')[1]}" draggable="false">`;
  $('stage').append(target);
  task.choices.forEach((word, i) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `word-bubble b${i}`;
    el.setAttribute('aria-label', word.word);
    el.dataset.word = word.id;
    // the two bubbles differ in colour AND shape, so they can be told apart without reading
    el.innerHTML = `${SPEAKER}<span class="pips" aria-hidden="true">${'●'.repeat(i + 1)}</span><span class="bubble-word">${word.word}</span>`;
    makeDraggable(el, () => choose(el, word.id), () => $('stage').querySelector('.drop'));
    $('choices').append(el);
  });
}

// tap, or drag onto the drop target: both choose it
function makeDraggable(el, pick, dropTarget) {
  let start = null;
  let dragged = false;
  el.addEventListener('pointerdown', (e) => {
    if (el.disabled || round?.busy) return;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId };
    dragged = false;
    try { el.setPointerCapture(e.pointerId); } catch { /* fine */ }
  });
  el.addEventListener('pointermove', (e) => {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (!dragged && Math.hypot(dx, dy) > 12) { dragged = true; el.classList.add('dragging'); }
    if (dragged) el.style.transform = `translate(${dx}px, ${dy}px) scale(1.05)`;
  });
  const end = (e) => {
    if (!start || e.pointerId !== start.id) return;
    const wasDragged = dragged;
    start = null;
    el.classList.remove('dragging');
    el.style.transform = '';
    if (!wasDragged) return; // a tap: the click below chooses
    const r = dropTarget()?.getBoundingClientRect();
    if (r && e.type === 'pointerup' && e.clientX > r.left - 30 && e.clientX < r.right + 30 && e.clientY > r.top - 30 && e.clientY < r.bottom + 30) pick();
    el.dataset.dragged = '1';
    setTimeout(() => { delete el.dataset.dragged; }, 50);
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('click', () => { if (!el.dataset.dragged) pick(); });
}

async function choose(el, id) {
  const { task } = round;
  if (el.disabled || round.busy) return;
  if (task.kind === 'hear') {
    // the child hears the word it chose before it is judged
    round.busy = true;
    await say([{ line: task.choices.find((w) => w.id === id).sound, el }]);
    if (round?.task !== task) return;
    round.busy = false;
  }
  if (id !== task.answer) {
    round.tries += 1;
    round.streak = 0;
    el.disabled = true;
    el.classList.add('wrong');
    el.insertAdjacentHTML('beforeend', '<span class="mark" aria-hidden="true">✗</span>');
    sounds.wrong();
    report('hint');
    mood('try');
    wiggle(el);
    if (round.tries >= 2) {
      // after two tries Kotten shows it
      await wait(500);
      if (round?.task === task) rightPick(choiceEl(task.answer), true);
      return;
    }
    $('feedback').textContent = task.hintText;
    say([task.hint, ...steps(task.ask.filter((s) => !s.startsWith('vad-')))]).then(() => { if (round?.task === task) mood('ask'); });
    return;
  }
  await rightPick(el);
}

async function rightPick(el, shown = false) {
  const { task } = round;
  round.busy = true;
  stopSpeech();
  el.classList.add('right');
  if (!el.querySelector('.mark')) el.insertAdjacentHTML('beforeend', '<span class="mark" aria-hidden="true">✓</span>');
  for (const b of $('choices').children) b.disabled = true;
  mood(shown ? 'show' : 'right');
  if (!shown) { sounds.right(); burst(el); }
  $('feedback').textContent = `${shown ? 'Titta! ' : 'Ja! '}${task.rightText}`;
  await say(steps(shown ? task.show : task.right));
  scored(!shown && round.tries === 0, shown);
}

// ---- after each task ----
async function scored(firstTry, shown) {
  if (firstTry) { round.firstTry += 1; round.streak += 1; }
  const max = ACTIVITIES[game].maxLevel;
  const all = levels();
  let level = levelOf(game);
  if (round.streak >= 3 && level < max) { level += 1; round.streak = 0; report('level', level); }
  else if (shown && level > 1) level -= 1;
  store.write({ levels: { ...all, [game]: level } });
  round.index += 1;
  await wait(shown ? 1000 : 600);
  if (!round || $('task').hidden) return;
  if (round.index >= round.tasks.length) finish(); else nextTask(false);
}

function finish() {
  const n = round.tasks.length;
  report('round_done', Math.round((round.firstTry / n) * 100));
  store.write({ rounds: (store.read().rounds || 0) + 1 });
  noteToday((d) => { d.rounds[game] = (d.rounds[game] || 0) + 1; });
  $('progress').style.width = '100%';
  // every finished task gets a star: no score pressure for the youngest
  $('result').textContent = '★'.repeat(n);
  $('result').setAttribute('aria-label', `${n} stjärnor`);
  const reward = $('reward');
  reward.replaceChildren();
  if (!reduced) {
    ['⭐', '🎉', '✨', '🌟', '🎈', '⭐', '✨', '🎉'].forEach((symbol, i, all) => {
      const span = document.createElement('span');
      const angle = (i / all.length) * Math.PI * 2;
      span.textContent = symbol;
      span.style.setProperty('--dx', `${Math.cos(angle) * 5}em`);
      span.style.setProperty('--dy', `${Math.sin(angle) * 4}em`);
      reward.append(span);
    });
  }
  show('done');
  sounds.done();
  paintBest();
  setTimeout(() => { if (!$('done').hidden) say(['igen']); }, 700);
}

function start(key) {
  if (key === 'rum') { openRooms(); return; }
  game = key;
  const level = levelOf(key);
  round = { tasks: ACTIVITIES[key].makeRound(level), index: 0, firstTry: 0, streak: 0, tries: 0, task: null, busy: false };
  document.body.dataset.game = key;
  show('task');
  report('round_start');
  report('level', level);
  nextTask(true);
}

function home() {
  stopSpeech();
  round = null;
  room = null;
  paintToday();
  show('start');
}

function paintBest() {
  const n = store.read().rounds || 0;
  $('best').textContent = n ? '★'.repeat(Math.min(n, 10)) : '';
  $('best').setAttribute('aria-label', n ? `${n} rundor klara` : '');
}

// ---- wiring ----
paintSound();
paintBest();
paintToday();
show('start');
document.querySelectorAll('.game').forEach((b) => b.addEventListener('click', () => start(b.dataset.game)));
$('start-speak').addEventListener('click', () => say(['hej']));
$('start-kotten').addEventListener('click', () => say(['hej']));
$('adult').addEventListener('toggle', paintToday);
$('again').addEventListener('click', () => start(game));
$('other').addEventListener('click', home);
$('home').addEventListener('click', () => { if (!$('room').hidden) openRooms(); else home(); });
$('room-prev').addEventListener('click', () => stepRoom(-1));
$('room-next').addEventListener('click', () => stepRoom(1));
$('room-speak').addEventListener('click', () => say(['rum-intro']));
$('room-kotten').addEventListener('click', () => say(['rum-intro']));
$('speak').addEventListener('click', () => { if (round && !round.busy) say(steps(round.task.ask)); });
$('sound').addEventListener('click', () => {
  soundOn = !soundOn;
  store.write({ sound: soundOn });
  if (!soundOn) { stopSpeech(); report('sound_off'); }
  paintSound();
});
