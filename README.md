# Crowd Fighter

A first-person browser fighting game. The Corner Club playtest opens in a walkable gym with two rivals, a training bag and a wraps bench. The classic boxer and kickboxer levels are accessible through the gym's options menu.

## Run locally

From the repository root, start a static server with Python 3.

```sh
python -m http.server 8765 --bind 127.0.0.1
```

On Windows, you can also use `py -3 -m http.server 8765 --bind 127.0.0.1`. Open [the game](http://127.0.0.1:8765/) in a desktop browser with WebGL enabled. The game uses native JavaScript modules and loads Three.js r128 from the CDN pinned in `index.html`. An internet connection is required on first load. Press Ctrl+C in the server terminal to stop it.

## Try the Corner Club

1. Walk with **WASD** and hold the right mouse button to look around. Approach a station and press **Enter**, or click its sign. You can also use **1** for Rook, **2** for Kiln, **3** for the bag, **4** for the wraps bench and **5** for the glove rack.
2. Start at the **bag**. With Impact equipped, land a **jab → cross → lead hook** (left click, right click, Shift + left click). The gold marks on your glove tell you when the hook is armed. Step back into range after the shove. **M** returns you to the gym.
3. Enter **Rook's** door. Rook uses the same Impact recipe. When he lands jab → cross, watch the lead glove. Duck the hook or guard high, then punish during recovery. Your first win pays **6 credits** and unlocks **Kiln**. The gym chalkboard posts your result.
4. Spend **5 credits** at the wraps bench for **Long Push**. Try the same three inputs at the bag again to feel the 30% stronger shove. At the glove rack you can switch to **Flame** for free. Its **cross → jab → rear hook** (right click, left click, Shift + right click) applies Scorch at close range. Kiln fights with Flame.

Each link allows 2.4 seconds for the next clean contact. A miss or block resets the sequence. In a ranked fight, varied defenses, interruptions and releases earn applause. Every four applause reaches a new payout tier, up to six tiers per rival. You earn the difference over your previous best for that rival, even on a loss. Practice and abandoned bouts pay nothing. Your purse, best tiers, equipped power, wraps and unlocks are saved in this browser on this address.

Kiln closes distance faster than Rook. A jab during his windup can meet his guard. If you see his rear glove arm while your Impact is ready, shove him out of range before the hook lands. If Kiln is already backed against the ropes, ducking or guarding the hook gives you a safer opening.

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
| Toggle prompts / restart / leave fight    | H / R / M                                          |

Press **M** in the gym for options and the classic fights. Open **Keybinds** to change a control. Select an action and press its new key or mouse button. Bindings are saved in the current browser. **Mouse look**, **Fight speed**, and **Your strike force** are adjustable in the menu.

## Code layout

| Location                                    | Responsibility                                                             |
| ------------------------------------------- | -------------------------------------------------------------------------- |
| `index.html`, `styles/`                     | Menu, status display, layout, and Three.js import map                      |
| `src/main.js`, `src/corner-ui.js`           | Gym stations, fight transitions, frame scheduling and career captions      |
| `src/game/`                                 | Combat, rivals, power recipes, crowd scoring and saved progression         |
| `src/render/`                               | Walkable gym, arena, fighters, physics and power effects                   |
| `src/input.js`, `src/ui.js`, `src/audio.js` | Keybindings, menu and HUD updates, and synthesized sound effects           |
| `tests/`                                    | Power and career rules plus browser regression checks                      |

The frame loop advances combat, updates fighter poses, solves the ragdoll against those poses, and draws the scene. The next combat step uses the solved joint positions to place hit effects. Selecting a level starts a fresh opponent. Restarting a round keeps that opponent's learned guard preferences.

## Verify a change

Run `node --test` from the repository root to check the power and career rules. Node 20 or later works without installing packages.

With the server running, open [the browser smoke test](http://127.0.0.1:8765/tests/smoke.html) and keep the tab in the foreground until it reports **Passed**. It exercises both levels through their visible controls, checks that combat changes health, then restarts each fight and returns to the menu.
