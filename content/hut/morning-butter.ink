# title: Morning, Butter
# about: It has snowed. A man has been round to tell Reet to shut for the fireworks, and she can't.
# passengers: reet, yusuf, terry, crystal
# doing: Reading a letter from the council
# months: dec
# order: 1
# keeps: reet_room

// Eight in the morning, New Year's Eve, whichever shift you are on. Terry went on the nineteenth. Yusuf has had his badge since the Wednesday before last.
// So he is Butter now, and nobody has thought what that makes you.
// She has lived here for two years. It has been in front of everybody since January: the flannel, the toast, the slippers, "To the Occupier", "Potatoes", once round the hut on a bank holiday.
// Dave had it in his notebook. He had all of the facts, as usual.
// Do not let her cry, and nobody is to be sorry for her. She is cross with them.
// The bed in the lodger's room has been made up every Sunday since 1980, and nobody has ever slept in it.

VAR reet_room = "terry's box room"     // "terry's box room", "crystal's sofa" or "the lodger's room"
VAR reet_flat_white = false            // from January. She has not let it go
VAR hut_saved = true                   // from get-lost: false if there is a lorry coming on Tuesday

~ sound("snow-being-stamped-off-boots")
... 1
Reet: Door! You're letting the snow in. Morning, Butter!
* Morning, Reet.
  Reet: Not you.
* [Shut the door.]
  Reet: Thank you. Not you, though.
* ...
  Reet: I'm not talking to you.
- Yusuf: Good morning! #happy
Reet: Look at him. Nine days he's had that badge on. He's got the mark of it on his chest.
* So what does that make me?
  Reet: You? You're a cabbie. Sit down.
* ...
  Reet: What? You've had your year. You're just a cabbie. Sit down.
- ... 3
{ reet_flat_white:
  ~ sound("something-small-being-put-down-in-front-of-you")
  ... 1
  Reet: And that's your flat white. I had to have a girl in to do it. Don't say one word.
  ... 2
}
Yusuf: What's that, Reet?
Reet: It's the council. Six o'clock tonight, everything along the river's got to be shut. For the fireworks.
Yusuf: It's only the one night.
{ not hut_saved:
  Reet: That's what he said. "And you're only here till Tuesday."
}
Reet: I said to him, "It's been here since 1875. You shut."
... 2
Reet: I can't shut.
Yusuf: They'll let you open again in the morning.
Reet: I can't shut, Yusuf. I'd be outside.
... 5 #hold
Yusuf: Outside what?
... 4 #hold
~ sound("a-toothbrush-going-round-in-a-cup")
... 2
Yusuf: Is that a toothbrush? #whisper
Reet: Well, it ain't Raymond's.
... 2
Reet: You come in here at half past three in the morning, and I'm here. You come in at teatime, and I'm here!
Reet: What did you think I was?
* Open all night.
  Reet: I was only open because I was in bed! #angry
* I did wonder. The toast. The slippers.
  Reet: Well, nobody asked me! #angry
* ...
  Reet: Part of the furniture? #angry
- ... 2
Reet: It was Colin's name on the flat. So when he went, that went. I've been under that counter two years.
... 3
Yusuf: Potatoes. #whisper
Reet: What?
Yusuf: It's in Dave's book. "Under counter. Five foot eight. Says potatoes."
Yusuf: And then it's August. "Given night off. Went once round hut. Did not go home. Ask yourself why."
... 3
Yusuf: And then he's put, "Have looked. No potatoes. Who's had them?"
~ sound("reet-laughing-with-a-tea-towel-over-her-face")
... 4
Yusuf: I've rung Mr Noakes. #scared
Terry: Is it on? Can she hear me? Reet! There's my box room! You'll have to move the bikes! #phone #shout
Crystal: She's coming to me. I've got a sofa bed. It's a bit handsy. #outside
Terry: Who's that? #phone
{ day_shift():
  Crystal: You hit a drain. I was doing my eyes. #outside
  Terry: Oh, blimey. #phone
- else:
  Crystal: Insurance. #outside
}
Reet: I'm not a parcel! #angry
... 2
* Take the box room, Reet.
  -> box_room
* Take the sofa, Reet.
  ~ reet_room = "crystal's sofa"
  -> the_sofa
* I know a man with a spare bed. Nobody's ever slept in it.
  ~ reet_room = "the lodger's room"
  -> spare_bed
* ... #12s
  -> box_room

=== box_room ===
Reet: What's in it, besides bikes?
Terry: Nothing. There's a machine. I've got the spare. It's just like having me there. #phone
... 2
Reet: I'll bring me own pillow.
-> not_shutting

=== the_sofa ===
Reet: What time do you get in?
Crystal: About five. #outside
Reet: That's when I get up. I'll do you an egg.
... 1
Crystal: I'll be in a wig. #outside
Reet: I'll do it soft.
-> not_shutting

=== spare_bed ===
... 2
Reet: Whose is it?
* Laurie's. He makes it up every Sunday, in case.
  Reet: In case of what?
* ... #10s
  Yusuf: It's the lodger's. #whisper
- ... 4
Reet: What would I be, then?
... 2
Yusuf: You'd be the lodger.
... 5 #hold
Reet: I'd want me own key.
-> not_shutting

=== not_shutting ===
... 3
Yusuf: What shall I tell the council?
... 1
Reet: Tell them I'm in.
-> END
