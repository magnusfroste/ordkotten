// THE CONTENT OF THE APP: a picture dictionary in six rooms and three word games.
// app.js is the engine; it plays the recorded lines in ljud/ (ljud/lines.json has their text) and
// shows the pictures in bilder/.
//
// Every noun is said with its article (en mössa, ett äpple): children who learn Swedish as a second
// language need the en/ett with the word. The "Var är …?" lines use the definite form (mössan,
// äpplet), which is how the word sounds most often in a sentence.

export const APP = {
  title: 'Ordkotten',
  storageKey: 'ordkotten',
  roundLength: 5, // tasks per round: short, then a celebration
};

// a word: its picture in bilder/, the written word with its article (for the adult and for alt),
// its recorded line ljud/ord-<id>.mp3
const W = (id, word, pic = id) => ({ id, word, pic: `bilder/${pic}.svg`, sound: `ord-${id}` });

export const ROOMS = [
  { id: 'koket', name: 'Köket', color: '#fde3c8', icon: 'kopp',
    words: [W('kastrull', 'en kastrull'), W('glas', 'ett glas'), W('stol', 'en stol'), W('kopp', 'en kopp')] },
  { id: 'klader', name: 'Kläder', color: '#d8e9fb', icon: 'mossa',
    words: [W('mossa', 'en mössa'), W('sko', 'en sko'), W('strumpa', 'en strumpa'), W('jacka', 'en jacka')] },
  { id: 'kroppen', name: 'Kroppen', color: '#fbdde3', icon: 'hand',
    words: [W('hand', 'en hand'), W('oga', 'ett öga'), W('ora', 'ett öra'), W('mun', 'en mun')] },
  { id: 'leksaker', name: 'Leksaker', color: '#e7defa', icon: 'nalle',
    words: [W('nalle', 'en nalle'), W('boll', 'en boll'), W('bil', 'en bil'), W('trumma', 'en trumma')] },
  { id: 'ute', name: 'Ute', color: '#d9f0d3', icon: 'trad',
    words: [W('sol', 'en sol'), W('blomma', 'en blomma'), W('trad', 'ett träd'), W('hus', 'ett hus')] },
  { id: 'mat', name: 'Mat', color: '#fdf1bf', icon: 'apple',
    words: [W('apple', 'ett äpple'), W('banan', 'en banan'), W('agg', 'ett ägg'), W('morot', 'en morot')] },
];
export const WORDS = Object.fromEntries(ROOMS.flatMap((r) => r.words.map((w) => [w.id, { ...w, room: r.id }])));

// "Var är …?" – the words with a recorded question (two per room)
const WHERE = ['kopp', 'kastrull', 'mossa', 'jacka', 'hand', 'oga', 'boll', 'nalle', 'trad', 'hus', 'apple', 'banan'];

// opposites: two pictures, one question. Size uses one picture twice (big and small).
const pic = (file, word) => ({ id: file, word, pic: `bilder/${file}.svg` });
const SIZE_THINGS = [pic('boll', 'en boll'), pic('nalle', 'en nalle'), pic('bil', 'en bil'), pic('hus', 'ett hus'), pic('elefant', 'en elefant'), pic('apple', 'ett äpple')];
const PAIRS = {
  full: [[pic('glas', 'ett fullt glas'), pic('glas-tomt', 'ett tomt glas')], [pic('korg-full', 'en full korg'), pic('korg-tom', 'en tom korg')]],
  varm: [[pic('sol', 'solen – varm'), pic('snogubbe', 'en snögubbe – kall')], [pic('kopp', 'varm choklad'), pic('glass', 'en glass – kall')]],
};

const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
const PRAISE = ['ja-1', 'ja-2'];
const praise = () => PRAISE[Math.floor(Math.random() * PRAISE.length)];

export const ACTIVITIES = {
  var: {
    name: 'Var är …?',
    intro: 'var-intro',
    maxLevel: 3,
    // level 1: two pictures from different rooms · 2: three · 3: four, from the same room
    makeRound(level) {
      return shuffle(WHERE).slice(0, APP.roundLength).map((id) => {
        const target = WORDS[id];
        const n = level + 1;
        const pool = level >= 3
          ? ROOMS.find((r) => r.id === target.room).words.map((w) => w.id).filter((w) => w !== id)
          : shuffle(ROOMS.filter((r) => r.id !== target.room)).map((r) => shuffle(r.words)[0].id);
        const choices = shuffle([id, ...shuffle(pool).slice(0, n - 1)]).map((k) => WORDS[k]);
        return {
          kind: 'pick', caption: `Var är ${definite(target.word)}?`, choices, answer: id,
          ask: [`var-${id}`], right: [praise(), 'answer'], rightText: target.word,
          hint: 'nastan', hintText: 'Nästan! Försök igen.', show: ['titta', 'answer'],
        };
      });
    },
  },
  vad: {
    name: 'Vad är det här?',
    intro: null,
    maxLevel: 2,
    // the picture, and two words to hear: level 1 the other word is from another room, level 2 the same room
    makeRound(level) {
      const ids = shuffle(Object.keys(WORDS)).slice(0, APP.roundLength);
      return ids.map((id) => {
        const target = WORDS[id];
        const pool = Object.values(WORDS).filter((w) => w.id !== id && (level >= 2 ? w.room === target.room : w.room !== target.room));
        const other = shuffle(pool)[0];
        return {
          kind: 'hear', caption: 'Vad är det här?', target, choices: shuffle([target, other]), answer: id,
          ask: ['vad-fraga', 'choices'], right: [praise()], rightText: target.word,
          hint: 'nastan', hintText: 'Nästan! Lyssna en gång till.', show: ['titta', 'answer'],
        };
      });
    },
  },
  mots: {
    name: 'Motsatser',
    intro: 'mots-intro',
    maxLevel: 1,
    makeRound() {
      // every round has all three pairs of opposites, then two more of any
      const kinds = [...shuffle(['stor', 'full', 'varm']), ...shuffle(['stor', 'full', 'varm']).slice(0, 2)];
      const sizes = shuffle(SIZE_THINGS);
      return kinds.map((kind, i) => {
        let a; let b; let ask; let caption; let flip = Math.random() < 0.5;
        if (kind === 'stor') {
          const thing = sizes[i];
          a = { ...thing, id: 'stor', size: 'big', word: `stor – ${thing.word}` };
          b = { ...thing, id: 'liten', size: 'small', word: `liten – ${thing.word}` };
          [ask, caption] = flip ? ['mots-liten', 'Vilken är liten?'] : ['mots-stor', 'Vilken är stor?'];
        } else {
          const [x, y] = shuffle(PAIRS[kind])[0];
          a = { ...x, id: 'a' }; b = { ...y, id: 'b' };
          if (kind === 'full') [ask, caption] = flip ? ['mots-tom', 'Vilken är tom?'] : ['mots-full', 'Vilken är full?'];
          else [ask, caption] = flip ? ['mots-kall', 'Vad är kallt?'] : ['mots-varm', 'Vad är varmt?'];
        }
        const answer = flip ? b.id : a.id;
        const word = (flip ? b : a).word;
        return {
          kind: 'pick', caption, choices: shuffle([a, b]), answer,
          ask: [ask], right: [praise()], rightText: word,
          hint: 'nastan', hintText: 'Nästan! Titta en gång till.', show: ['titta'],
        };
      });
    },
  },
};

// "en mössa" -> "mössan", "ett äpple" -> "äpplet" (only for the twelve words of WHERE)
function definite(word) {
  const [art, noun] = word.split(' ');
  if (art === 'ett') return noun.endsWith('e') || noun.endsWith('a') ? `${noun}t` : `${noun}et`;
  return noun.endsWith('a') || noun.endsWith('e') ? `${noun}n` : `${noun}en`;
}
