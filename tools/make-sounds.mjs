// Makes the files in sounds/ with ElevenLabs. Only missing files are made, so delete one to get a new take.
//   ELEVENLABS_API_KEY=... node tools/make-sounds.mjs          (add --list to only see what is missing)
import { mkdir, readdir, writeFile } from 'node:fs/promises';
const dir = new URL('../sounds/', import.meta.url), API = 'https://api.elevenlabs.io/v1/', key = process.env.ELEVENLABS_API_KEY;

// name: [seconds, takes, prompt]. The files for hit and the harbor and cold steps were cut by hand out of longer takes with several sounds.
const FX = {
  gun_ar: [1.5, 1, 'M4 carbine firing one single shot, realistic field recording, close microphone, sharp crack and punch, dry'],   // one take for fast guns: mixed takes rattle
  gun_smg: [1.2, 1, 'Uzi submachine gun firing one single shot, realistic field recording, close microphone, punchy'],
  gun_shotgun: [1.6, 1, 'Modern shooter video game shotgun, one loud single blast, massive punch, crunchy, short tail'],
  gun_sniper: [1.6, 2, 'Single heavy sniper rifle shot, close first person, massive crack and rolling echo, video game weapon'],
  gun_pistol: [1.2, 1, 'Modern shooter video game pistol, one loud single gunshot, tight snappy punch, slide click, no echo'],
  gun_mini: [1.2, 1, 'Heavy 50 caliber machine gun, one loud single shot, realistic field recording, close microphone, deep and hard'],
  gun_launcher: [1.8, 1, 'Shoulder missile launcher, one hard thump, then rocket motor ignites and flies away'],
  gun_sticky: [1.2, 1, 'Sticky bomb launcher, one loud wet pop and gooey splat, cartoonish'],
  gun_hole: [2, 1, 'Black hole gun, one loud crackling purple energy burst, then falling pitch wobble'],
  gun_rail: [1.4, 1, 'Science fiction railgun single shot, electric charge snap, massive piercing beam crack with metallic ring'],
  gun_volt: [2.5, 1, 'Tesla coil continuous electric arc, loud harsh buzzing and crackling, steady'],
  gun_flame: [2.5, 1, 'Flamethrower continuous burning jet, loud roaring fire, steady'],
  spin: [0.8, 1, 'Minigun barrels electric motor spinning up quickly, rising whirr, no shots'],
  magout: [1, 1, 'Modern shooter video game reload, magazine out, chunky click and slide'],
  magin: [1, 1, 'Modern shooter video game reload, magazine in, heavy punchy click lock'],
  pump: [0.6, 1, 'Pump action shotgun being racked once, crisp metal chk chk, close'],
  dry: [0.5, 1, 'Empty gun trigger dry fire, one small metal click'],
  swap: [1, 1, 'Rifle quickly raised to the shoulder, short rattle of gun metal and sling, close'],
  pin: [1, 1, 'Grenade safety pin pulled out, clear metal ring ping, then spoon lever clicks, close'],
  bounce: [1, 1, 'Frag grenade hitting the ground once, dull metal thunk and short roll'],
  claw: [1, 1, 'Video game melee attack, fast whoosh ending in a crunchy hit'],
  boom: [2.5, 1, 'Close explosion, crackling distorted blast, glass and rubble scattering, not muffled'],
  beep: [0.5, 1, 'One short high electronic bomb timer beep'],
  void: [3.2, 1, 'Black hole opening, deep sucking vortex, low rumbling reversed wind, growing intensity'],
  strike: [1.4, 1, 'Incoming artillery shells whistling down from the sky, falling pitch, no explosion'],
  orb: [0.7, 2, 'Magic plasma energy ball launched, fast sizzling whoosh, short'],
  splash: [0.6, 2, 'Plasma energy ball bursting on impact, short sizzling pop'],
  roar_rugboss: [2, 1, 'Giant horned monster bull roar, angry, deep, beastly'],
  roar_neon: [2, 1, 'Giant robotic villain scream, digital glitched synthetic roar, menacing'],
  roar_titan: [2, 1, 'Giant toxic swamp monster roar, wet gurgling, muffled through gas mask, deep'],
  roar_drill: [2, 1, 'Giant mining machine monster roar, huge drill motor revving with metal grinding'],
  rage: [2, 1, 'Heroic giant lizard kaiju roar, powerful, epic, cinema monster'],
  stomp: [1.5, 1, 'Giant steel robot foot slams on a metal floor, loud clanging crunch, mid range, one step'],
  step_harbor: [3.5, 3, 'Soldier walking on wet asphalt, separate crisp boot footsteps with slight grit, close microphone, dry'],
  step_cold: [3.5, 3, 'Heavy soldier boots stepping in snow, separate short crunches, close, dry, no wind'],
  step_moon: [1, 3, 'One loud heavy boot footstep on gravel and dust, close microphone, single step'],
  step_bazaar: [1, 3, 'One loud boot footstep on sandy stone, close microphone, single step'],
  land: [0.5, 1, 'Soldier landing on feet after a jump, boots thud and gear rattle, short'],
  slide: [0.8, 1, 'Soldier sliding on the ground, cloth and boots scraping, short'],
  hit: [2.5, 1, 'Several separate bullet impacts on body armor, each a tight loud smack, with pauses between, dry, close microphone'],
  head: [1, 1, 'Watermelon smashed by one hit, crunchy splat crack, short, close, cartoonish'],
  ui: [1, 1, 'Video game menu button, one short soft click, clean, modern'],
  kill: [0.5, 1, 'Video game kill confirmed sound, short satisfying deep punch with coin sparkle'],
  hurt: [0.5, 3, 'Man grunting in pain when hit, one short grunt, close'],
  die: [0.8, 3, 'Goblin villain short death cry, cartoonish raspy groan'],
  heart: [2, 1, 'Low health warning in a shooter video game, soft pulsing electronic alarm tone, two pulses'],
  pickup: [0.5, 1, 'Picking up ammunition, short metal bullets rattle and click'],
  ready: [1, 1, 'Video game reward unlocked, short heroic electronic power up chime'],
  scan: [1.2, 1, 'Military radar sonar scan ping, clean electronic, short echo'],
  go: [2, 1, 'Match start in a shooter video game, air raid horn blast, one short, powerful'],
  win: [3, 1, 'Short triumphant victory fanfare, epic brass and drums, video game match won'],
  lose: [3, 1, 'Short dark defeat sting, sad low brass and falling drone, video game match lost'],
  air_harbor: [16, 1, 'Night harbor ambience, gentle water against dock, distant ship horn, light wind, faint neon hum', 1],
  air_cold: [16, 1, 'Arctic storm ambience, cold howling wind over a snowy base, faint server fans', 1],
  air_moon: [16, 1, 'Moon base ambience, deep empty space drone, faint machinery hum and air vent hiss', 1],
  air_bazaar: [16, 1, 'Empty desert town ambience, warm wind, cloth awnings flapping, a few distant birds, no voices, no music', 1],
};

const V = { call: ['pNInz6obpgDQGcFmaJgB', 0.4, 0.45], hero: ['IKne3meq5aSn9XLyUdCD', 0.3, 0.6], crew: ['TX3LPaxmHKxFdv7VOQHJ', 0.3, 0.6], scam: ['N2lVS1w4EtoT3dr4eOWO', 0.25, 0.7], rugboss: ['N2lVS1w4EtoT3dr4eOWO', 0.25, 0.8], neon: ['pFZP5JQG7iQjIQuC4Bku', 0.45, 0.6], titan: ['nPczCjzI2devNBz1zQrb', 0.35, 0.6], drill: ['SOYHLrjzK2X1ezoPC6cr', 0.25, 0.8] };
// name: [voice, one line per take]
const SAY = {
  call_harbor: ['call', 'Take the harbor!'], call_cold: ['call', 'Break the ice!'], call_moon: ['call', 'Claim the moon!'], call_bazaar: ['call', 'Clear the bazaar!'], call_boss: ['call', 'Boss rush! Survive twelve waves.'],
  ...Object.fromEntries([[1, 'one'], [2, 'two'], [4, 'four'], [5, 'five'], [7, 'seven'], [8, 'eight'], [10, 'ten'], [11, 'eleven']].map(([n, w]) => ['wave_' + n, ['call', `Wave ${w}!`]])),
  boss_in: ['call', 'Warning! Boss incoming!'], boss_out: ['call', 'Boss down! The savings are back.'], cleared: ['call', 'Wave cleared!'], last_life: ['call', 'Careful. This is your last life.'],
  won: ['call', 'Victory! The scammers are finished.'], lost: ['call', 'Defeat. Regroup, and try again.'], draw: ['call', 'It is a draw.'], lead: ['call', 'We have taken the lead!'], behind: ['call', 'We have lost the lead!'], nearly: ['call', 'Almost there! Ten more kills!'],
  smash_2: ['call', 'Double smash!'], smash_3: ['call', 'Triple smash!'], smash_4: ['call', 'Rampage!'],
  streak_0: ['call', 'Spike scan ready!'], streak_1: ['call', 'Claw strike ready!'], streak_2: ['call', 'Kaiju rage ready!'],
  got_rocket: ['call', 'Moonshot!'], got_sticky: ['call', 'Sticky bag!'], got_hole: ['call', 'Black swan!'], got_rail: ['call', 'Whale hunter!'], got_volt: ['call', 'Gas fee!'], got_flame: ['call', 'Token burner!'], got_mini: ['call', 'Liquidator!'],
  me_reload: ['hero', 'Reloading!', 'Changing mags!', 'Cover me, reloading!'], me_frag: ['hero', 'Frag out!', 'Catch this!'],
  crew_kill: ['crew', 'Got one!', 'Scammer down!', 'That one is finished!', 'Nice, keep pushing!'],
  scam_see: ['scam', 'There they are!', 'Get them!', 'Your coins are mine!', 'Easy money!', 'Trust me, friend!'],
  rugboss_in: ['rugboss', 'Your bags are mine!'], rugboss_hey: ['rugboss', 'Pull the rug!', 'Nobody gets a refund!'], rugboss_out: ['rugboss', 'No! My liquidity!'],
  neon_in: ['neon', 'I see every wallet in this city.'], neon_hey: ['neon', 'You cannot hide from me.', 'Your keys belong to me.'], neon_out: ['neon', 'Connection... lost.'],
  titan_in: ['titan', 'Breathe deep.'], titan_hey: ['titan', 'Everything you own is toxic.', 'Choke on it!'], titan_out: ['titan', 'I am... melting.'],
  drill_in: ['drill', 'Drilling to zero!'], drill_hey: ['drill', 'Straight to the bottom!', 'You are only gravel!'], drill_out: ['drill', 'Drill... broken.'],
};

const jobs = [];
for (const [name, [s, takes, text, loop]] of Object.entries(FX)) for (let i = 1; i <= takes; i++) jobs.push({ file: `${name}_${i}.mp3`, url: `sound-generation?output_format=mp3_44100_${loop ? 64 : 128}`, body: { text, duration_seconds: s, prompt_influence: 0.55, ...(loop ? { loop: true } : {}), model_id: 'eleven_text_to_sound_v2' } });
for (const [name, [who, ...lines]] of Object.entries(SAY)) lines.forEach((text, i) => { const [id, stability, style] = V[who]; jobs.push({ file: `${name}_${i + 1}.mp3`, url: `text-to-speech/${id}?output_format=mp3_44100_64`, body: { text, model_id: 'eleven_multilingual_v2', voice_settings: { stability, similarity_boost: 0.8, style, use_speaker_boost: true } } }); });

await mkdir(dir, { recursive: true }); const have = new Set(await readdir(dir)), todo = jobs.filter(j => !have.has(j.file)); console.log(`${jobs.length} files, ${todo.length} to make`);
if (process.argv.includes('--list')) { console.log(todo.map(j => j.file).join(' ')); process.exit(); } if (todo.length && !key) { console.log('Set ELEVENLABS_API_KEY first.'); process.exit(1); }
let cost = 0, bad = 0;
await Promise.all([0, 1].map(async () => {                          // the free plan allows two at a time
  for (let j; (j = todo.shift());) for (let go = 1; go < 5; go++) {
    let r; try { r = await fetch(API + j.url, { method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify(j.body), signal: AbortSignal.timeout(60000) }); } catch (e) { r = { ok: false, status: e.name, text: async () => '' }; }
    if (r.ok) { await writeFile(new URL(j.file, dir), Buffer.from(await r.arrayBuffer())); cost += +r.headers.get('character-cost') || 0; break; }
    const why = (await r.text()).slice(0, 200); if (r.status === 401 || go === 4) { bad++; console.log('FAILED', j.file, r.status, why); if (r.status === 401) todo.length = 0; break; } await new Promise(f => setTimeout(f, go * 3000));
  }
}));
const list = {}; for (const f of (await readdir(dir)).sort()) { const m = /^(.+)_(\d+)\.mp3$/.exec(f); if (m) list[m[1]] = Math.max(list[m[1]] || 0, +m[2]); }
await writeFile(new URL('list.json', dir), JSON.stringify(list)); console.log(`done, ${cost} credits, ${bad} failed`);
