# XZILLA: NEON HARBOR

A first-person shooter for PC, played in the browser with mouse and keyboard. XRIDER and the HODLERs take the harbor back from the Scam Syndicate.

**▶ Play: https://xzilla-memecoin.github.io/xzilla-neon-harbor/** (Chrome or Edge on a computer)

- **Team Deathmatch:** 5 v 5 against bots, first to 50
- **Boss Rush:** 12 waves with Rug Boss, Neon Overlord, Toxic Titan and Drill Colossus
- 5 weapons, 3 killstreak rewards, 3 difficulty levels

![Menu](images/menu.jpg)

## Controls
| Key | Action |
|---|---|
| W A S D, mouse | move, look |
| Left / right click | shoot / aim |
| Shift, Space, C | sprint, jump (hold to climb), crouch and slide |
| R, G, V | reload, frag, claw |
| 1 / 2 / Q / wheel | swap weapon |
| 3 / 4 / 5 | killstreaks |
| Tab, Esc | scoreboard, pause |

## Eesti keeles
Arvutimäng XZILLA tegelastega. Mängi ülaloleval lingil või laadi kaust alla ja tee topeltklõps failil `PLAY.bat` (vajab [Node.js](https://nodejs.org)-i).

## Run it locally
`node tools/serve.mjs`, then open http://localhost:8090. No build step and nothing to install. `npm test` checks the map.

## Code
| File | What |
|---|---|
| `src/map.js`, `src/physics.js` | layout, collision, path finding |
| `src/weapons.js`, `src/player.js` | weapons and movement |
| `src/bots.js` | soldiers, bosses, difficulty |
| `src/characters.js` | all characters, in the match and in the menu |
| `src/showcase.js` | the menu stage |
| `src/main.js` | match rules, input, frame loop |

### Replacing an in-game character with a 3D model
Put a GLB about 1.8 m tall, feet at zero, facing -Z in `models/`, then list it in `models/models.json`:
```json
{ "rugger": { "file": "rugger.glb", "scale": 1, "turn": 0, "clips": { "idle": "Idle", "run": "Run", "die": "Death" } } }
```
Names: `xrider hodler rugger fudster kol snake rugboss neon titan drill`.

Uses [three.js](https://threejs.org) (MIT, `vendor/three/LICENSE`).
