# Three Sisters painting (source)

The homepage animation is painted by code, not drawn by hand. Nothing in this folder is needed to host the site.
It's only here so the painting can be changed and re-rendered.

- `paint.js` paints one frame of the scene at a given time: one corn stalk, one bean vine climbing it, one squash plant
  with its pumpkin, plus the sky and the lighting.
  Plant positions, sizes and timings are in the `SCENE` section near the bottom.
- `post.js` gives each frame its oil-paint finish.
- `render.html` lets you preview a frame: open it in Chrome, then run `renderFrame(7.8)` in the console.

## Re-rendering the video (macOS)

```bash
node render-frames.mjs frames 30 7.8
swiftc -O encode.swift -o encode
./encode frames ../assets/video/three-sisters.mp4 30 2200000 h264
```

If `swiftc` complains that the SDK doesn't match the compiler, add `-sdk` with an SDK from
`/Library/Developer/CommandLineTools/SDKs/` that matches your Swift version.

Then save the first and last frames as the posters:
`frames/f0000.jpg` becomes `../assets/img/three-sisters-start.jpg`, and the last frame becomes `../assets/img/three-sisters.jpg`.

# Sketch design (source)

Everything in the sketch design's look is generated from these scripts. They need Python 3 with Pillow and fontTools.
Run them from the site's root folder.

- `furrow/build-font.py` draws the Furrow font. Each letter is a few pen strokes (the `G[...]` table) inked with a round
  marker, slightly wobbly and tilted, then traced into outlines. It writes `assets/fonts/furrow-bold.*` and
  `furrow-regular.*`. The pen widths (158 for Bold, 76 for Regular) are in the last two lines.
- `sketches/draw-sketches.py` draws the food sketches into `assets/img/sketch/icons.svg`, plus the wavy `rule.svg`
  used for dividers. Each sketch is a short list of lines and curves; add a new one with the `@icon` decorator.
- `sketches/build-hero.py` builds the homepage title sticker (`hero-words.svg`) from the Furrow letters.
  Run it after changing the font.
- `sketches/animate-hero.py` makes the homepage's stop-motion scene. The farmer and chef are cut-outs pinned at the
  joints (posed in `farmer_pose()` and `chef_pose()`), the plants grow in `corn()`, `beans()` and `squash()`, and the
  timings are in seconds. Each frame is redrawn with a fresh hand wobble, and the cream paper is re-cut around the
  drawing and nudged slightly, so it moves like stop-motion. It writes `assets/js/sketch-hero-frames.js` and the still
  `assets/img/sketch/hero-scene.svg`, and takes about half a minute.
- `grass/grass.html` paints the grass picture. Open it in Chrome, right-click the picture to save it, and export it as
  `assets/img/grass.jpg` (1800×1125) and `grass-small.jpg` (900×563). Or use a real grass photo instead.
