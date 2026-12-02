# Ashbearer

3D fantasy party RPG — walk the party through three regions and fight in real time.

Made by **Pedro** with Claude.

- Play (Claude Artifact, v4): https://claude.ai/artifact/3Srsrwdy6kaF3YeuViMUnV
- Older v3 page: https://claude.ai/artifact/BHyTyDZsNZcYUHDxfm78ZR
- Play locally: open `index.html` (works from a static server, e.g. `npm run serve`, or straight from disk)

## Layout
| Path | What |
|---|---|
| `index.html` | page shell + loading screen |
| `css/style.css`, `css/fonts.css` | styles; self-hosted fonts (`fonts/*.woff2`) |
| `js/boot.js` | loads everything in order, progress bar, "tap to reload" error toast |
| `js/content.js` | game data (acts, events, items, text) |
| `js/core.js` … `js/main.js` | engine modules, loaded in this order: core, textures, world, actors, vfx, combat, powers, ui, audio, game, main |
| `vendor/three.bundle.js` | three.js 0.170.0 + addons (no CDN at runtime) |
| `tools/` | `vendor.mjs` (rebuild vendor + fonts from npm), `build.mjs` (minified copy in `dist/` for publishing) |

The JS files are classic scripts sharing one global `AB` (declared in `core.js`); keep `import`/`export` out of them.

## Commands
```bash
npm install        # three, fonts, esbuild (dev only)
npm run vendor     # rebuild vendor/three.bundle.js + fonts after a version bump
npm run build      # dist/ = minified copy that gets published as the Artifact
```

Debug hooks in the browser console: `__ab.state()`, `__ab.fps()`, `__ab.bootTimes()`, `__ab.setQuality('low')`.

## Rules for this repo
This repo is Pedro's only. Keep all work on this game here — never in Dad's work repos (beija, money, Arborium, Salsa, Gymgosh, etc.).

## v4 upgrade (Dec 2026)
- **Movement:** turns keep momentum, quick pivots on reversal, faster walk (5.6) and run (x1.5, eases in). Touch and gamepad auto-run when the stick is pushed all the way.
- **Camera:** smoothed orbit, looks ahead of the direction of travel, wider view and pulled back while running.
- **Graphics:** shared micro-detail layer on terrain and props (close-range grit, pits, cracks; off on Low), 4096 shadows and 16x anisotropic filtering on High, contrast-adaptive sharpening and split-tone grade.

## v5 upgrade (Dec 2026)
- **FPS:** dynamic resolution (holds ~55-60 FPS by lowering render scale down to 60% only when needed, then raising it back), half-resolution bloom on every tier, High tier uses 2048 shadows, 2x MSAA and 24k grass.
- **Heroes:** steel and bronze armour for all seven (plate or scale cuirass, gorget, layered pauldrons with gilt rims, vambraces, greaves, heavier capes); Brakka wears a horned helm, Rook a crested one. Shinier metal (stronger reflections).
- **Monsters:** bigger bodies with matching reach and collision (trolls 3.8 m, wolves 1.75 m, spiders, wyrms, sentinels, wraiths all larger); new horns, tusks, back spikes and sabre fangs; glowing eyes on brigands and cultists. The camera pulls back when you face a big monster.
- **v5.1 phones:** modern phones (Apple GPU, recent Adreno / Mali-G / Immortalis / Xclipse) start on Medium instead of Low (auto-detect re-runs once, new key `ashbearer_v5_autotier`); Medium now uses the full terrain shader; dynamic resolution never drops below ~1.2 device pixels per CSS pixel and climbs to the screen's real density (max 2x) when there is headroom; a tier only steps down after resolution has hit its floor.

## v6 superpowers (Dec 2026)
`js/powers.js`: every hero has one superpower, charged by fighting (hits dealt and taken, plus a trickle in battle; the meter is saved in the run). Fire it with **R**, the glowing lightning touch button, or gamepad right-stick click. Companions use theirs on their own.
| Hero | Superpower |
|---|---|
| Wren | Emberheart Nova: fire blast 10 m, knockback, stagger |
| Ysolde | Shadow Dance: blinks between up to 7 foes, untouchable |
| Brakka | Earthshaker: slam 8.5 m, stuns foes, Guard on nearby friends |
| Neve | Arrow Storm: 2 s rain of arrows on the biggest group, marks them |
| Maddoc | Dawnlight: revives the fallen, heals 60%, cleanses, burns nearby foes |
| Rook | Blade Tempest: 2.6 s steerable whirlwind |
| Tamsin | War Anthem: knockback 9 m, party +25% damage and regen |
