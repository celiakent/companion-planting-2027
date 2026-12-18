# Sketch design (source)

Everything in the site's look is generated from these scripts. They need Python 3 with Pillow and fontTools.
Run them from the site's root folder.

- `furrow/build-font.py` draws the Furrow font (no longer used; the pages now use the Google Fonts Newsreader and Inter Tight). Each letter is a few pen strokes (the `G[...]` table) inked with a round
  marker, slightly wobbly and tilted, then traced into outlines. It writes `assets/fonts/furrow-bold.*` and
  `furrow-regular.*`. The pen widths (158 for Bold, 76 for Regular) are in the last two lines.
- `sketches/draw-sketches.py` draws the food sketches into `assets/img/sketch/icons.svg`, plus the wavy `rule.svg`
  used for dividers. Each sketch is a short list of lines and curves; add a new one with the `@icon` decorator.
- `sketches/build-hero.py` builds the earlier homepage title sticker (`hero-words.svg`, no longer used) from the Furrow letters.
  Run it after changing the font.
- `sketches/animate-hero.py` makes the homepage's stop-motion scene: the farmer plants one seed, the chef waters it,
  and corn, beans and squash come up out of that one mound. The farmer and chef are cut-outs pinned at the joints
  (posed in `farmer_pose()` and `chef_pose()`), and the plants grow in `corn()`, `beans()` and `squash()`.
  Timings are in seconds; the story is outlined at the top of "the story" section, and the film is 5 seconds (`END`).
  Shapes are cream with an ink outline, or `SOLID` (ink, edged and lined in cream). `INK` and `CREAM` are used only for
  the still picture; on the page the colours come from `sketch.css`. Each frame is redrawn with a fresh hand wobble, and the cream paper is re-cut around the
  drawing and nudged slightly, so it moves like stop-motion. It writes `assets/js/sketch-hero-frames.js` and the still
  `assets/img/sketch/hero-scene.svg`, and takes about 20 seconds.
- `farm/farm.html` paints the earlier field picture (the site now uses a photo instead): rows of collards, cavolo nero,
  curly kale and cabbage seen from above, on soil with straw paths. The rows are set up in `BANDS` near the top; each crop
  is drawn leaf by leaf in its own function (`kale()`, `lacinato()`, `broad()`). Open it in Chrome, right-click the
  picture to save it, and export it as `assets/img/farm-painted.jpg` (1800×1125) and `farm-painted-small.jpg` (900×563).
- `grass/grass.html` paints the earlier grass picture. Open it in Chrome, right-click the picture to save it, and export it as
  `assets/img/grass.jpg` (1800×1125) and `grass-small.jpg` (900×563). Or use a real grass photo instead.

# Logo (source)

- `logo/original.png` is the Yale Food Systems Symposium logo as supplied (small, on white).
- `logo/trace-logo.py` traces it into `assets/img/yfss-logo.svg` with no background, in the page's text colour.
  The stem, the two leaf stems and the outer circle are drawn by hand in the script, since they are too thin in the
  original to trace. Run it from the site's root folder: `python3 art-source/logo/trace-logo.py`.
- `logo/make-favicon.py` makes the browser-tab icons from that SVG: `assets/img/favicon.svg` (navy logo on a white
  disc, so it shows on light and dark tabs), `favicon-32.png` for browsers that don't take SVG icons, and
  `apple-touch-icon.png` (180px on white) for iPhone and iPad bookmarks. Run it after `trace-logo.py`:
  `python3 art-source/logo/make-favicon.py`. The pages link the icons with `?v=2` on the end; raise that number whenever the icon changes, or
  browsers keep showing the one they saved.
