---
name: reel
description: Make a narrated vertical explainer reel from one line, fix what feels off, post it to Instagram, or pick the next topic from past numbers. Use when the user types /reel or asks to make, change, post or plan a reel.
---

# Reel

`/reel <what it is about>` makes a reel. `/reel next` picks the next topic from past numbers.
If `node_modules` or `.cache/kokoro-int8-en-v0_19` is missing, run `npm install && npm run setup`.

## Make one

1. **Facts first.** Look up anything you aren't sure of. Never put a claim in a reel you couldn't source. Tell the user which claims you checked and where.
2. **Script** in `reels/<name>/reel.json`: `title`, `caption`, and 5 to 8 `scenes`, each with `id`, `say` and optional `hold` (extra seconds at the end). Aim for 60 to 95 words, 25 to 40 seconds.
   - First line: a surprising, true claim the viewer can picture. No greeting, no "did you know".
   - One idea per scene. Short spoken sentences. Say how it works, then where it fails.
   - Last line pays off the first, so the loop feels natural.
   - Write numbers and abbreviations the way they are spoken.
3. **Draw** in `reels/<name>/scenes.js`: `export default { <id>(s) { ... } }`, one Canvas 2D function per scene. See `reels/noise-cancelling/scenes.js`.
   - `s.t` seconds into the scene, `s.d` its length, `s.at('word')` when that word is spoken, `s.c` brand colours, `s.kit` helpers (`engine/kit.js`), `s.ctx` a 1080x1920 canvas.
   - Draw only from time. Frames render out of order, so nothing may carry over between frames. For randomness use `kit.rand(i)`.
   - Show the mechanism itself, moving. Trigger each change with `s.at()` on the word that names it.
   - The engine draws captions at y 340 to 460. Keep your drawing in x 60 to 1020, y 520 to 1480; Instagram's buttons cover the rest.
   - Original visuals only. No logos, film stills, or other creators' designs.
4. **Look.** Run `node engine/cli.js preview <name>` and open `out/<name>/preview.jpg`. Check for overlaps, cut-off text, empty scenes, muddy transitions. `preview <name> 3.5 4.0` shows exact seconds. Fix and repeat until clean.
5. **Render** with `node engine/cli.js render <name>` and give the user the video.

## Change one

Change only what the user named, preview that moment, render again. If they want it on every reel, change `brand.json`.

## Post

Run `node engine/cli.js post <name>` and show the user the caption and whether it is public or a trial. Add `--yes` only after they approve that exact post. `--trial` shows it to non-followers first; suggest it for untested formats.
If Instagram isn't connected, point to the README section; never ask for the token in chat.

## Next topic

Run `node engine/cli.js stats`, then read `data/stats.json`. Compare reels by views, skip rate, watch time, saves and shares, taking age into account: a reel under 3 days old isn't settled. Suggest three topics, each with the number behind it. With fewer than 5 reels, say it is a guess. If stats can't be read, ask for screenshots of the numbers.
