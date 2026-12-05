# Ordkotten – ord och begrepp

A Skolappar app for förskolan (3–5 years): a picture dictionary and word games for building Swedish
vocabulary – especially for children who learn Swedish as a second language. Everything is heard,
nothing has to be read.

- **Rummen** – six rooms (köket, kläder, kroppen, leksaker, ute, mat), four things in each. Tap a thing
  and Kotten says its word with en/ett ("en mössa", "ett äpple"). When all four are heard Kotten cheers
  and the arrow to the next room lights up.
- **Var är …?** – "Var är mössan? Tryck på mössan." Level 1: two pictures from different rooms, level 2:
  three, level 3: four from the same room. Tap the picture, or drag it to Kotten.
- **Vad är det här?** – one picture and two words to hear, in two bubbles that differ in colour, shape
  and dots (blue circle •, orange square ••). Tapping a bubble says its word, then it is judged.
  Level 1: the other word is from another room, level 2: from the same room. A bubble can also be
  dragged onto the picture.
- **Motsatser** – stor/liten (the same picture big and small), full/tom (glass, basket),
  varm/kall (sun/snowman, hot cocoa/ice cream). Every round has all three pairs.

Rounds of five tasks, then Kotten cheers ("Vill du leka en gång till?"). A wrong try gets a spoken hint
and a wiggle; after two tries Kotten shows the answer. No timer, no score to lose.

## Lpfö 18 (no Lgr22 – `curriculum.json` is `[]`)

- Förskolan ska ge varje barn förutsättningar att utveckla ett nyanserat talspråk, ordförråd och begrepp.
- Barn med ett annat modersmål än svenska ska få möjlighet att utveckla både det svenska språket och sitt
  modersmål (svenska som andraspråk, flerspråkighet). The adult view asks families to say the words in
  their own language too.
- Begrepp: stor–liten, full–tom, varm–kall.

## For the adult (in the app, "För vuxna")

What is practised, three tips for talking about the words at home in any language, an "I dag" summary
from the device (rounds per game, words heard in the rooms), "Gratis – ingen reklam, inga köp, inget
sparas utanför enheten", and the voice attribution.

## Files

- `tasks.js` – the content (rooms and words with en/ett, the questions, opposites)
- `app.js` – the engine, from Skolappar's "grund" starter, extended with the rooms, picture choices,
  word bubbles, drag, recorded lines in sequence, Kotten's moods and the day's summary
- `ljud/` – 52 recorded lines (Shipholm `speak`, voice `omni`; text in `ljud/lines.json`)
- `bilder/` – pictures (SVG): 23 reused from the other förskola apps, 5 new from Shipholm `draw`
  (kopp, jacka, träd, tomt glas, glass), egg and carrot drawn by hand in the same style
- `kotten/` – the official Kotten pictures from skolappar.org/kotten/

No speechSynthesis; without sound the pictures still glow in order and the words are written for the
adult. Progress (levels, rounds, today) is kept only in `localStorage`. Play data via
`window.skolappar?.event(...)`: `round_start`, `level`, `hint`, `round_done`, `sound_off` (a room counts
as a round, done at 100 % when all four words are heard).

Voice: OmniVoice (k2-fsa, CC BY-NC) – the full attribution is in the app's "För vuxna".
