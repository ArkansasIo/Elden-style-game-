# Cinderveil

An original soulslike action RPG that runs in the browser (Three.js, no build step).

**Version 0.3.0-dev "Underdeep"** · build 312 · `CV-0.3.0-dev+b312.20261214`

## Play

Serve the folder locally (scripts load as separate files):

```bash
python3 -m http.server 8000
```

Then visit http://localhost:8000.

## Features

- **World:** a 1.44 km map across five kingdoms: the Hollow Reach, Mirewater Fen, Frostmantle Heights, Orl the Hollow City and the Crownlands expansion. Includes the town of Emberhold, with its vendors and a smith.
- **Dungeons:** four of them, each with its own Dungeon Lord: the Catacombs of the Unlit, the Sunken Cistern, Hollowfrost Grotto and the Gaol of Orl.
- **Foes:** nine foe classes, each weak to one element. Ranks run Common, Veteran, Elite, Champion, Dungeon Lord and Great Enemy.
- **Dragons:** Ash Drakes, plus Ysgarath the Ashen Wyrm, whose breath attacks call for a Resolve saving throw.
- **Character creation:** a name, 6 lineages, 5 origins and appearance options. Six attributes, each with a tabletop-style modifier, plus sub-stats. Critical hits come from a d20 roll, and armor class is derived from your gear.
- **Story:** a campaign of 12 acts and 50 chapters. A quest log holds 8 side quests.
- **Progression:** 9 rarity tiers and 5 world tiers (a harder New-Game-style mode with better drops).
- **Co-op (offline):** a party of 4, made of you and up to three AI ember spirits. Online co-op would need a game server and isn't included.
- **Music:** an original generative soundtrack of 30 tracks, synthesised live with Web Audio. It covers title, region, town, dungeon, boss, rest, vendor, victory, defeat and credits themes, crossfading as you travel. Find it under Credits & Version › Soundtrack.
- **Graphics:** bloom, ACES tone mapping, sky reflections and a resolution setting.
- **Controllers:** PlayStation and Xbox pads, with matching button prompts and vibration.
- **Menus:** the full menu set, including equipment, inventory, status, map, journal, bestiary, titles, settings and saves.

## Controls

| Action | Keyboard / mouse | Controller |
| --- | --- | --- |
| Move | WASD | Left stick |
| Camera | Mouse (click to capture) | Right stick |
| Light / heavy attack | Left click, J / F, K | R1 / R2 (RB / RT) |
| Roll · sprint (hold) | Space | ○ / B |
| Guard | Right click | L1 / L2 |
| Use item / cycle | R / C | □ / X · d-pad down |
| Lock on | Q / middle click | R3 |
| Interact | E | ✕ / A |
| Pause · map | Esc · M | Options · Touchpad/View |

## Files

| File | Contents |
| --- | --- |
| `js/data.js` | Items, foes, classes, lineages, rarity, version and credits |
| `js/vendor/postfx.js` | Bloom post-processing |
| `js/engine.js` | Terrain rules, dungeons, characters, combat, dice rules and sound effects |
| `js/world.js` | World building, towns, dungeons, lighting and atmosphere |
| `js/story.js` | Campaign, companions and side quests |
| `js/music.js` | The 30-track generative soundtrack |
| `js/ui.js` | HUD, menus, saving, input (including gamepads) and the main loop |

## Credits

- Project lead: ArkansasIo
- Built with Claude Code by Anthropic
- three.js (MIT)
- Cinzel and EB Garamond fonts (OFL)

All names, places and creatures are original to this project.
