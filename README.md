# Crowd Fighter

A first-person browser fighting game with two opponents. Fight a boxer in level 1 or a kickboxer in level 2. Well-timed guards and varied strikes break the opponent's posture and build crowd power.

## Run locally

From the repository root, start a static server with Python 3.

```sh
python -m http.server 8765 --bind 127.0.0.1
```

On Windows, you can also use `py -3 -m http.server 8765 --bind 127.0.0.1`. Open [the game](http://127.0.0.1:8765/) in a desktop browser with WebGL enabled. The game uses native JavaScript modules and loads Three.js r128 from the CDN pinned in `index.html`. An internet connection is required on first load. Press Ctrl+C in the server terminal to stop it.

## Default controls

| Action                                    | Control                                            |
| ----------------------------------------- | -------------------------------------------------- |
| Move                                      | W / A / S / D                                      |
| Punch left / right                        | Left / right mouse button                          |
| Kick left / right (level 2)               | Z / X or the mouse side buttons                    |
| Throw a hook or body kick                 | Hold Shift while attacking                         |
| Guard head                                | Hold C                                             |
| Guard a side                              | Hold C and the corresponding punch or kick control |
| Slip left / right                         | Q / E                                              |
| Duck / dash                               | Space / F                                          |
| Toggle prompts / restart / return to menu | H / R / M                                          |

Open **Keybinds** in the menu to change a control. Select an action and press its new key or mouse button. Bindings are saved in the current browser. **Mouse look**, **Fight speed**, and **Your strike force** are adjustable in the menu.

## Code layout

| Location                                    | Responsibility                                                             |
| ------------------------------------------- | -------------------------------------------------------------------------- |
| `index.html`, `styles/game.css`             | Menu, status display, layout, and Three.js import map                      |
| `src/main.js`                               | Level selection, frame scheduling, and subsystem wiring                    |
| `src/game/`                                 | Round state, moves and combos, opponent guard prediction, and combat rules |
| `src/render/`                               | Arena and fighter meshes, pose animation, particles, and ragdoll physics   |
| `src/input.js`, `src/ui.js`, `src/audio.js` | Keybindings, menu and HUD updates, and synthesized sound effects           |
| `tests/`                                    | Browser regression checks                                                  |

The frame loop advances combat, updates fighter poses, solves the ragdoll against those poses, and draws the scene. The next combat step uses the solved joint positions to place hit effects. Selecting a level starts a fresh opponent. Restarting a round keeps that opponent's learned guard preferences.

## Verify a change

With the server running, open [the browser smoke test](http://127.0.0.1:8765/tests/smoke.html) and keep the tab in the foreground until it reports **Passed**. It exercises both levels through their visible controls, checks that combat changes health, then restarts each fight and returns to the menu.
