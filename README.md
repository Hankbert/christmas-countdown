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

The numbers hang in ornaments that sway at different speeds. Under them, candles lead to a door. If the browser asks for reduced motion, the sway, flames, and weather motion stop.

Each calendar date shows one Christmas passage from the King James Version, which is public domain, plus the reference and a short note. The same month and day always gets the same passage. The wording is the KJV text, not a paraphrase.

Weather for Thorndale, Ontario (N0M 2P0) — snow, rain, clear, or overcast — comes from [Open-Meteo](https://open-meteo.com/), which does not use an API key. If the forecast cannot be loaded, the countdown, candles, and verse still stand on their own.

## Netlify

`netlify.toml` publishes this folder as a static site and does not run a build. Connect the repository in Netlify when you want it online.

## A later 3D background

`#background-slot` is an empty full-viewport layer behind the words, with `pointer-events: none`. A canvas can be placed inside it without moving the layout. `.sky` is the flat backdrop behind that slot. Weather sits above the slot.
