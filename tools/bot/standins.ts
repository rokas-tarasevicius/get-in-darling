/** Rides that nobody wrote, to fill the slots nobody has written yet. Between them they use everything the format can do. Never shipped. */
import { readFileSync } from 'node:fs';
import type { Library, RideScript } from '../../src/story';
import { hashString } from '../../src/sim/rng';
import { compileRide } from '../story/compile';

const head = (more: string): string => `# title: Stand-in\n# month: 1\n# shift: night\n# order: 1\n# time: 21:00\n# passengers: crystal\n# pickup: station\n# dropoff: hospital\n# minutes: 3\n${more}\n`;
const BUTT = (who: string): string => `
=== on_bump ===
{ once:
- ${who}: That was my head.
- ${who}: That was the other side of my head.
}
-> DONE
=== on_hard_brake ===
${who}: Brakes work, then.
-> DONE
=== on_crash ===
${who}: Was that a person? #shocked
-> DONE
=== on_lost ===
${who}: We have been past this shop before.
-> DONE
=== on_late ===
${who}: I did say I was in a hurry.
-> DONE
=== on_near_bridge ===
${who}: I was proposed to under that bridge.
-> DONE
=== resume ===
{ once:
- ${who}: Anyway.
- ${who}: Where was I?
}
-> DONE
=== lull ===
{ once:
- ${who}: Nice cab, this.
- ${who}: Is that a new air freshener?
}
-> DONE
=== gives_up ===
${who}: You know what, just here is fine.
-> DONE
`;
const END = (who: string, last = ''): string => `=== arriving ===\n${who}: Just here, by the lamp post.\n-> kerb\n=== kerb ===\n${who}: Right then.\n${last}${who}: Look after yourself.\n-> END\n`;
const T: Record<string, string> = {
  fittings: `${head('# props: door, lamp\n# mirror: blocked\n# goal: quiet 80 Quiet, please\n# goal: avoid seen Keep out of sight\n# goal: meter 24.50 Not a penny more\n# keeps: blind, lit, warm, jumped')}VAR blind = false
VAR lit = false
VAR warm = false
VAR jumped = false
Crystal: I can't see you. Put the mirror up.
... mirror-up 5
~ blind = did("mirror-up")
~ props("mattress, lamp")
... mirror-down 4
Crystal: Now the lights out.
... lights-off 5
~ lit = did("lights-off")
... lights-on 4
~ props("covered-flower")
Crystal: Is there any heating?
... heat-on 5
~ warm = did("heat-on")
... heat-off 4
~ props("horse")
~ cue("bridge", true)
Crystal: Press the red one.
... button 6
~ jumped = did("button")
~ cue("bridge", false)
... last 200
-> arriving
${END('Crystal')}${BUTT('Crystal')}`,
  turn: `${head('# nav: off\n# goal: slow 20 Steady\n# goal: do horn Just once\n# goal: avoid together Keep them apart\n# keeps: turned, calls')}VAR turned = false
VAR calls = 0
Crystal: You tell me the way.
... junction rope-walk 8
* Left. #call
  Crystal: Right you are.
* Right.
  Crystal: Left this time.
* ... #4s
  Crystal: Take the left.
- ... turn rope-walk 10
~ turned = took("rope-walk")
~ calls = called()
... pull over 6
Crystal: Now go on.
... moving 5
-> arriving
${END('Crystal')}${BUTT('Crystal')}`,
  bollards: `${head('# next: standin-river\n# taxi: on\n# nav: off\n# props: snowman\n# keeps: called_before, asked').replace('shift: night','shift: both').replace('dropoff: hospital','dropoff: museum')}VAR called_before = 0
VAR asked = false
Crystal: Still with us?
... junction rope-walk 5
* Left. #call
  ~ asked = true
* Other way.
  Crystal: No.
* ... #4s
  Crystal: It's left.
- ~ called_before = called()
~ props("snowman-small")
... mirror-up 5
-> arriving
${END('Crystal')}${BUTT('Crystal')}`,
  river: `${head('# nav: off\n# keeps: clean_run, horn, gentle_run').replace('shift: night','shift: both').replace('pickup: station','pickup: museum')}VAR clean_run = false
VAR called_before = 0
VAR asked = false
VAR horn = false
VAR gentle_run = false
~ clean_run = asked && called_before == 1 && called() == 1
~ tunnel(true)
... exactly 5
~ tunnel(false)
~ gentle_run = gentle()
~ props("rabbit-ears")
... taxi-off 4
... taxi-on 4
Crystal: The brass one. Now.
... brass 8
~ horn = did("brass")
... mirror-down 4
-> arriving
${END('Crystal')}${BUTT('Crystal')}`,
  talk: `${head('# keeps: stand_talked\n# goal: smooth 0.5 Steady')}VAR stand_talked = "no"
Crystal: Hospital, please. No rush, it is only an ear.
* Whose ear?
  ~ stand_talked = "yes"
  Crystal: Mine. I think.
* ...
  Crystal: You are not curious at all, are you?
- ... 12
Crystal: It started with a bet about a parrot.
{ time_for(20): Crystal: The parrot was in on it, looking back. }
... 10
Crystal: And that is the last time I work a wedding.
-> arriving
${END('Crystal', '~ tip(3, "asked about the ear")\n~ leaves("a jar with an ear in it")\n')}${BUTT('Crystal')}`,
  stop: `${head('# via: pub\n# goal: wait 6 Engine running\n# goal: lose-tail Lose them')}Crystal: Two stops. Keep the engine running at the first.
... at pub
~ gets_out("crystal")
Crystal: Wait here. #whisper
... 7
~ gets_in("crystal")
Crystal: Drive. Do not ask. Drive. #scared
* What did you do?
  Crystal: I said do not ask.
* ...
  Crystal: Good. Good answer.
- ~ reroute("museum")
Crystal: Not the hospital. The museum. #scared
... 8
Crystal: I was putting it back, if you must know.
-> arriving
${END('Crystal')}${BUTT('Crystal')}`,
  vague: `${head('# vague: It has a green door and it smells of soup\n# goal: scenic bridge Go by the bridge\n# goal: slow Take your time')}Crystal: It has a green door, and it smells of soup.
* That narrows it down.
  Crystal: It was a very particular soup.
* Leek?
  Crystal: You know it!
* ... #7s
  Crystal: Take your time.
- ... near bridge
Crystal: That is where we used to swim.
... 50%
Crystal: He could not swim. He never said.
-> arriving
${END('Crystal', '~ no_charge("you would not take her money")\n')}${BUTT('Crystal')}`,
  runner: `${head('')}Crystal: You do take cards, yeah?
* I do.
  Crystal: Great. Great, great, great. #smug
* Money up front, mate.
  Crystal: Whoa. Trust. Trust is a two-way street.
* ...
  Crystal: Cool. Cool cool cool.
- ... 15
Crystal: Is this the end of the road, or does it go through?
-> arriving
${END('Crystal', '~ mess(3)\n~ runner()\n')}${BUTT('Crystal')}`,
  crowd: `${head('').replace('passengers: crystal', 'passengers: crystal, crystal-dad, reet, terry\n# cast: Dad = crystal-dad')}Crystal: Budge up. #laugh
Dad: I am budged.
Reet: Somebody is on my hand.
Terry: That is not a hand. #laugh
... stopped
~ gets_out("terry")
Terry: This will do me.
* Mind how you go.
  Terry: You too, son.
* ...
  Reet: He never says goodbye either.
- Dad: Yusuf wants a word. #phone
Yusuf: Is that them? Are they coming? #phone #whisper
... moving
Reet: Tell him ten minutes.
-> arriving
${END('Reet')}${BUTT('Reet')}`,
  chase: `${head('# goal: arrive-by 14 Before they shut the doors\n# goal: follow van Follow that van\n# goal: beat-satnav Beat the sat-nav')}Crystal: See that van? Do not lose that van.
* I have waited my whole life for this.
  Crystal: Everyone says that. #tired
* ...
  Crystal: Just the van. Please.
- ... 20
{ late(): Crystal: We are late. | Crystal: We are doing all right. }
{ beating_satnav():
  Crystal: You are quicker than the sat-nav.
}
... 20
Crystal: It has my piano in it.
-> arriving
${END('Crystal', '~ tip(4, "for the piano")\n')}${BUTT('Crystal')}`,
  yes: `${head('# needs: stand_talked')}VAR stand_talked = "no"
Crystal: You are the one who asked about my ear.
{ stand_talked == "yes": Crystal: Nobody asks about the ear. }
... 25
Crystal: They grew it back, you know.
-> arriving
${END('Crystal')}${BUTT('Crystal')}`,
  no: `${head('# needs: !stand_talked')}Crystal: We have not met, have we?
... 25
Crystal: No. I would remember the back of that head.
-> arriving
${END('Crystal')}${BUTT('Crystal')}`,
};
const SCENE = `# title: Stand-in tea\n# passengers: reet, terry\n\nReet: Tea. Sit.\n* Ta, Reet.\n  Reet: Do not ta me. Drink it.\n* ...\n  Terry: He is tired, Reet.\n- Terry: Forty-one years, I have been coming in here.\nReet: And never once wiped his feet.\n-> END\n`;
const HAIL = `# title: Stand-in hail\n# passengers: dave\n# to: pub, station\n# weight: 1\n\nDave: Anywhere but here.\n* Bad night?\n  Dave: They know. That is all I will say.\n* ...\n  Dave: Good. Say nothing.\n- ... 10\nDave: It is the pigeons. They charge on the wires.\n-> kerb\n=== kerb ===\nDave: You never saw me.\n~ leaves("a carrier bag of printouts")\n-> END\n`;

/** The library with every empty slot of the year filled in, two or three to a shift. */
export function withStandIns(lib: Library, only = false): Library {
  const prelude = readFileSync('content/drive.ink', 'utf8'), made: Record<string, RideScript> = {};
  for (const [k, src] of Object.entries(T)) { const c = compileRide(`standin-${k}`, src, prelude); if (!c.script) throw new Error(`Stand-in ${k}: ${c.problems.map((p) => `${p.line} ${p.text}`).join('; ')}`); made[k] = c.script; }
  const hail = compileRide('standin-hail', HAIL, prelude, 'hail').script!, scene = compileRide('standin-tea', SCENE, prelude, 'scene').script!, rides = only ? [] : [...lib.rides], kinds = ['talk', 'stop', 'vague', 'runner', 'crowd', 'chase'];
  const scenes = only || !lib.scenes.length ? [scene] : [...lib.scenes];
  if (!scenes.some((s) => s.scene?.months.includes(12) && !s.scene.changeover && !s.scene.finale)) {
    scenes.push(compileRide('standin-breakfast', '# months: dec\n# time: 08:00\n' + SCENE, prelude, 'scene').script!);
  }
  for (let month = 1; month <= 12; month++) for (const off of ['day', 'night'] as const) {
    if (scenes.some((s) => s.scene?.changeover === off && s.scene.months.includes(month))) continue;
    const who = month === 12 ? 'Yusuf' : 'Terry';
    const lines = month === 11 ? '~ sound("kettle")\n... 2' : who + ': One left his keys.\n' + who + ': One left his hat.\n' + who + ': One left with the other two.';
    const text = '# title: Changeover\n# passengers: ' + who.toLowerCase() + '\n# months: jan\n# changeover: ' + off + '\n' + lines + '\n-> END';
    const compiled = compileRide('change-' + month + '-' + off, text, prelude, 'scene').script!;
    scenes.push({ ...compiled, scene: { ...compiled.scene!, months: [month] } });
  }
  if (!rides.some((r) => r.ride.month === 12 && r.ride.order === 3)) {
    for (const name of ['bollards', 'river']) {
      const script = made[name];
      rides.push({ ...script, ride: { ...script.ride, month: 12, order: 3, time: '23:10' } });
    }
  }
  for (let month = 1; month <= 12; month++) for (const shift of ['day', 'night'] as const) for (let order = 1; order <= 3; order++) {
    if (rides.some((r) => !r.ride.epilogue && r.ride.month === month && (r.ride.both || r.ride.shift === shift) && r.ride.order === order)) continue;
    const time = shift === 'day' ? ['09:30', '12:40', '16:10'][order - 1] : ['20:10', '22:50', '00:35'][order - 1], put = (k: string): void => void rides.push({ ...made[k], ride: { ...made[k].ride, id: `standin-${month}-${shift}-${order}-${k}`, title: `Stand-in ${k}`, month, shift, order, time, off: { ['cover_' + month + '_' + shift + '_' + order]: k } } });
    // The first slot sets a flag; the third has one ride for each way it can stand.
    if (order === 2 && [2, 7, 8, 12].includes(month)) put('fittings');
    else if (order === 2 && [5, 6, 9].includes(month)) put('turn');
    else if (order === 1 && month % 2) put('talk'); else if (order === 3 && month % 2) { put('yes'); put('no'); } else put(kinds[hashString(`${month} ${shift} ${order}`) % kinds.length]);
  }
  return { rides, hails: lib.hails.length && !only ? lib.hails : [hail], scenes, characters: lib.characters, places: lib.places };
}
