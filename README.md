# XZILLA: NEON HARBOR

A first-person shooter for PC, played in the browser with mouse and keyboard. XRIDER and the HODLERs take the harbor back from the Scam Syndicate.

**▶ Play: https://xzilla-memecoin.github.io/xzilla-neon-harbor/** (Chrome or Edge on a computer)

- **Team Deathmatch:** 4 v 5 against bots, first to 50
- **Boss Rush:** 12 waves with Rug Boss, Neon Overlord, Toxic Titan and Drill Colossus
- **Co-op:** create a room, send the link, and fight the Scam Syndicate with up to 3 friends in either mode; computer teammates fill the team up to four
- **4 maps:** Neon Harbor, Cold Storage, Moon Mine (low gravity), Rug Bazaar. Random gives a different one every game
- **7 hidden weapons** in new places every match: rocket launcher, sticky bombs, black hole, rail sniper, lightning, flamethrower, minigun. Hidden ammo boxes refill everything
- 5 standard weapons, 3 killstreak rewards, 3 difficulty levels

![Menu](images/menu.jpg)
![Cold Storage, Moon Mine, Rug Bazaar](images/maps.jpg)

## Controls
| Key | Action |
|---|---|
| W A S D, mouse | move, look |
| Left / right click | shoot / aim |
| Shift, Space, C | sprint, jump (hold to climb), crouch and slide |
| R, G, V | reload, frag, claw |
| 1 / 2 / Q / wheel | swap weapon |
| F, E | hidden weapon, trade it for the one on the ground |
| 3 / 4 / 5 | killstreaks |
| Enter | chat with friends in co-op |
| Tab, Esc | scoreboard, pause |

## Eesti keeles
Arvutimäng XZILLA tegelastega. Mängi ülaloleval lingil või laadi kaust alla ja tee topeltklõps failil `PLAY.bat` (vajab [Node.js](https://nodejs.org)-i).

## Run it locally
`node tools/serve.mjs`, then open http://localhost:8090. No build step and nothing to install. `npm test` checks the maps.

## Co-op
The host's browser runs the match and a small relay (`server/`, a Cloudflare Worker with a Durable Object) passes messages between the players of a room. It stores nothing. If the host leaves, the room closes.

To try it on one computer: `npx wrangler dev` in `server/`, then open the game with `?relay=ws://localhost:8787`. `npx wrangler deploy` in `server/` publishes the relay.

## Sounds
Sound effects and voices were made with [ElevenLabs](https://elevenlabs.io). `tools/make-sounds.mjs` holds the full list and makes missing files again (needs your own `ELEVENLABS_API_KEY`). If a file does not load, the game plays a synthesised sound instead.

## Code
| File | What |
|---|---|
| `src/map.js`, `src/physics.js` | layout, collision, path finding |
| `src/world.js`, `src/dress.js` | how the maps look |
| `src/weapons.js`, `src/player.js` | weapons and movement |
| `src/finds.js` | hidden weapons and ammo |
| `src/bots.js` | soldiers, bosses, difficulty |
| `src/characters.js` | all characters, in the match and in the menu |
| `src/showcase.js` | the menu stage |
| `src/net.js`, `server/` | co-op rooms |
| `src/audio.js`, `sounds/` | sound effects, voices, ambience |
| `src/main.js` | match rules, input, frame loop |

### Weapon models
`models/weapons.json` lists the weapons that have a real 3D model; the others are built in code. `python tools/pack-weapon.py ar <folder>` turns a downloaded model into `models/weapons/ar.glb`. Add a recipe for each new weapon at the top of that file.

### Replacing an in-game character with a 3D model
Put a GLB about 1.8 m tall, feet at zero, facing -Z in `models/`, then list it in `models/models.json`:
```json
{ "rugger": { "file": "rugger.glb", "scale": 1, "turn": 0, "clips": { "idle": "Idle", "run": "Run", "die": "Death" } } }
```
Names: `xrider hodler rugger fudster kol snake rugboss neon titan drill`.

Uses [three.js](https://threejs.org) (MIT, `vendor/three/LICENSE`).
