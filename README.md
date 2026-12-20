# Wayne Connect — Community Resource Hub

**FBLA Website Design 2026–2027 · Topic: Community Resource Website**
Created by Jaineil Rana.

Wayne Connect gathers the organizations, programs, services and events that support residents of Wayne, New Jersey into one accessible, searchable site.

## Install Wayne Connect

**[Open Wayne Connect on your phone](https://jaigod.github.io/wayne-connect/)**

On a computer? Scan this code with your phone’s camera.

[![QR code to open Wayne Connect](media/wayne-connect-qr.png)](https://jaigod.github.io/wayne-connect/)

### Samsung and other Android phones

1. Open the link in **Chrome**. If it opens inside GitHub, choose **Open in browser**.
2. Tap **⋮** → **Add to Home screen** → **Install**.
3. Confirm, then tap the **Wayne Connect** icon on your Home screen.

If Chrome offers **Create shortcut** instead, tap it for quick access. The web app works without an APK.

### iPhone

Open the link in **Safari**, tap **Share** → **Add to Home Screen**, turn on **Open as Web App** if shown, then tap **Add**.

## Features
- **Verified local guide:** 32 Wayne resources, each with hours, phone, directions and numbered citations.
- **Live search:** pulls current places from OpenStreetMap (Overpass API) and shows them on a Leaflet map, with a search-radius control and "search near another place."
- **AI guide (every page):** answers plain-language questions using Claude (or OpenAI or Gemini), grounded only in the verified guide (retrieval-augmented generation). Points to 911 or 988 first in a crisis. Falls back to an on-device answer engine when offline.
- **Community calendar:** real upcoming dates generated from published recurring schedules, with downloadable .ics calendar events.
- **Get Help Now:** 911, 988 and 211 buttons, plus a three-step wizard that builds a personal plan you can save, print or share.
- **My List:** save any listing and print it.
- **Accessibility:** WCAG 2.2 AA target, Atkinson Hyperlegible font, text size, high-contrast and dark modes, skip link, keyboard support, screen-reader announcements, translation into ten languages.
- **Works offline:** service worker (progressive web app).
- **Metrics:** KPI plan plus a live, privacy-friendly on-device usage dashboard and a Web Vitals check (About page).

## Project structure
```
src/pages/        page content (one file per page)
src/assets/       CSS, JavaScript, data.js (the verified guide), icon
build.py          applies one shared template to every page -> docs/
netlify/functions/chat.js   secure AI proxy (API key stays on the server)
docs/             the built website (served by GitHub Pages and Netlify)
```

## Build
```
python3 build.py
```

## AI setup
The AI runs in a Netlify Function so the key is never exposed in the browser.
- On Netlify, the **AI Gateway** supplies Claude access automatically after the first production deploy, with no key needed.
- To use your own key instead, add `ANTHROPIC_API_KEY` (or set `AI_PROVIDER=openai` with `OPENAI_API_KEY`, or `AI_PROVIDER=gemini` with `GEMINI_API_KEY`) in Netlify under **Project configuration → Environment variables**. `AI_MODEL` overrides the model.
- **Never commit an API key to this repository.**

## Data
Resource information was verified in December 2026 from the sources listed on the Sources page. Map data © OpenStreetMap contributors (ODbL).

## 3D and 2D artwork (Blender + Three.js)

- `src/scene/blender_assets.py` builds the oak, lantern, stone, grass blade and ivy leaf in Blender and exports them as GLB (`src/assets/forest/`), and renders the bark, leaf-sprig, grass-strip and frame textures.
- `src/scene/blender_tree_render.py` renders the two still pictures of the tree (`src/assets/tree/`) that show when live 3D is off or unavailable.
- `src/scene/art2d.py` renders the flat artwork in `src/assets/forest2d/` (vine frame, vine divider, wooden medallion, plank, forest-floor strip).
- `src/scene/scene3d.js` is the live scene (Three.js, MIT). Bundle it with `src/scene/build.sh` into `src/assets/scene3d.js`.
- Every control in the scene is a normal HTML button or link placed over the 3D objects, so it works with a keyboard, touch and screen readers. Accessibility Settings can turn 3D off, lower the graphics quality or stop motion.
