import type { Cue, Where } from'./words';

/**
 * What the words in `words.ts` would get wrong, by its whole name. Somebody running a hand along a wall has nothing to do with the wall, and an owl
 * is not in the room because a coat goes on slowly. Each row is a sound, how loud, where it is, and the names that get it.
 * The last list is for what makes no noise, or needs a person: better nothing than a joke nobody made.
 */
type Row = readonly [string, number, Where, string, Partial<Cue>?];
const ROWS: readonly Row[] = [
  // --- Windows, doors, furniture
  ['story/window', -29, 'back', 'a-cab-window-going-down a-cab-window-going-up'],
  ['story/window', -28, 'back', 'two-cab-windows-going-down two-cab-windows-going-down-in-the-fog every-window-in-the-cab-going-down', { then: [['story/window', 0.35, -2]] }],
  ['story/window', -31, 'out', 'two-door-mirrors-folding-themselves-in', { rate: 1.5, length: 1 }],
  ['story/sash', -29, 'out', 'a-first-floor-window-going-up an-upstairs-window-going-up a-window-going-up-across-the-road a-window-going-up-on-the-second-floor'],
  ['story/sash', -31, 'out', 'a-hospital-window-closing-four-inches a-hospital-window-opening-four-inches one-little-glass-window-opening', { rate: 1.35 }],
  ['story/knock', -26, 'out', 'a-knuckle-on-a-cab-window knuckles-on-the-window a-white-glove-on-a-cab-window knock-knock-on-a-front-door a-lollipop-tapped-twice-on-the-road drumsticks-coming-out-of-a-sleeve'],
  ['story/knock', -23, 'back', 'a-fist-on-a-wooden-counter', { rate: 0.75, length: 0.35 }],
  ['door/lock', -28, 'back', 'a-bathroom-bolt-down-the-phone a-bolt-going-back a-padlock-falling-open two-briefcase-locks a-door-handle-being-tried-politely', { then: [['door/lock', 0.24, -3]] }],
  ['door/shut', -34, 'back', 'a-cab-door-shutting-very-quietly a-cab-door-not-quite-shutting', { lowpass: 1500 }],
  ['door/shut', -25, 'back', 'two-cab-doors-one-after-the-other two-cab-doors-one-each-side', { then: [['door/shut', 0.7, -1]] }],
  ['door/open', -27, 'back', 'a-cab-door-and-a-lot-of-water', { then: [['story/water-steps', 0.4, 1]] }],
  ['door/open', -28, 'back', 'five-people-getting-out-of-one-taxi', { then: [['cab/seat', 0.5, 0], ['story/footsteps', 1, -2], ['cab/seat', 1.5, 0], ['cab/seat', 2.3, -1]] }],
  ['story/keys', -29, 'out', 'a-key-and-a-heavy-front-door', { then: [['door/unlock', 0.7, 0], ['door/shut', 1.3, 4]] }],
  ['story/club-door', -23, 'out', 'a-pub-door-on-a-saturday-night'],
  ['traffic/doors', -27, 'out', 'hospital-doors hospital-doors-shutting hospital-doors-sliding-shut coach-doors-hissing-open'],
  ['traffic/whoosh', -31, 'out', 'a-revolving-door-letting-somebody-out', { rate: 0.7, then: [['traffic/whoosh', 0.7, -3]] }],
  ['story/creak', -27, 'out', 'a-big-iron-gate an-iron-gate-being-opened-by-somebody-looking-the-other-way an-iron-gate-that-was-never-stuck a-side-gate-opening', { then: [['door/lock', 1.5, -1]] }],
  ['story/creak', -28, 'back', 'one-long-creak one-long-creak-under-a-blanket leather-creaking-for-some-time leather-giving-way-at-the-back a-chair-creaking-upstairs a-cardigan-creaking a-horse-getting-into-a-taxi a-grab-handle-coming-off-a-cab'],
  ['story/chair', -26, 'back', 'a-chair-scraping a-chair-in-spain a-kitchen-chair-being-put-down-on-a-pavement'],
  ['story/chair', -25, 'back', 'ten-chairs-scraping-back the-whole-of-structural-engineering-standing-up', { then: [['story/chair', 0.12, -1], ['story/chair', 0.3, -2], ['story/chair', 0.42, 0], ['story/chair', 0.7, -3]] }],
  ['story/chair', -25, 'back', 'a-chair-going-over', { then: [['bump/hard', 0.55, 0], ['bump/soft', 0.8, -4]] }],
  ['street/shutter', -27, 'out', 'a-metal-shutter-coming-down a-metal-shutter-going-back-up a-metal-shutter-landing-on-a-shoe'],
  ['street/shutter', -30, 'out', 'a-serving-hatch-going-up the-hatch-going-up', { rate: 1.35, length: 1.1 }],
  ['ui/plate', -26, 'out', 'a-letterbox-clapping', { then: [['ui/plate', 0.22, -4]] }],
  ['ui/plate', -32, 'out', 'a-letterbox-opening a-letterbox-closing-quietly'],

  // --- Put down, dropped, sat on
  ['story/mug', -24, 'back', 'a-mug-being-put-down-in-front-of-you a-mug-on-a-wooden-shelf a-teacup-being-put-down-outside-a-hatch something-small-being-put-down-in-front-of-you a-mug-coming-down-off-a-hook a-plate-being-put-down fifty-pence-on-a-wooden-shelf a-laptop-on-a-wooden-shelf'],
  ['story/mug', -24, 'back', 'two-mugs-on-a-wooden-shelf mugs-going-back-on-their-hooks-one-at-a-time a-great-many-mugs-on-a-tray-outside-a-hatch', { then: [['story/mug', 0.55, -1], ['story/mug', 1.1, 0]] }],
  ['street/bottles', -26, 'back', 'a-mug-breaking', { length: 1.2 }],
  ['splash', -27, 'out', 'a-mug-going-in-the-river very-good-shoes-going-into-a-puddle carpet-slippers-in-a-puddle one-shoe-and-one-good-pyjama-leg-in-a-puddle a-good-coat-sitting-down-in-a-wet-road', { length: 1 }],
  ['splash', -30, 'back', 'something-wet-landing-on-the-seat a-seat-with-a-lot-of-water-in-it a-flan-landing-on-a-dashboard', { lowpass: 1500, length: 0.7, then: [['bump/soft', 0, 3]] }],
  ['bump/hard', -27, 'back', 'a-cardboard-box-coming-to-rest something-heavy-being-put-on-a-counter something-heavy-changing-ends-in-a-box a-father-christmas-hitting-the-floor-of-a-taxi two-old-knees-hitting-the-floor a-front-door-being-stood-on-a-pavement a-size-eleven-heel-in-the-back-of-your-seat both-hands-on-the-bonnet', { lowpass: 1600 }],
  ['bump/hard', -21, 'back', 'something-enormous-landing-on-the-roof a-mattress-coming-off-a-roof', { lowpass: 900, then: [['story/creak', 0.3, -6]] }],
  ['bump/hard', -28, 'back', 'something-long-going-into-a-taxi-diagonally something-with-drawers-going-in-sideways', { then: [['story/creak', 0.3, 1], ['bump/soft', 1.3, 2]] }],
  ['bump/soft', -26, 'back', 'a-kick-under-a-table a-shoe-coming-off one-boot-going-on a-duck-hitting-the-pavement a-slipper-hitting-a-bearskin a-man-kicking-a-tyre-and-approving a-shoe-stamping-on-a-pedal-that-isnt-there a-whole-brie-sliding-off-a-lap old-leather-gloves-landing-in-your-lap a-bicycle-helmet-coming-in-at-the-window a-crumpet-stuck-in-a-chapel-door two-people-stuck-in-a-front-door a-dog-bed-landing-on-the-back-seat somebody-heavy-being-stood-up-in-the-road'],
  ['bump/soft', -27, 'back', 'a-pair-of-trainers-coming-off snow-being-stamped-off-boots you-wiping-your-feet a-sergeant-wiping-his-boots-in-the-snow two-boots-coming-together-on-a-hospital-floor', { then: [['bump/soft', 0.38, -1]] }],
  ['bump/soft', -28, 'back', 'a-nun-drumming-on-the-back-of-your-seat a-football-bouncing-into-the-road', { then: [['bump/soft', 0.3, -1], ['bump/soft', 0.56, -2], ['bump/soft', 0.78, -4], ['bump/soft', 0.95, -6]] }],
  ['cab/seat', -28, 'back', 'somebody-sitting-down-next-to-somebody somebody-sliding-back somebody-moving-up-three-inches somebody-moving-up-to-make-room somebody-getting-down-on-the-floor-of-your-cab a-doctor-sitting-down-on-a-kerb two-people-getting-into-a-cab-without-letting-go a-pair-of-rabbit-ears-being-sat-on'],
  ['story/falling-over', -25, 'out', 'a-pushchair-going-over-in-the-snow', { length: 1.6 }],
  ['story/clonk', -23, 'back', 'a-brass-hand-coming-through-the-partition a-slipper-hitting-a-bedpan a-biscuit-tin-lid-coming-off a-brass-number-falling-off-a-door something-galvanised-rolling-about-under-a-seat a-ramp-coming-down'],
  ['story/tray', -20, 'back', 'a-frying-pan-hitting-a-partition', { from: 0.92, length: 1.1 }],
  ['story/tray', -27, 'back', 'a-steel-lid-and-a-lot-of-steam', { from: 0.92, length: 0.6, then: [['traffic/air', 0.3, 2], ['traffic/air', 0.8, -1]] }],
  ['story/creak', -31, 'back', 'a-biscuit-tin-lid-not-coming-off', { rate: 1.6 }],
  ['street/bridge-lock', -28, 'out', 'a-bollard-coming-out the-last-bollard-coming-out'],
  ['crash/hard', -20, 'out', 'a-gold-car-becoming-part-of-kensington'],
  ['crash/scrape', -26, 'out', 'a-gold-car-leaving-its-chin-on-a-speed-bump', { length: 0.8 }],
  ['street/cutlery', -28, 'back', 'an-angry-clack-from-the-sink three-people-stirring-empty-mugs a-toothbrush-going-round-in-a-cup a-slow-scrape-on-enamel one-slow-scrape-on-a-silver-bucket'],
  ['street/cage', -29, 'out', 'a-barrier-being-dragged-through-snow a-metal-barrier-being-dragged a-police-barrier-being-dragged-out-of-the-way a-steel-barrier-being-dragged-away-very-fast', { length: 2.4 }],
  ['street/cage', -31, 'out', 'a-heavy-trolley-coming-up-the-ramp a-heavy-trolley-going-down-the-ramp a-heavy-trolley-stopping-at-the-kerb a-wheelchair-coming-up-the-ramp a-wheelchair-going-down-the-ramp', { lowpass: 1900, length: 2.6 }],
  ['street/suitcase', -29, 'out', 'a-suitcase-with-bad-wheels-going-down-sutton-row'],
  ['street/bridge-lift', -31, 'out', 'a-barrier-lifting', { length: 2.2, rate: 1.4 }],

  // --- Bells, machines, buttons
  ['story/shop-bell', -27, 'out', 'a-shop-bell a-shop-door-that-plays-rule-britannia'],
  ['story/shop-bell', -25, 'back', 'a-bell-being-shaken-from-side-to-side', { rate: 0.62, then: [['story/shop-bell', 0.5, -1], ['story/shop-bell', 1, 0]] }],
  ['story/shop-bell', -30, 'back', 'a-bell-under-a-seat', { lowpass: 2600 }],
  ['story/small-bell', -28, 'out', 'one-ding one-very-small-bell'], ['story/small-bell', -37, 'out', 'one-very-small-bell-a-long-way-off', { lowpass: 3600 }],
  ['traffic/bell', -27, 'out', 'a-bicycle-bell'], ['traffic/bell', -28, 'out', 'hundreds-of-bicycle-bells', { again: -0.9, then: [['traffic/bell', 0.13, -3], ['traffic/bell', 0.31, 1], ['traffic/bell', 0.44, -5]] }],
  ['story/egg-ring', -29, 'out', 'a-bell-ringing-all-over-parliament', { rate: 0.8, again: -0.4 }],
  ['station/chime', -27, 'out', 'a-tannoy-over-a-stage-door coach-station-tannoy-chime'],
  ['story/toothbrush', -35, 'back', 'an-electric-toothbrush', { length: 3 }],
  ['story/toothbrush', -31, 'back', 'an-electric-toothbrush-coming-on-inside-a-blanket', { lowpass: 1100, length: 4 }],
  ['story/toothbrush', -30, 'out', 'an-electric-toothbrush-falling-on-a-doorstep', { length: 1.6, then: [['bump/soft', 0.05, 0], ['bump/soft', 0.3, -4]] }],
  ['story/hum-tune', -23, 'back', 'a-very-large-man-humming-in-tune-with-an-electric-toothbrush', { rate: 0.8, then: [['story/toothbrush', 0, -8]] }],
  ['story/hoover', -25, 'back', 'a-hoover-in-the-back-of-a-cab', { length: 3.9 }], ['story/hoover-off', -25, 'back', 'the-hoover-cutting-out'],
  ['story/sizzle', -27, 'back', 'an-egg-going-in-a-pan something-catching-fire-in-a-pan'],
  ['wind/rush', -33, 'back', 'a-heater-coming-on-for-the-first-time-all-day a-heater-full-of-flan', { lowpass: 2200, length: 4 }],
  ['traffic/air', -27, 'back', 'steam-coming-out-of-the-wrong-end-of-an-urn', { rate: 0.8, then: [['traffic/air', 0.6, -2]] }],
  ['street/crossing', -29, 'out', 'a-pelican-crossing-beeping', { length: 4 }],
  ['card/no', -29, 'dash', 'a-machine-saying-no'], ['ui/slip', -29, 'dash', 'a-machine-keeping-a-card a-card-being-pushed-in-again', { then: [['card/no', 0.6, 0]] }],
  ['cab/intercom', -30, 'back', 'a-walkie-talkie-coming-on a-dog-being-lifted-off-a-walkie-talkie a-police-radio-through-an-open-door'],
  ['card/beep', -31, 'back', 'a-phone-that-has-started-listening the-sat-nav-saying-turn-right'], ['card/beep', -31, 'back', 'a-wet-phone-dialling seat-belt-chime', { then: [['card/beep', 0.4, 0], ['card/beep', 0.8, 0]] }],
  ['cab/switch-on', -30, 'back', 'a-stopwatch-starting a-stopwatch-stopping one-clack-under-your-seat'], ['ui/tick', -30, 'dash', 'a-thumb-on-a-sat-nav one-key-on-a-laptop'],
  ['cab/switch-off', -30, 'out', 'four-taxi-lights-going-off', { then: [['cab/switch-off', 0.4, 0], ['cab/switch-off', 0.9, 0], ['cab/switch-off', 1.2, 0]] }],
  ['cab/switch-on', -30, 'out', 'taxi-lights-clicking-on-all-along-the-river', { then: [['cab/switch-on', 0.3, -2], ['cab/switch-on', 0.55, -4], ['cab/switch-on', 0.75, -7], ['cab/switch-on', 0.9, -10]] }],
  ['traffic/bus-idle', -28, 'out', 'a-bus-switching-its-engine-off', { length: 1.2, then: [['traffic/air', 1.2, 0]] }],
  ['cab/tick', -34, 'dash', 'the-indicator-ticking indicator-ticking hazard-lights-ticking', { again: 0.68, then: [['cab/tock', 0.39, -1]] }],
  ['cab/tick', -38, 'out', 'hazard-lights-ticking-in-the-fog one-indicator-a-long-way-back', { again: 0.72, then: [['cab/tock', 0.41, -1]], lowpass: 4500 }],
  ['ui/ratchet', -30, 'back', 'a-clock-being-wound a-watch-being-wound the-first-screw-going-in the-second-screw-going-in the-third-screw-going-in the-last-screw-going-in a-tape-measure-running-out', { then: [['ui/ratchet', 0.13, 0], ['ui/ratchet', 0.27, 0], ['ui/ratchet', 0.55, 0], ['ui/ratchet', 0.68, 0], ['ui/ratchet', 0.82, 0]] }],
  ['ui/ratchet', -28, 'back', 'handcuffs-clicking-shut-round-a-grab-handle', { then: [['ui/ratchet', 0.05, 0], ['ui/ratchet', 0.1, 0], ['ui/ratchet', 0.15, 0], ['story/snap', 0.25, 3]] }],
  ['story/carriage-clock', -29, 'back', 'a-small-gold-clock-doing-the-quarter', { rate: 1.12, length: 2 }],
  ['story/spray', -27, 'out', 'one-short-squirt-of-paint', { length: 0.4 }], ['story/spray', -26, 'out', 'very-fast-very-confident-spray-paint', { then: [['story/spray', 0.9, 0], ['story/spray', 1.5, -1], ['story/spray', 2.2, 1]] }],
  ['story/spray-rattle', -27, 'out', 'a-paint-can-being-shaken-with-intent a-rattling-can-changing-hands a-spray-can-rattling-up-a-sleeve'],

  // --- On foot, on hooves, on wheels
  ['story/hooves', -26, 'out', 'a-real-horse-walking-behind-a-taxi-in-the-snow'], ['story/hooves', -29, 'out', 'four-hooves-in-the-snow', { lowpass: 1300 }],
  ['story/hooves', -28, 'out', 'two-hooves-on-a-pavement', { length: 1.7 }], ['story/hooves', -28, 'out', 'the-back-half-of-a-horse-walking-a-bit-faster half-a-horse-looking-for-the-other-half', { rate: 1.2 }],
  ['story/footsteps', -29, 'out', 'two-flights-of-stairs-very-slowly two-flights-of-stairs-holding-on-to-the-wall an-old-man-going-all-the-way-round-a-taxi an-old-man-going-to-look-down-a-hole an-old-man-going-to-read-a-parking-sign a-zombie-going-over-the-crossing-in-one-shoe one-new-shoe-limping-across-a-pavement bare-feet-on-a-pavement slippers-crossing-a-main-road', { rate: 0.8 }],
  ['story/footsteps', -28, 'out', 'a-five-and-an-eleven-going-off-through-the-rain one-shoe-and-one-bare-foot-in-the-rain a-wet-coat-coming-up-to-your-window a-traffic-warden-stopping-by-your-window three-people-setting-off-the-wrong-way boots-coming-back very-big-boots-going-up-some-stairs six-feet-on-a-staircase plimsolls-going-the-other-way one-pair-of-boots-turning-all-the-way-round-in-the-snow'],
  ['story/footsteps', -26, 'out', 'a-great-many-feet-stopping small-feet-stopping-just-in-time', { length: 1.1, then: [['bump/soft', 1.1, -3]] }],
  ['story/boots-running', -26, 'out', 'a-nun-going-after-the-zombie-with-a-shoe'], ['story/claws', -28, 'back', 'four-very-short-legs-going-after-a-biscuit-tin something-sliding-about-in-a-cat-carrier a-small-dog-climbing-on-to-some-sequins'],
  ['story/hearse', -23, 'out', 'a-cab-leaving-in-a-hurry', { rate: 1.3 }], ['story/hearse', -25, 'out', 'a-cab-going-out-and-coming-back-in', { then: [['story/pulls-up', 4.6, 0]] }],
  ['tyre/setts-out', -29, 'out', 'a-cab-turning-round-on-the-spot', { length: 3.2 }], ['tyre/snow', -27, 'out', 'a-cab-spinning-round-on-the-spot-in-the-snow', { length: 3.2 }], ['tyre/wet', -27, 'out', 'thirty-nine-cabs-turning-round-on-the-spot-one-after-another', { length: 6, then: [['tyre/setts-out', 1, -3]] }],
  ['traffic/bus', -27, 'out', 'a-bus-going-round-her', { length: 3.5 }], ['horn/bus', -26, 'out', 'a-bus-missing-somebody a-bus-not-expecting-slippers', { length: 0.7, then: [['traffic/squeal', 0.1, 0]] }],
  ['traffic/whoosh', -25, 'out', 'a-car-going-round a-van-going-round-her'], ['horn/van', -27, 'out', 'a-van-going-round-you-with-remarks a-van-hooting-behind-you', { length: 0.6 }],
  ['traffic/freewheel', -30, 'out', 'a-cyclist-going-round-her-and-saying-what-she-is one-cyclist-not-stopping', { length: 2 }], ['traffic/squeal', -31, 'out', 'one-cyclist-stopping trainers-squeaking-to-a-stop', { rate: 1.5, length: 0.6 }],
  ['traffic/squeal', -29, 'out', 'five-lanes-of-traffic-stopping', { then: [['traffic/squeal', 0.4, -2], ['traffic/squeal', 0.7, 0], ['traffic/air', 1.2, 0]] }],
  ['traffic/lorry', -28, 'out', 'a-lorry-waiting-to-get-past', { length: 4 }], ['traffic/diesel', -29, 'out', 'a-minibus-going-past-very-slowly', { length: 4 }],
  ['traffic/starter', -25, 'out', 'a-very-big-car-starting', { then: [['traffic/petrol-idle', 0.8, 2]] }], ['traffic/motorbike', -22, 'out', 'a-very-loud-car-coming-round-a-corner', { length: 3.5, then: [['skid/dry', 0.3, -7]] }],
  ['traffic/whoosh', -25, 'out', 'two-posts-going-past-very-close', { rate: 1.3, then: [['traffic/whoosh', 0.35, 0]] }],
  ['traffic/old-cab', -27, 'back', 'a-taxi-going-by-on-a-recording', { length: 3, lowpass: 2500 }], ['tyre/loose', -27, 'out', 'a-ton-of-hot-tarmac-going-in-a-hole', { length: 3, lowpass: 2600 }],
  ['siren/two-tone', -33, 'out', 'an-ambulance-coming-very-slowly-through-the-fog', { lowpass: 1100, length: 4.4 }], ['siren/wail', -36, 'out', 'a-siren-a-long-way-off-getting-nearer', { lowpass: 1000, length: 4.6 }],
  // The only hint there is that somebody has a reason to hide.
  ['siren/wail', -27, 'out', 'a-police-siren-two-streets-away', { lowpass: 1700, length: 4.6 }],
  ['horn/cab', -23, 'out', 'a-cab-horn-twice', { length: 0.25, then: [['horn/cab', 0.45, 0]] }], ['horn/cab', -23, 'out', 'forty-taxi-horns', { length: 0.9, then: [['horn/cab', 0.2, -4], ['horn/cab', 0.45, -2], ['horn/cab', 0.7, -6], ['horn/cab', 1.1, -1], ['horn/cab', 1.4, -5]] }], ['horn/cab', -22, 'out', 'one-long-one-on-a-taxi-horn', { length: 2.4 }],
  ['horn/moped', -30, 'out', 'one-very-small-hoot', { length: 0.18 }], ['story/party-horn', -25, 'out', 'bicycle-horn'],
  ['firework/far', -24, 'out', 'one-rocket-a-long-way-off the-last-few-rockets-over-the-river', { then: [['firework/far', 1.4, -3]] }], ['firework/near', -26, 'out', 'a-banger-in-a-dustbin', { lowpass: 1800, then: [['story/clonk', 0.02, 2]] }],

  // --- Traffic lights: one clunk, however many of them
  ['story/relay', -22, 'out', 'one-traffic-light-going-green a-traffic-light-going-green-for-nobody a-traffic-light-clicking-and-staying-red a-traffic-light-clicking-to-amber'], ['story/relay', -22, 'out', 'one-traffic-light-going-red', { rate: 0.9 }],
  ['story/relay', -22, 'out', 'two-traffic-lights-going-green-at-once', { then: [['story/relay', 0.11, -1]] }],
  ['story/relays-away', -22, 'out', 'traffic-lights-going-green-all-up-the-hill'], ['story/relays-city', -22, 'out', 'forty-two-more-going-green-one-after-another'], ['story/relays-all', -23, 'out', 'every-traffic-light-along-the-river-going-green', { lowpass: 6000 }],
  ['story/light-hum', -33, 'out', 'a-traffic-light-humming-to-itself', { length: 5 }], ['story/light-beep', -31, 'out', 'a-traffic-light-humming-and-a-slow-beep', { length: 5 }],
  ['story/venetia-beep', -25, 'back', 'venetia-being-a-traffic-light'], ['street/crossing', -26, 'out', 'the-other-light-making-venetias-noise', { length: 3 }],
  ['story/relay', -22, 'out', 'a-clunk-and-a-whole-road-pulling-away', { then: [['story/hearse', 0.7, -5], ['traffic/bus', 1.1, -9], ['story/rain-car-goes', 1.6, -8]] }], ['story/hearse', -24, 'out', 'a-whole-queue-of-traffic-pulling-away', { then: [['traffic/bus', 0.3, -4], ['story/rain-car-goes', 0.8, -4], ['story/hearse', 1.5, -3], ['traffic/lorry', 2, -6]] }],
  ['bump/soft', -26, 'out', 'a-hand-patting-a-yellow-battery-box', { then: [['bump/soft', 0.27, -1], ['bump/soft', 0.55, -2]] }],
  ['story/rain-car', -25, 'out', 'a-car-coming-through-the-rain another-cab-going-by-the-other-way'], ['story/rain-car', -30, 'out', 'another-taxi-going-politely-round-a-puddle', { rate: 0.8, lowpass: 3200 }], ['story/rain-car-stops', -27, 'out', 'a-car-pulling-up-in-the-rain'], ['story/rain-car-goes', -27, 'out', 'a-car-pulling-away-in-the-rain'],
  ['story/dave-cab', -30, 'back', 'the-inside-of-a-cab-at-four-in-the-morning', { length: 8 }],
  ['street/reverse', -28, 'out', 'a-taxi-going-backwards-beep-beep-beep', { length: 3.4 }], ['horn/cab', -27, 'out', 'another-cabbie-saying-hello-with-his-horn', { length: 0.12, then: [['horn/cab', 0.26, 0]] }],
  ['traffic/doors', -29, 'back', 'bus-doors-opening-on-a-recording bus-doors-closing-on-a-recording', { lowpass: 2600 }], ['traffic/doors', -33, 'out', 'two-bus-doors-closing-very-gently', { lowpass: 3000 }], ['traffic/bus-idle', -28, 'out', 'a-bus-waiting-with-its-doors-open', { length: 5 }],
  ['door/shut', -26, 'out', 'a-van-door-and-a-very-long-breath'], ['story/shoes-hurrying', -27, 'out', 'a-consultant-running-down-a-bus'], ['cab/seat', -29, 'back', 'a-man-sitting-up-straight-and-breathing-in', { lowpass: 2800 }], ['story/bag', -32, 'back', 'one-firm-handshake-in-the-fog somebody-wheezing-and-shaking-a-bus-drivers-hand', { rate: 1.2, length: 0.9 }],

  // --- Weather and water
  ['rain/roof-heavy', -26, 'back', 'rain-hammering-on-a-cab-roof', { length: 6 }],
  ['wind/leaves', -29, 'out', 'a-heap-of-leaves-blowing-over-the-road a-tree-being-pushed-through-a-front-door', { length: 3.5 }],
  ['story/pour', -28, 'back', 'hot-water-going-all-round-a-mug hot-water-going-mostly-in-a-mug milk-going-along-a-counter two-little-jets-of-water'], ['story/pour', -26, 'back', 'one-enormous-gurgle something-long-and-wet-coming-up-a-pipe a-great-deal-more-of-it somebody-up-to-the-elbow-in-a-toilet', { rate: 0.55, lowpass: 1100, length: 4 }],

  // --- Paper, cloth, money
  ['story/page', -30, 'back', 'a-big-old-book-opening a-bus-timetable-being-folded-up a-form-being-picked-up a-very-old-rent-book a-very-old-stock-book an-exercise-book-being-opened-flat an-old-stock-book-opening one-sheet-coming-out-of-a-folder a-folder-of-photocopies a-very-small-paper-flag-going-as-fast-as-it-can a-form-being-turned-over-to-see-who-its-from'],
  ['ui/slip', -30, 'back', 'a-finger-going-down-a-long-list a-clipboard a-card-coming-through-the-hatch an-appointment-card-through-the-hatch one-playing-card-being-turned-over a-phone-coming-through-the-hatch-and-up-to-your-ear'],
  ['ui/slip', -29, 'back', 'photographs-being-dealt-out three-railcards-being-laid-out-on-one-knee three-tens-being-counted-out five-pounds-changing-hands-very-quickly money-being-counted-by-somebody-whose-lips-move money-being-counted-out four-name-badges-being-turned-the-right-way-round', { then: [['ui/slip', 0.34, 0], ['ui/slip', 0.7, -1], ['ui/slip', 1.02, 0]] }],
  ['story/page', -28, 'back', 'fifty-two-cards-going-everywhere', { rate: 1.3, then: [['ui/slip', 0.2, 0], ['ui/slip', 0.31, 0], ['ui/slip', 0.45, 0], ['ui/slip', 0.52, 0], ['ui/slip', 0.7, 0]] }],
  ['ui/tear', -30, 'back', 'the-film-peeling-off-a-sign tape-peeling-off-a-pole', { rate: 0.45 }], ['ui/stamp', -26, 'back', 'four-stamps-being-thumped-on', { then: [['ui/stamp', 0.45, 0], ['ui/stamp', 0.85, 1], ['ui/stamp', 1.3, 0]] }],
  ['story/writing', -29, 'back', 'your-name-being-written-down a-pencil-on-a-card'], ['story/writing', -28, 'back', 'one-word-being-crossed-out-very-neatly', { length: 0.7 }], ['story/writing', -26, 'back', 'something-being-scrubbed-very-hard', { rate: 0.6 }],
  ['story/typing', -30, 'back', 'five-letters-being-typed seven-letters-being-deleted', { length: 1 }],
  ['story/bag', -32, 'back', 'a-camel-coat-going-round-somebody-taller a-coat-being-put-on-very-slowly a-wallet-opening-very-slowly a-hat-being-brushed a-mitten-coming-up-off-the-floor a-good-look-through-a-handbag a-hat-coming-off a-heavy-blanket-lifting a-lanyard-coming-out-of-a-pocket a-lanyard-going-into-a-pocket a-napkin-being-tucked-round-a-salt-cellar a-phone-going-into-a-coat-pocket a-phone-going-into-a-velvet-pocket a-shirt-coming-off-in-the-dark a-tie-coming-off a-tie-going-on-over-your-head a-waistcoat-being-pulled-straight a-wax-jacket-coming-off a-wax-jacket-going-back-on an-anorak-being-turned-inside-out an-enormous-fur-coat-being-done-up a-scarf-going-round-a-neck one-scarf-coming-off-and-another-going-on thirteen-coats-coming-off two-very-muddy-pockets-being-turned-out driving-gloves-being-pulled-up-tight a-tea-towel-being-unfolded four-people-patting-their-pockets three-people-hugging-one-man one-father-christmas-hugging-another-one a-pair-of-rabbit-ears-coming-back-on', { rate: 0.8, lowpass: 5200 }],
  ['story/crisps', -30, 'back', 'a-bacon-roll-being-eaten-with-everybody-watching a-big-man-eating-a-pie-because-he-was-told-to a-bite-of-very-hot-pastry a-mint-being-unwrapped a-pocketful-of-mints a-lawyer-putting-away-a-sausage-roll cold-chips-landing-on-the-back-seat'],
  ['story/coins', -27, 'back', 'a-great-many-ten-pence-pieces a-pound-going-in-a-jar fifty-pence-going-in-an-empty-jar sixty-four-pounds-in-five-pence-pieces the-exact-fare-being-counted-out-twice coins-in-a-sandwich-bag coins-into-a-money-belt four-screws-going-everywhere four-screws-in-a-tobacco-tin a-make-up-bag-being-emptied-out ten-pence-in-the-coin-tray'],
  ['story/snap', -28, 'back', 'a-handbag-clasp a-handbag-opening a-purse-opening a-laptop-being-shut a-laptop-opening a-safety-pin-going a-cat-carrier-being-opened a-plastic-lid-coming-off a-tie-on-elastic-coming-off a-tie-on-elastic-going-back-on'], ['story/snap', -27, 'back', 'you-breaking-the-seal-on-the-brass-one', { then: [['ui/tear', 0.05, 0]] }],
  ['story/zip', -29, 'back', 'a-wheelie-case-being-unzipped'], ['story/keys', -29, 'back', 'handcuffs-rattling-on-a-handle'], ['bird/wings', -28, 'out', 'an-umbrella-going-up an-umbrella-going-up-indoors an-umbrella-coming-down-off-a-hook'],
  ['ui/pick', -29, 'back', 'a-domino-going-down-gently a-pin-going-into-a-floorboard a-pin-going-into-a-wall a-pin-going-through-a-court-suit something-small-and-hard-coming-out-of-a-seat a-very-small-tube-of-glue'], ['ui/stamp', -24, 'back', 'a-domino-going-down-hard'],
  ['ui/pick', -28, 'back', 'dominoes-being-turned-over knitting-needles dots-being-pricked-in-a-little-book', { then: [['ui/pick', 0.17, -2], ['ui/pick', 0.29, 0], ['ui/pick', 0.5, -1], ['ui/pick', 0.61, -3], ['ui/pick', 0.84, 0]] }],
  ['cab/handbrake-off', -33, 'back', 'a-flask-being-opened-a-long-way-off a-flask-being-unscrewed the-top-going-back-on-a-flask', { rate: 1.4 }], ['story/pen', -31, 'back', 'a-pen-rolling-under-the-seat'],
  ['story/clink', -28, 'back', 'bottles-in-a-box'], ['story/clink', -31, 'back', 'one-ice-cube-going-into-a-drink', { rate: 1.5 }], ['story/camera', -28, 'back', 'a-phone-taking-a-picture a-phone-camera-and-somebody-giggling a-whole-wedding-shouting-cheese'],
  ['story/balloon', -22, 'back', 'a-cracker-being-pulled', { then: [['ui/tear', 0.02, -4]] }], ['bird/coo', -28, 'back', 'a-dove-cooing-in-a-suitcase', { lowpass: 1700 }],

  // --- People, many at once
  ['story/choir', -23, 'out', 'a-very-large-choir'], ['crowd/laugh', -27, 'back', 'father-moy-making-a-noise', { rate: 0.82 }], ['story/creak', -27, 'back', 'a-loft-ladder-down-the-phone', { then: [['bump/hard', 1.2, 2], ['story/creak', 1.6, -2]] }],
  ['crowd/laugh', -25, 'back', 'a-hut-full-of-people-falling-about', { then: [['crowd/laugh', 0.4, -2], ['crowd/laugh', 0.9, 0]] }], ['crowd/cheer', -26, 'out', 'a-crowd-cheering-on-some-steps'], ['crowd/queue', -27, 'out', 'a-lot-of-cold-people-going-ooh', { length: 2.2 }],
  ['crowd/applause', -28, 'out', 'a-cast-practising-an-ovation-while-ivor-tells-you-everything a-full-house-on-its-feet-while-ivor-tells-you-everything', { lowpass: 2600 }], ['crowd/few', -29, 'out', 'a-very-long-queue-in-the-heat a-fish-shop-with-the-door-open', { length: 5 }],
  ['crowd/pub', -28, 'out', 'a-hot-friday-night-through-four-windows', { length: 6 }], ['crowd/big', -30, 'out', 'the-dead-having-a-nice-time', { length: 6 }], ['story/whistle', -29, 'out', 'one-small-peep-on-a-carnival-whistle', { rate: 1.6, length: 0.3 }], ['story/whistle', -40, 'out', 'whistles-going-home-a-mile-away', { lowpass: 2600, again: 2.2 }],

  ['story/cough', -23, 'back', 'sixty-a-day-for-forty-years', { rate: 0.78, then: [['story/cough', 1.3, -2]] }], ['story/message', -30, 'back', 'an-old-man-answering-his-phone'],

  // --- Music
  ['story/keys-chase', -25, 'back', 'iggy-playing-chase-music'], ['story/keys-waltz', -26, 'back', 'iggy-playing-a-waltz iggy-starting-again-from-the-top'], ['story/keys-round', -26, 'back', 'iggy-playing-a-merry-go-round'], ['story/keys-gallery', -26, 'back', 'iggy-playing-the-boy-i-love-is-up-in-the-gallery'],
  ['story/keys-weasel', -26, 'back', 'iggy-playing-pop-goes-the-weasel'], ['story/keys-pop', -25, 'back', 'iggy-playing-just-the-pop'], ['story/keys-march', -25, 'back', 'iggy-playing-the-first-bar-of-a-funeral-march'], ['story/keys-ballad', -27, 'back', 'iggy-playing-two-bars-of-a-ballad-rather-hurt'],
  ['story/keys-note', -26, 'back', 'iggy-playing-one-note-over-and-over'], ['story/keys-soft-shoe', -26, 'back', 'iggy-playing-tea-for-two'], ['story/keys-rude', -24, 'back', 'iggy-playing-four-notes-that-sound-like-swearing'], ['story/keys-mash', -24, 'back', 'iggy-landing-on-every-key-at-once'], ['story/keys-wrong', -26, 'back', 'one-wrong-note-on-a-very-small-keyboard'],
  ['story/keys-weasel', -29, 'back', 'a-jolly-little-tune-in-an-overcoat', { rate: 1.5, lowpass: 2400 }], ['story/organ', -26, 'out', 'an-organ-playing-something-you-nearly-know'], ['story/organ', -26, 'out', 'an-organ-and-another-organ', { then: [['story/organ', 0.7, -4]] }],
  ['story/brass-band', -33, 'out', 'a-brass-band-a-long-way-off', { length: 8.9 }], ['story/hold-music', -29, 'back', 'hold-music-on-a-very-small-speaker', { length: 7 }], ['story/recorder', -28, 'out', 'somebody-learning-the-recorder-on-a-pavement'], ['story/recorder', -28, 'out', 'a-recorder-stopping-in-the-middle-of-a-note', { length: 2.6 }],
  ['story/hum-tune', -29, 'out', 'daddy-wouldnt-buy-me-a-bow-wow-going-off-down-an-alley', { lowpass: 1500 }],
];
const NOTHING = `a-laugh-like-one-teaspoon a-cab-door-making-no-noise-at-all a-crumpet-crying a-hut-full-of-people-stopping-talking a-hut-full-of-people-sitting-up-straight several-hundred-people-looking-up-at-a-dark-clock eight-thousand-people-standing-still
  father-moy-laughing-without-making-a-noise terry-trying-to-laugh somebody-locked-out-asking-nicely an-old-man-shaking-hands-with-a-door somebody-shaking-hands-with-a-door everybody-on-the-steps-gasping three-people-turning-round three-people-getting-in-front-of-a-wall
  two-people-reaching-for-one-brass-hand two-people-doing-up-one-shoelace-with-a-hand-each-and-an-umbrella forty-arms-going-out-of-forty-windows rustling-that-has-stopped somebody-nearly-knocking-on-a-hatch somebody-being-sick-in-a-tote-bag somebody-being-sick-in-a-policemans-helmet
  a-nose-being-blown-on-a-tea-towel a-very-big-envelope-being-licked iggy-taking-his-hands-off-the-keys nobody-looking-at-terry nobody-sitting-down one-button a-size-eleven-heel-on-a-small-foot thirty-nine-people-groaning-down-the-phone
  a-cable-not-quite-reaching a-dozen-skeletons-saying-amen a-dozen-skeletons-saying-thank-you-one-at-a-time a-hand-being-put-back a-hand-being-taken-back a-hand-being-taken-back-and-then-put-back a-hand-feeling-its-way-along-a-wall a-hand-on-wet-tiles a-licked-thumb-on-an-ear
  a-lot-of-cabbies-saying-here-one-after-another a-lot-of-wool-coming-off-a-lot-of-pins a-recorder-being-handed-over a-recording-going-back-a-bit a-sheep-on-a-carpet a-spirit-level-coming-out-of-a-good-coat a-traffic-warden-looking-at-his-watch a-traffic-warden-waiting-with-you a-very-quiet-my-lord
  an-old-man-jumping-clean-out-of-his-skin four-cabbies-groaning four-hundred-pairs-of-rabbit-ears-flashing half-a-pie-being-put-down-on-a-phone one-cross-miaow-from-a-box one-father-christmas-pulling-out-another-one one-finger-coming-off-a-steering-wheel one-pair-of-feet-being-lifted-for-a-broom somebody-blowing-on-an-eyelash
  somebody-holding-on-to-both-his-boots somebody-sniffing-a-velvet-jacket somebody-tying-three-bows-very-quickly three-men-looking-at-their-watches two-deaths-saying-one-two-three-lift two-vampires-saying-thank-you two-vampires-saying-up-you-come wheezing-inside-a-cardboard-box you-blowing-your-nose`;

/** By name. Null is known and silent. */
export const SAID: ReadonlyMap<string, Cue | null> = new Map([
  ...ROWS.flatMap(([sound, level, where, names, more]) => names.split(' ').map((n): [string, Cue] => [n, { sound, level, where, again: 1.5, ...more }])),
  ...NOTHING.split(/\s+/).map((n): [string, null] => [n, null]),
]);
