import { SAID } from './said';

/** Where a sound happens: in the back seat, on the dash, outside, or in the interface. */
export type Where = 'back' | 'dash' | 'out' | 'ui';
export interface Cue { /** Name in `sfx.json`, or of several takes. */ sound: string; level: number; where: Where; rate?: number; lowpass?: number; /** Only this much of it, seconds. */ length?: number; /** From this second of it. */ from?: number; /** For sounds that go on: say it again this many seconds after it ends. Real loops go round by themselves. */ again?: number;
  /** What comes with it: which sound, after how many seconds, and how much louder or quieter. */ then?: readonly (readonly [string, number, number])[] }
type Row = readonly [RegExp, Cue | null];
const at = (where: Where, again: number) => (words: RegExp, sound: string, level: number, o: Partial<Cue> = {}): Row => [words, { sound, level, where, again, ...o }];
const back = at('back', 1.2), dash = at('dash', 2), out = at('out', 2.5);

/**
 * Writers name sounds in plain words: `~ sound("cab-door-shuts")`. The first row whose words fit wins, so the particular comes before
 * the general. `null` means we know what it is and cannot do it: somebody sighing is a job for a voice.
 */
const WORDS: readonly Row[] = [
  out(/visitors? bell|care home bell|visiting hours/, 'story/visitors', -24, { lowpass: 5300 }),
  back(/paper tears|tear(ing|s)? (up )?(the )?paper/, 'ui/tear', -29),
  out(/(tower )?bridge.*(bell|gong|alarm|warning)/, 'street/bridge-bell', -24),
  out(/bridge.*(lift|open|rais)|road.*(lift|ris)/, 'street/bridge-lift', -26, { length: 4 }),
  out(/brass horn|ships horn|tug horn|e flat/, 'horn/tug', -15, { length: 1.6 }),
  out(/(ship|boat|wellington).*answer/, 'river/horn', -23),
  back(/drip.*roof|roof.*drip|tunnel.*drip/, 'rain/tunnel', -30),
  out(/wet brick|tyres.*brick/, 'tyre/setts-out', -28, { length: 5, then: [['tyre/wet', 0, -4]] }),
  out(/windows? shatter/, 'street/bottles', -29),
  // --- Asked for by one ride, and only one.
  out(/club.*door|door.*(club|disco|party)/, 'story/club-door', -21), back(/polite(ly)? (clap|applau)\w*/, 'story/claps-polite', -27), back(/clap\w*.*(back|seat|cab)|you clap\w*/, 'story/claps', -24), out(/(queue|street|pavement|crowd|everybody|whole).*(clap\w*|applau\w*|join\w*)/, 'crowd/queue', -23), out(/(one|a|single|lone) (man|woman|person|pair).*clap\w*|slow clap/, 'story/claps', -25),
  back(/tail\b/, 'story/tail', -23), back(/bark|woof/, 'story/bark', -17), back(/(dog|puppy).*(whimper|whin|cry|howl)\w*|whimper\w*/, 'story/whimper', -26), back(/(dog|puppy).*(sigh|breath|settl|snor|sleep)\w*/, 'story/dog-sigh', -27), back(/(dog|puppy).*(pant|sniff|lick)\w*/, 'story/dog-sigh', -30, { rate: 1.5 }), back(/\bdogs?\b/, 'story/bark', -24),
  back(/clonk|clunk/, 'story/clonk', -23), back(/\btray\b/, 'story/tray', -23), back(/(carriage|mantel|little|travelling) clock|clock.*(chim|strik|ting)\w*/, 'story/carriage-clock', -26), back(/tiny feet|insects?|scuttl\w*|scratching|beetles?|spiders?|\bmice\b|mouse/, 'story/tiny-feet', -28), back(/typing|keyboard|texting/, 'story/typing', -28),
  out(/hearse|(car|cab|van|taxi|bus|lorry) .*(pull|driv|mov)\w* (away|off)|driv\w* (away|off)/, 'story/hearse', -23), out(/door ?bell/, 'story/doorbell', -25), out(/scream|shriek|yell(s|ing)?\b/, 'story/scream', -19), out(/child\w*.*(run|feet|coming)\w*|(run|feet)\w*.*child\w*/, 'story/children-running', -22), out(/boots?\b.*(run|away|off)\w*|runn\w* (away|off)/, 'story/boots-running', -24), out(/shoes|hurry\w*|trotting/, 'story/shoes-hurrying', -26),
  out(/water.*(steps|stairs|letterbox|down|pour|coming)|waterfall|flood/, 'story/water-steps', -24), out(/rockets? .*|fireworks?\b/, 'firework/near', -24, { then: [['firework/near', 0.8, -2], ['firework/crackle', 1.3, -4], ['firework/near', 2.3, 1]] }), back(/(bag|purse|pocket\w*|jar|sack).*(of|full).*(coins|change|money|pennies)/, 'story/coins', -26, { then: [['story/bag', 0.05, -6]] }), out(/pub.*(cheer|roar|sing)\w*/, 'crowd/cheer', -23, { then: [['crowd/roar', 0.5, -2], ['crowd/pub', 0, -9]] }),
  // --- People, as far as they can be made without one.
  back(/humm?\w*.*(verse|again|still)|still humm?\w*|(verse|again).*humm?\w*|hymn|carol/, 'story/hum-hymn', -23),
  back(/humm?(s|ing)?\b.*(engine|motor|car)|(engine|motor).*\bhumm?ing/, 'story/hum-engine', -23), back(/humm?(s|ing)?\b/, 'story/hum-tune', -24),
  back(/cough|clears? (his|her|their) throat/, 'story/cough', -25), back(/sneez/, 'story/sneeze', -24), back(/yawn/, 'story/yawn', -28), back(/burp|belch|hiccup/, 'story/burp', -26), back(/snor/, 'story/snore', -29, { again: 2.2 }), [/\bcry(ing)?\b(?!.*baby)(?<!baby.*)/, null], back(/baby|newborn/, 'story/baby', -25, { again: 0.8 }),
  back(/laugh|giggl|cackl|howl/, 'crowd/laugh', -26), out(/wolf.?whistle|whistl\w*/, 'story/whistle', -27), back(/heart ?beat|\bheart\b/, 'story/heartbeat', -27, { again: 0.02 }), out(/footstep|\bsteps\b|heels|stiletto|running|walk(s|ing)/, 'story/footsteps', -29),
  [/\b(sing|sings|singing|whisper\w*|sob\w*|moan\w*|shout\w*|breath\w*|gasp\w*|sigh\w*|kiss\w*|cat|parrot|swear\w*)\b/, null],
  // --- Phones.
  back(/hang(s|ing)?[ -]up|line goes dead|line drop|rings? off|dial tone|cut(s)? off/, 'story/hang-up', -28), back(/buzz|vibrat/, 'story/phone-buzz', -27, { again: 0.4 }), back(/(old|landline|desk|rotary|trim) ?phone|telephone/, 'story/old-phone', -27, { again: 0.6 }),
  back(/(phone|mobile|ringtone).*(ring|goes|call)|ring(s|ing)?tone|\bringing\b/, 'story/phone-ring', -27, { again: 0.5 }), back(/\b(text|message|notification|ping|pings|bleep)\b/, 'story/message', -29),
  // --- The bell, in all its conditions.
  back(/crack(ed)?.*bell|bell.*crack|dent.*bell/, 'story/bell-cracked', -22), out(/last.?orders|(pub|bar|hand|ship\S*) bell|bell.*(rung|rings)/, 'story/bell-orders', -22), back(/\bdong\b|bell.*(bag|box|holdall|coat|suitcase)|(bag|holdall|suitcase).*bell/, 'story/bell-bag', -20), dash(/egg.?timer.*(goes|going|rings|off|done)|timer (goes|going) off|alarm clock/, 'story/egg-ring', -23), dash(/egg.?timer|clockwork|timer/, 'story/egg-timer', -28, { again: 0.02 }),
  // --- Doors, bags, clothes.
  back(/(door|boot).*(shut|close|slam|bang)|(shut|close|slam)\w* .*(door|boot)/, 'door/shut', -25), back(/(door|boot).*open|open\w* .*(door|boot)/, 'door/open', -28), back(/unlock/, 'door/unlock', -29), back(/\block(s|ed|ing)?\b/, 'door/lock', -29), back(/\bdoor\b/, 'door/shut', -26), back(/knock|\btap(s|ping)?\b|rap(s|ping)? on/, 'story/knock', -26),
  back(/seat.?belt|\bbelt\b|buckle/, 'cab/belt', -31), back(/(bag|purse|case|box|clasp|compact|spectacle\w*|ring).*(snap|click|shut|close)|\bsnap(s|ping)?\b/, 'story/snap', -26), back(/scissor|snip/, 'story/scissors', -27), back(/suit ?case|wheelie|trolley|luggage|flight case/, 'story/suitcase', -26), back(/\bzip/, 'story/zip', -30), back(/\bbags?\b|carrier|plastic|rustl|rummag|dress|fabric|sequin/, 'story/bag', -30), back(/\bseat\b/, 'cab/seat', -29),
  // --- Money.
  back(/coat.*(clink|jingl|coin)|hem.*(clink|coin)|sewn/, 'story/coat-clinks', -27), back(/(heavy|old|big|gold|silver) coins?|half.?crown|sovereign|coins? .*(tray|down)/, 'story/heavy-coins', -26), back(/coin|loose change|\bchange\b|shrapnel/, 'story/coins', -29), out(/\btill\b|cash register/, 'story/till', -23), dash(/declin|card fails/, 'card/no', -31), dash(/\bcard\b|contactless|payment/, 'card/ok', -31), dash(/\bbeeps?\b/, 'card/beep', -31), dash(/printer|receipt/, 'meter/print', -29), dash(/\bmeter\b/, 'meter/tick', -32),
  // --- Eating and drinking.
  back(/kettle/, 'story/kettle', -28), back(/champagne|prosecco|\bcork\b|bubbly|sparkling|\bfizz\b/, 'story/cork', -26), back(/\bcans?\b|\btinn(y|ies)\b|ring ?pull/, 'story/can', -26), out(/wash(ed|ing)?.?up|glasses? .*(wash|sink)|dishes/, 'story/washing-up', -26), out(/(glass|window|bottle|plate|mirror|vase).*(smash|break|shatter)|smash|shatter/, 'street/bottles', -23), back(/clink|cheers|toast/, 'story/clink', -29), back(/cutlery|plates?\b|fork|spoon/, 'street/cutlery', -29), back(/\btea\b/, 'story/tea', -30), back(/pour|drink|bottle|glug/, 'story/pour', -29), back(/crisp|wrapper|packet|foil|sweet|chocolate|sandwich|\bchips\b|popcorn/, 'story/crisps', -30),
  // --- Small things in the hand.
  back(/lighter|match(es)?|cigarette|\bvape/, 'story/lighter', -28), back(/photo|camera|selfie|shutter|\bflash\b/, 'story/camera', -29), back(/\bkeys?\b/, 'story/keys', -30), back(/pen.*(paper|sign|writ)|writing|scribbl|signature|signing|pencil/, 'story/writing', -28), back(/\bpen\b|\bbiro/, 'story/pen', -32), back(/page|paper|letter|map|envelope|newspaper|unfold|ticket|notebook|script|card\b/, 'story/page', -31),
  back(/whip|crop\b|crack(s|ing)?\b/, 'story/whip', -24), back(/lobster|crab|claw/, 'story/claws', -28), back(/sleigh|jingle|reindeer/, 'story/sleigh-bells', -28), back(/party (horn|blower)|kazoo|streamer/, 'story/party-horn', -25), back(/balloon|\bpop(s|ping)?\b/, 'story/balloon', -21),
  // --- The dash.
  dash(/intercom/, 'cab/intercom', -32), dash(/hand ?brake/, 'cab/handbrake-on', -30), dash(/indicator|relay|\btick(s|ing)?\b|clock/, 'cab/tick', -34, { again: 0.75 }), dash(/switch|click|button/, 'cab/switch-on', -31), dash(/wiper/, 'wiper/out', -36, { again: 0.6 }),
  // --- Outside.
  out(/(car|cab|van|taxi|somebody|someone).*(pull(s|ing)? (up|in)|stops|arriv|behind)|pull(s|ing)? up/, 'story/pulls-up', -24), out(/(heavy|big|something|clock|wardrobe|piano).*(fall|drop|topple|over)|falls? over|falling over|topples?/, 'story/falling-over', -21),
  out(/applau|clapping|\bclaps?\b/, 'crowd/applause', -27), out(/cheer|hooray|whoop/, 'crowd/cheer', -26), out(/market|stalls?\b/, 'crowd/market', -28, { length: 6 }), out(/party|crowd|\bpub\b|\bbar\b|people|restaurant|chatter/, 'crowd/pub', -29, { length: 5 }), out(/club|bass|techno|music|disco|\btune\b|band/, 'club/house', -31, { lowpass: 260, length: 5 }),
  out(/siren|police (car|van)|ambulance|blue lights|fire engine/, 'siren/wail', -31, { lowpass: 1800, length: 4.6 }), out(/fog ?horn|ship|boat|tug/, 'river/horn', -31), out(/air ?horn/, 'horn/lorry', -22), out(/(cab|your|taxi).*horn|\btoots?\b/, 'horn/cab', -22), out(/horn|hoot|honk/, 'horn/car-1', -24), out(/car alarm|burglar|alarm/, 'street/alarm', -33, { lowpass: 2600 }), out(/thunder/, 'thunder/mid', -24), out(/big ben/, 'bell/great', -27), out(/bells?\b|church|chime/, 'bell/clock', -29), out(/firework|rocket|explo/, 'firework/near', -26),
  out(/splash|puddle|waters break/, 'splash', -25), out(/\btrains?\b|\btube (train|station|line)|underground/, 'station/train', -29), out(/station|announce|tannoy|bing ?bong/, 'station/chime', -30), out(/helicopter|chopper/, 'sky/helicopter', -33, { lowpass: 1800, length: 6 }), out(/plane|\bjet\b/, 'sky/jet', -31), out(/shutters?\b/, 'street/shutter', -27), out(/scaffold|poles?\b|clang/, 'street/poles', -27), out(/fountain/, 'water/fountain', -31, { length: 6 }), out(/shingle|pebbles|gravel/, 'tyre/loose', -30, { length: 2.5 }),
  out(/gull/, 'bird/gull', -30), out(/parakeet|green parrot/, 'bird/parakeet', -29), out(/pigeon.*(fl|scatter|wing)|flapping|wings/, 'bird/wings', -28), out(/pigeon|dove/, 'bird/coo', -32), out(/fox/, 'fox/yowl', -30), out(/\bowls?\b/, 'bird/owl', -32), out(/bird|robin|blackbird|dawn/, 'bird/blackbird', -32), out(/downpour|\brain/, 'rain/street-heavy', -32, { length: 6 }), out(/drip/, 'rain/drip', -34, { again: 0.9 }), back(/window.*(down|up|open|clos)/, 'story/window', -30), out(/\bwind(y|s)?\b|gust/, 'wind/street', -31, { length: 6 }), out(/river|water|wave|\btide/, 'river/lap', -33, { length: 6 }), out(/ice ?cream/, 'street/ice-cream', -33), out(/drill|roadwork|digger/, 'street/drill', -31, { length: 3.4 }), out(/reversing/, 'street/reverse', -33, { length: 4 }),
  out(/skid|screech|tyres? squeal/, 'skid/dry', -25, { length: 1.6 }), out(/scrap(e|es|ing)\b/, 'crash/scrape', -26, { length: 1.4 }), out(/crash|collision|crunch/, 'crash/hard', -20), back(/bump|thud|thump|bang(s|ed)?/, 'bump/hard', -25), out(/engine/, 'traffic/old-cab', -31, { length: 5 }), out(/air ?brake|hiss/, 'traffic/air', -30), out(/bike|bicycle/, 'traffic/bell', -30),
];
/** Finds what a writer meant. Null when it is a job for a voice; undefined when nobody has thought of it yet. */
export function cueFor(name: string): Cue | null | undefined { const said = SAID.get(name.toLowerCase().replace(/['’]/g, '')); if (said !== undefined) return said; const words = name.toLowerCase().replace(/[-_]+/g, ' ').replace(/\b(down|on|over|through|from) (the|a|her|his|their) (phone|line|receiver)\b/g, '').trim(); for (const [re, cue] of WORDS) if (re.test(words)) return cue; return undefined; }
export const downThePhone = (name: string): boolean => /(down|over|through)-the-phone|on-the-line/.test(name);
