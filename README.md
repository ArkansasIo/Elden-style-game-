# Cinderveil

An original soulslike action RPG that runs in the browser (Three.js, no build step).

## Play

Open `index.html` in a modern browser, or serve the folder locally:

```bash
python3 -m http.server 8000
```

Then visit http://localhost:8000.

## Controls

| Action | Keyboard / mouse |
| --- | --- |
| Move | WASD |
| Camera | Mouse (click to capture) |
| Light attack | Left click / J |
| Heavy attack | F / K |
| Roll | Space |
| Guard | Right click |
| Use quick item / cycle | R / C |
| Lock on | Q / middle click |
| Interact, rest at a lantern | E |
| Pause menu | Esc / Tab |
| Inventory / map | I / M |

In menus: arrows or W/S to move, A/D to adjust, E or Enter to select, Esc to go back, Tab to switch tabs. Touch controls appear on phones.

## Features

- Title screen with Continue / New Game, autosave and manual save (browser localStorage)
- Pause menu: Equipment, Inventory, Status, Map, Journal, Controls, System and Settings
- Lantern rest points: level up, fast travel, flask upgrades
- Weapons, shields, armor sets, talismans and consumables with stat comparisons
- Stamina combat with rolls, guarding, poise, stagger, lock-on and a boss fight

## Files

- `index.html`: page shell and HUD
- `style.css`: HUD and menu styles
- `js/data.js`: items, icons, settings definitions
- `js/engine.js`: world, characters, combat
- `js/ui.js`: HUD, menus, saving, input, main loop
