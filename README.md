# Christmas vacation countdown

A static page that counts down to **December 17, 2026, 4:30 p.m. America/Toronto** (Eastern), then stays on a “You’re off” scene.

## Open locally

From this folder:

```bash
python3 -m http.server 8765
```

Visit `http://localhost:8765`.

## What the page does

Days left set the mood. Many days out, the night stays cool and quiet. The colors warm as December 17 gets closer. That calendar day, including the hours before 4:30 p.m., is the most festive. At 4:30 p.m. the countdown ends, the door opens, and the page stays there.

The numbers hang in ornaments that sway at different speeds. Under them, candles lead to a door. If the browser asks for reduced motion, the sway, flames, and weather motion stop, and the 3D canvas stays hidden.

Each calendar date shows one Christmas passage from the King James Version, which is public domain, plus the reference and a short note. The same month and day always gets the same passage. The wording is the KJV text, not a paraphrase.

Weather for Thorndale, Ontario (N0M 2P0) — snow, rain, clear, or overcast — comes from [Open-Meteo](https://open-meteo.com/), which does not use an API key. If the forecast cannot be loaded, the countdown, candles, and verse still stand on their own.

## Netlify

`netlify.toml` publishes this folder as a static site and does not run a build. Connect the repository in Netlify when you want it online.

## Background

`#background-slot` holds a Three.js WebGL canvas behind the words. The countdown and verse stay in the HTML. `.sky` is still the flat backdrop, and weather sits above the slot.

About nine days out, the 3D layer is a quiet start: a little soft snow and a few dim lights, in the same evening colors as the page. Closer days add more snow and lights. December 17 is the fullest of that field. The tree is not drawn yet. An empty group named `tree` is reserved for it, for the December 17 scene.

If WebGL cannot start, or the browser asks for reduced motion, the canvas is removed and the 2D page stays.
