# Companion Planting: 2027 Yale Food Systems Symposium site

A plain HTML/CSS/JS site with no build step. Open `index.html` in a browser, or upload the whole folder to any static host.
To preview locally, run `python3 serve.py` in this folder, then visit http://localhost:8123.
Pages reload by themselves when a file changes, and nothing is cached. (`serve.py` is only for previewing; it isn't needed to host the site.)

There are two designs of the same site, so you can show people both options:

- **Sketch** (the root folder, what visitors see first): two-tone Yale blue and cream, set in the painted design's fonts, with simple line sketches over an aerial view of farm rows. http://localhost:8123
- **Painted** (`painted/`): blue, with the Three Sisters growing in dots. http://localhost:8123/painted/

A small "Design: Painted / Sketch" switch in the bottom-left corner of every page jumps to the same page in the other design.
To hide it, set `showDesignSwitch: false` in `assets/js/settings.js`.

## Pages

Both designs have the same six pages: `index.html`, `sessions.html`, `schedule.html`, `team.html`, `past.html` and `contact.html`.
Each page is pared down to a title and a line or two.

| File | Page |
| --- | --- |
| `index.html` | Home: hero, theme, session cards, registration |
| `sessions.html` | The seven sessions, one short line each |
| `schedule.html` | Outline of the day (add times when known) |
| `team.html` | The organizers |
| `past.html` | 2025 Healing Harvest and 2023 Reimagining "Regenerative" |
| `contact.html` | Questions, sponsors & booths, mailing address |

## The sketch design (root folder)

| File | What it does |
| --- | --- |
| `*.html` | The six pages. |
| `assets/css/sketch.css` | All its styles. The two colours are `--cream` and `--ink` at the top. `--ink` is Yale blue; the comment next to it has the original red, so switching back is a one-line change. |
| `assets/js/sketch.js` | Its header/menu, footer, registration and email links, the homepage animation player, the design switch, and the paper effect. Every piece of paper on the field photo (the homepage title, its tag, and the register button and date at the bottom) is cream paper cut out around its own words, with slightly torn edges; the replay button under the animation is a round torn disc (`paper-disc`) with a drawn arrow; and the scene's paper has the same torn edge. These are SVG filters made near the top of `sketch.js` (`cutOut()` and `tear()`): the first number is how far the paper reaches past the words, the second how rough the tear is. Which piece uses which is set in `sketch.css` under "Paper on the field". Underlines are drawn too: a nearly straight hand-drawn line (`LINE` in `sketch.js`), always under links in text and on hover or for the current page in the menus and session tiles. |
| Fonts | The same Google Fonts as the painted design: Newsreader for titles (all upright, no italics) and Inter Tight for menus, buttons and all other text, in sentence case. The earlier hand-lettered font, Furrow, is still in `assets/fonts/furrow-*` but no longer used. To bring it back, ask for the sketch pages as they were in the commit "Blue sketch design, one-seed animation…" (`edce35c`), or restore `sketch.css`, the six root `.html` files and `sketch.js` from it. |
| `assets/img/yfss-logo.svg` | The Yale Food Systems Symposium logo at the top of every page, with no background. It takes the colour of the header (navy in the sketch design, white in the painted one). Traced from `art-source/logo/original.png`. |
| `assets/img/favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` | The browser-tab icon (and phone bookmark icon): the same logo in navy on a white disc. Made from the logo by `art-source/logo/make-favicon.py`. |
| `assets/img/sketch/icons.svg` | The food sketches (corn, beans, squash, carrot, bread, basket and more), used as icons throughout, plus the replay arrow. |
| `assets/img/sketch/hero-words.svg` | The earlier hand-lettered title sticker, no longer used: the homepage title is now text, cut out in torn paper. |
| `assets/js/sketch-hero-frames.js` | The homepage's stop-motion scene: a farmer plants one seed, a chef waters it, and corn, beans and squash all come up out of that one mound. Two tones only: the corn is cream paper, while the bean leaves, squash and pumpkin are solid ink with cream lines, so the three plants are easy to tell apart. About 5 seconds at 10 frames a second, played once (with a "Play again" button). About 330 KB. |
| `assets/img/sketch/hero-scene.svg` | The scene's last frame, shown if JavaScript is off. (Visitors who ask for reduced motion see the last frame without the animation.) |
| `assets/img/farm*.jpg` | The field behind the homepage stickers: a drone photo looking straight down on rows of cabbage, lettuce and kale. It's ["Aerial View of Fields with Crops" by Kelly](https://www.pexels.com/photo/aerial-view-of-fields-with-crops-11733084/), free to use under the [Pexels license](https://www.pexels.com/license/) (no credit required, but it's nice to give one). The earlier pictures are still there: `farm-painted*.jpg` (computer-painted rows) and `grass*.jpg`; the comment above `.field` in `sketch.css` says how to switch. |

The sketches, and the earlier Furrow font, title sticker, painted field and grass pictures, are generated by scripts in `art-source/` (see `art-source/README.md`). The field photo isn't.

## The painted design (`painted/`)

| File | What it does |
| --- | --- |
| `painted/*.html` | The six pages. They load their files from `../assets/`. |
| `assets/css/style.css` | All its styles. Colors, fonts and spacing are CSS variables at the top. Every button is an outline. |
| `assets/js/site.js` | Its header/menu (the `NAV` list), footer, registration and email links, and the design switch. |
| `assets/js/halftone.js` | Draws the pixel clouds and the halftone squash. |
| `assets/js/garden.js` | Draws the homepage's growing Three Sisters. |
| `assets/img/grain.png` | The film-grain texture laid over every page. |

The homepage hero has the Three Sisters in the middle (one corn stalk, a bean vine climbing it, and squash with a flower
and a pumpkin at its feet), with "Companion Planting" and "Yale Food Symposium 2027" centred over them.
The plants are drawn live in dots, like the halftone squash and clouds, and grow in about 5 seconds; a small ↻ button
in the corner grows them again. Visitors who ask their system for reduced motion see them already grown.
The colour of the dots is `.garden { color: … }` in `style.css`; the plants' shapes, sizes and timings are in `garden.js`.

The earlier oil-painted video (`assets/video/three-sisters.mp4` and its posters `assets/img/three-sisters*.jpg`)
is no longer on the page, but the files are still there in case you want it back.

Fonts are free Google Fonts: Newsreader (headings), Inter Tight (body) and IBM Plex Mono (labels and buttons).

## Things to fill in

1. **Registration link and contact email**: edit the two values in `assets/js/settings.js`. Both designs use them.
   While they're empty, the site shows "Registration opens soon" and "Email address coming soon",
   and the header button links to the Contact page. Once a registration link is set, it becomes "Register".
2. **Team photos**: everyone's photo is in. Each person has two crops, named after them (for example `sarah-rosenthal.jpg`):
   a 4:5 one in `assets/team/` for the painted cards, and a square one in `assets/team/round/` for the sketch's drawn circles.
   To swap a photo, replace both files and keep the name. If a file is missing, that card shows initials instead.
   Celia's and Julia's originals were cropped tight at the top, so a little blurred background was added above their heads.
3. **Date and venue**: search for "Spring 2027" and "to come" in the HTML files (root and `painted/`).
4. **Speakers**: there's no keynote line on the Sessions page for now; add one to `sessions.html` and `painted/sessions.html` once speakers are confirmed.
5. **Navigation menu**: edit the `NAV` list in `assets/js/sketch.js` (sketch) or `assets/js/site.js` (painted).

## Hosting

The site is published with GitHub Pages from the `main` branch of its GitHub repository.
To update the live site, commit and push to `main`; it rebuilds in about a minute.
`.nojekyll` tells GitHub to serve the files as they are.
