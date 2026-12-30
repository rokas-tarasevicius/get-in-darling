# title: No collar
# about: Huw has got a frightened dog out from under a skip on Bonfire Night. It will not answer to anything.
# passengers: paramedic
# cast: Huw = paramedic, Woman = woman-in-the-road
# to: street
# when: nov, night
# weight: 3

// The dog is called Taxi. She is never hailing anybody. Record it so that it works as both.

VAR huw_ran = false            // from personal-best: true if you drove him from the Marathon

~ sound("rockets-overhead")
Huw: In you come, boy. He was under a skip on Theobalds Road.
Woman: Taxi! #outside #shout #again
~ sound("a-dog-whimpering")
... 1
Huw: It's the bangs, see. He can't bear the bangs.
* Whose dog is that?
  Huw: No collar. I asked him what day it is. He wasn't sure.
* Is he all right on that seat?
  Huw: Sitting up, breathing. I'm usually delighted with that.
* ...
  Huw: You're doing very well, my lovely. ...The dog. But so are you.
- ... 25% 40
{ shuffle:
  - Huw: You've got to keep saying their name. I've done Rex, Buster and Alfie.
  - Huw: You've got to keep saying their name. I'm on to my uncles.
}
* Try Biscuit.
  Huw: Biscuit? ...No. He thought I had one.
* Try Kevin.
  Huw: Kevin? ...No. He looked sorry for me.
* ...
  Huw: No. It's not that either.
- ... 60% 75
Woman: Taxi! #outside #shout #again
Huw: She's still behind us, her. She's on a bike now.
* My light's off, love!
  Huw: Good lungs on her.
* { not stopped() } [Put your foot down.]
  Huw: She's keeping up. Good legs on her. #happy
* ...
  Huw: She's waving. Give her a wave, boy.
- -> kerb

=== kerb ===
Woman: Taxi! #outside #shout #again
Huw: All yours, love. We're just getting out.
Woman: Oh, Taxi! #outside #cry
~ sound("a-tail-hitting-both-doors")
... 3
Huw: Taxi? #shocked #whisper
~ sound("one-enormous-bark")
... 2
~ leaves("enough hair for a second dog")
-> END

=== on_hard_brake ===
Huw: Steady. He'd only just got his colour back.
-> DONE

=== lull ===
{ huw_ran:
  Huw: The legs came back, by the way. On the Wednesday.
- else:
  Huw: He's put his head on my knee. I live here now.
}
-> DONE

=== on_stuck ===
{ once:
  - Huw: That's it. Nice and still. We like still, don't we, ...Colin? No.
  - Huw: He's looking at you. He thinks you know where we're going.
}
-> DONE
