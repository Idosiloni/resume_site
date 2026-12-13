# Ido Siloni, personal site

A game-style resume. Static HTML, no build step: Vercel serves the repo as it is.

- `index.html`: the whole page (markup, CSS, main script). English + Hebrew (right-to-left), light + dark theme
- `i18n.js`: Hebrew text (`HE` for static text, plus project, UI and case-study strings)
- `js/motion.js`: shared motion helpers (`window.Motion`): reveals, view transitions, reduced-motion checks, the hero stars
- `js/three/`: the optional 3D layer, loaded only on demand
  - `stage.js`: one shared WebGL renderer that draws every 3D view (hero floor, project models, card stickers, arcade). It adds soft shadows and lighting that follows the light/dark theme. Project models can be dragged to turn, and the card stickers spin in when the Work section arrives
  - `floor.js`: the hero "arcade floor": Ido's cabinet, every project on a prize pedestal, and Player One at the controls. It leans toward the pointer (or the phone's tilt) and turns a little with scroll. Like a game hub world: hovering a prize names it, and clicking one sends Player One running over. The prize pops with a coin burst and an "OPEN!" sign, then the project opens (a second click opens it at once). Clicking the cabinet plays "PRESS START" and enters `#arcade`. Left alone, Player One wanders over to look at a prize and walks back
  - `models.js`: all models, built from three.js primitives with pixel textures drawn on a canvas
  - `arcade.js`: the `#arcade` room, with a spotlight that follows the selected cabinet
- `vendor/three.custom.js`: a trimmed three.js build (MIT, see `vendor/three.LICENSE`)
- `assets/`: photo, project art and icons. `assets/3d/` holds still images of the 3D models, shown when 3D is off. `assets/sm/` holds smaller WebP copies of the card art
- `og.png`, `og-he.png`: link-preview cards (English, Hebrew)
- `tools/`: scripts that make the files above. Not deployed (see `.vercelignore`)

## Run locally

```
python3 -m http.server 8000
```

Then open http://localhost:8000. Useful switches:

- `?lang=he` or `?lang=en`: open in that language
- `?no3d=1`: no WebGL, still images only
- `?nomotion=1`: behave as if the OS asks for reduced motion
- `#fight-to-steal`, `#spin-to-fly`, ...: open a project page directly. `#arcade` opens the arcade

Every part of the content works without JavaScript, without WebGL and with reduced motion. Motion and 3D are decoration only.

## Regenerate files

Each script needs the local server above running and Playwright installed.

- three.js build: `cd tools/three-build && npm ci && node build.mjs`. This writes `vendor/three.custom.js`. To use a three.js class that is not exported yet, add it to `entry.js`
- 3D stills: `node tools/stills/render.cjs`. This writes `assets/3d/*.webp`, including the two hero floor stills (`floor.webp`, `floor-narrow.webp`). Run it after changing `js/three/models.js` or `floor.js`
- Link-preview cards: `node tools/og/render.cjs`. This writes `og.png` and `og-he.png`. Bump `?v=` on the og tags in `index.html` afterwards

## Switches in the code

- `ACHIEVEMENTS` in `index.html`: set it to `false` to remove the trophy and achievement layer

Live: https://ido-siloni.vercel.app
