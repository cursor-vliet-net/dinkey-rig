# RInkey Ding — Offshore Repaint

A single-level Donkey Kong-style game set on an offshore oil rig at night.
TypeScript + Vite + HTML5 canvas, no framework. Graphics are drawn procedurally,
except for two tiny embedded pixel-art faces used for the bucket-throwing boss.

Dodge the rolling paint buckets, smash them with a paint brush, and climb to the
long top beam to paint over the corrosion creeping in from the right.

## Play

- Online: https://cursor-vliet-net.github.io/dinkey-rig/ (GitHub Pages, served from `docs/`)
- Offline, no npm: download `rinkey-ding.html` and open it in a browser. It is a single file with the game script inlined.

## Run from source

    npm install
    npm run dev      # http://localhost:5174
    npm run build    # type-check + static build in dist/

## How to win

Corrosion grows along the top beam from the far right toward the left — a
visible timer, also shown as a CORROSION bar in the HUD. Climb up and walk to
the corrosion front. The roughneck then paints the corroded stretch in the
colour of the last bucket you smashed (safety orange if you smashed none).
The beam turns to shiny fresh metal, and you score a corrosion bonus for how
much of the beam is still clean. Win screen: **CORROSION FIXED!**

If the front reaches the left end of the beam, the beam snaps and the whole
rig collapses. After the fall, a black screen shows **GAME OVER** and
**TRY AGAIN**. Running out of lives uses the regular game-over panel.

Paint brushes (wooden handle, metal ferrule, wet bristles) hang on the decks.
While you hold one, you swing it and can still climb ladders (but not jump); smashing a bucket is worth 300 points and
leaves a lasting coloured splat on that deck. Buckets that roll into the MIX
drum at the bottom splash colour into the tray.

## Boss select

After the title screen, pick who throws the paint buckets: **Boss 1** or **Boss 2**.
The chosen face sits on the boss, under a hard hat, with the same throwing animation.
Your pick is remembered in `localStorage` and kept when you restart. From the game-over
(or win) screen, press **B** or **Esc** to go back and choose again.

## Controls

| Key | Action |
| --- | --- |
| ← → / A D | walk; on the boss-select screen, choose a boss |
| ↑ ↓ / W S | climb ladders |
| Space | jump |
| Enter | start / confirm boss / restart |
| B / Esc | from game over or win, return to boss select |
| P | pause |
| M | mute |

## Levels

Fixing the corrosion takes you to the next level, and your score and lives carry over. Each level makes the corrosion grow 20% faster and the boss throw 10% more paint buckets. After every level you choose a boss again: Boss 1 throws 20% more buckets, while Boss 2 throws the normal amount but the buckets roll 20% faster. Game over sends you back to level 1.

## Rebuild the single-file version

The standalone page is the Vite `index.html` with the bundled game script inlined:

    npx esbuild src/main.ts --bundle --minify --format=iife --target=es2020 --outfile=/tmp/game.js
    # inline /tmp/game.js into index.html in place of the <script type="module"> tag,
    # then save the result as rinkey-ding.html and copy it to docs/index.html

## Code layout

- `src/main.ts` fixed-timestep (60 Hz) loop
- `src/game.ts` state machine, player / bucket / boss / corrosion simulation
- `src/level.ts` girder & ladder geometry
- `src/render.ts` procedural renderer (sky, sea, corrosion, paint, sprites, HUD, boss-select)
- `src/faces.ts` embedded pixel-art boss faces
- `src/input.ts` keyboard with edge detection
- `src/audio.ts` WebAudio beeps
- `rinkey-ding.html` standalone build, `docs/index.html` is the same file for GitHub Pages
