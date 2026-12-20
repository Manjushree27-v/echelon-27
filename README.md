# ECHELON'27 — Website

Official site for **ECHELON'27**, a national level 36-hour hardware hackathon by Dr. Ambedkar Institute of Technology × IEEE SB, Bengaluru. Dates: 15–17 March 2027.

The site has two pages:

- `index.html` — home page: hero, about, domains, timeline, prizes, sponsors, FAQ, contact.
- `sponsors.html` — the sponsors and partners page.

Both pages share one stylesheet, one script and one 3D background.

---

## Tech stack

| Layer | What is used |
|---|---|
| Markup | Plain HTML5, two static pages. No framework, no templating. |
| Styles | One hand-written CSS file (`styles.css`). CSS variables, grid, flexbox, clamp() for fluid type, `backdrop-filter`, `mask`, keyframe animations. |
| Scripts | Vanilla JavaScript (`main.js`), no libraries. Native ES modules. |
| 3D background | **Three.js** r170 — procedural neon city. Postprocessing with `EffectComposer`, `RenderPass`, `UnrealBloomPass` and `OutputPass`. Rendered on a `<canvas>`. |
| Bundler | **esbuild** (dev dependency). Bundles `src/city.js` + Three.js into `vendor/city.bundle.js`. |
| Fonts | Google Fonts: **Orbitron** (headings), **Rajdhani** (body), **Chakra Petch** (labels, mono numbers). |
| Graphics | PNG and JPG assets in `assets/`. Logo plates use cream backgrounds so each logo keeps its own colours. |
| Hosting | Any static host — GitHub Pages, Vercel, Netlify. No server, no database, no build step at deploy time. |
| Package manager | npm, with `package-lock.json` committed. |

No backend. No cookies. No analytics.

---

## Project structure

```
.
├── index.html              Home page
├── sponsors.html           Sponsors and partners page
├── styles.css              All styling for both pages
├── main.js                 All interaction logic for both pages
├── src/
│   └── city.js             Three.js city scene (source)
├── vendor/
│   └── city.bundle.js      Built city scene, loaded as an ES module
├── assets/
│   ├── logo-original.png   Logo and favicon
│   ├── domains/            5 domain card images (jpg)
│   └── sponsors/           4 partner logos (png, 640×400)
├── package.json
└── README.md
```

The two HTML files must stay in the same folder, because all links between them are relative.

---

## Getting started

1. Install the tools you need to build the city (not needed to view the site):

   ```bash
   npm install
   ```

2. Start a local server:

   ```bash
   npm start
   ```

   This runs `python3 -m http.server 3000`. Open <http://localhost:3000>.

   Any static server works. Do not open the HTML file directly with `file://`, because the ES module in `vendor/` needs an HTTP origin.

3. Rebuild the city bundle after you edit `src/city.js`:

   ```bash
   npm run build
   ```

   This writes `vendor/city.bundle.js`. Commit the new file.

---

## Deploy

**Vercel:** import the repo, framework preset **Other**, build command empty, output directory the repo root. Deploy.

**GitHub Pages:** push the files and serve the branch root. No build step.

Keep the file names and folder paths as they are. `index.html` must stay at the root.

---

## How the site works

**3D city backdrop**
- `src/city.js` builds a procedural neon skyline with streets, towers, windows, signs and a flying car.
- The camera moves forward as you scroll, so the city feels like it flies past.
- If WebGL is blocked, or the visitor asks for reduced motion, the canvas stays hidden and an inline SVG skyline shows instead.
- The city is not blurred by scroll. Text and cards stay sharp the whole way down.

**Home page motion**
- Hero content drifts slightly on scroll, then fades out only near the end of the hero.
- A custom cursor: a round cyan dot plus a trailing ring that follows the pointer without overlapping it.
- Text reveals on scroll. Section titles are split into letters for a stagger effect. Any title marked `data-nosplit` is skipped, so long words do not break.
- Domains scroll sideways when you turn the mouse wheel over the rail. A clickable progress line sits under the cards.
- Countdown to the event, animated prize and team counters, timeline with phase tabs, FAQ accordion, and a details modal.
- Navigation is keyboard friendly. Every animated part respects `prefers-reduced-motion`.

**Sponsors page**
- Reuses `styles.css`, `main.js` and the city, with a small page level `<style>` block.
- Four partner cards: cream logo plate, navy card body, name, role line.
- A "Become a sponsor" button opens a mail draft to `echelon@drait.edu.in`.
- The page fits one screen on desktop.

---

## Editing content

| What you want to change | Where |
|---|---|
| Dates, venue, prize text, timeline, FAQ | `index.html` |
| Partner cards and logos | `index.html` (home section) and `sponsors.html`; images in `assets/sponsors/` |
| Domain cards and images | `index.html`; images in `assets/domains/` |
| Colours, spacing, type scale | `styles.css` (variables at the top) |
| Scroll, cursor, rail and modal behaviour | `main.js` |
| City shape, colours and camera path | `src/city.js`, then `npm run build` |

**Palette (fixed):**

| Name | Hex |
|---|---|
| Black | `#050608` |
| Midnight | `#0A1A2F` |
| Tech blue | `#0F4C75` |
| Cyan | `#00C8FF` |
| Neon blue | `#4DD8FF` |
| Silver | `#D9DDE3` |
| Gold | `#C9A24A` |
| White | `#FFFFFF` |

---

## Browser support

Current Chrome, Edge, Firefox and Safari, desktop and mobile. The site needs WebGL, ES modules and CSS custom properties. Older browsers get the flat SVG skyline and static content.

---

## Contact

- Email: echelon@drait.edu.in
- Organisers: Dr. Ambedkar Institute of Technology × IEEE Student Branch, Bengaluru

---

© 2027 ECHELON'27. All rights reserved.
