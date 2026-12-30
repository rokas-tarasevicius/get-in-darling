# title: Knock If You're All Right
# about: A man is taking his mother her own front door, and he has known since Monday that it will not fit.
# month: 2
# shift: day
# order: 3
# time: 15:50
# passengers: carl
# pickup: southwark-street
# via: blackfriars-bridge
# dropoff: chadwell-lodge
# weather: fog
# minutes: 7
# props: door
# mirror: blocked
# goal: smooth 0.6 There's a front door in the back, with a man behind it

// We never see Carl. He is a voice, two eyes in a letterbox, and a knock.
// His cheerfulness does not change when it is about his mum. It only stops for breath.
// She takes him for his dad. At the end she does not. Nobody says so.
// At the end he is behind the door with both hands full, and cannot see her coming. You can. Leave the silences alone and let the sounds do it.
// Nobody says "key" before the lock does.
// After "It's being painted" there are no more jokes on the road. Only the letterbox.
// First sight of Chadwell Lodge, Saffron Hill. A blue door, number 23, stays there for good.
// The man on the ninth floor of the Heygate, in Claydon House, was their neighbour. He still thinks the lift is being mended.

VAR kez_door = false     // from nobody-wants-the-dog: you have seen the hole she left on Lambeth Walk

~ sound("a-letterbox-opening")
... 1 #hold
Carl: Chadwell Lodge, please. Saffron Hill. Don't mind the door.
* Is that a front door?
  Carl: Just the one. I've not got the rest of the house.
* I can't see a thing back there.
  Carl: You won't. I'm behind it. I'm quite good-looking.
* ...
  Carl: That wasn't the door talking. I'm behind it.
- Carl: My van's died. Twenty minutes I've stood on Southwark Street, holding that up.
Carl: I've had two pizza leaflets through it. #laugh
... 6
Carl: I leant it on a wall by Borough Market, while I rang the AA.
... 1
Carl: I turned round, there was a queue.
... 8
Carl: You've got no mirror, have you, with this? Shout if you're worried.
* Knock if you're all right back there.
  ... 1
* You still with us?
  Carl: I'll knock.
* ...
  Carl: Tell you what. I'll knock.
- ~ sound("knock-knock-on-a-front-door")
... 1
* Who's there?
  Carl: Don't. I've had that off everybody since Wednesday.
* Good.
  Carl: You wanted to say it. I heard you breathe in.
* ...
  Carl: Thank you. You're the first since Wednesday.
- ... 8
-> a_job_at_dinner_time

=== a_job_at_dinner_time ===
Carl: I do kitchens, mostly. Doors, if I'm asked. I did one at dinner time, on Lambeth Walk. #hold
Carl: You'd never guess what had gone through it.
* { kez_door } Could you see where her ears went?
  ... 2
  Carl: Who've you been talking to? #shocked
* Burglars?
  Carl: Sausage dog. I had to measure up lying down.
* ...
  Carl: No, I didn't either. Sausage dog.
- Carl: I've hung them a pine one. Lad gave me forty quid, and he wouldn't stop saying sorry.
-> the_river

=== the_river ===
... near blackfriars-bridge 240
~ sound("a-letterbox-clapping")
{
- near("blackfriars-bridge"):
  Carl: That's the river. It's coming in through the letterbox.
  ... 4
- been_past("blackfriars-bridge"):
  Carl: Was that the river? I had it in my ear.
  ... 4
}
* Whose door is it?
  Carl: My mum's. Number twenty-three.
* Where's the rest of the house?
  Carl: Ah. Well. It's my mum's. Number twenty-three.
* ...
  Carl: Go on, everybody asks. It's my mum's. Number twenty-three.
- Carl: Off the Heygate. I had it off its hinges the night before they pulled the place down.
Carl: So it's stolen, if anybody asks.
... 6
Carl: We never had keys, us kids. You shouted through the letterbox. "It's me!"
... 1
Carl: And she'd shout, "Who's me?" Every single time.
... 8
Carl: It's blue on top. There's a cream under that. Then a green.
Carl: Then there's my dad's red. He did it for the Jubilee.
... 3
Carl: I took a corner back on Wednesday, just to see him.
... 2
Carl: Terrible brushwork. He's gone straight over the spyhole.
... 14
-> coat_on

=== coat_on ===
{ gives_up: -> arriving }
Carl: She's in this home now, my mum. It's very nice. They have a quiz.
Carl: She takes me for my dad, most days. I get told off about that red.
... 5
Carl: Six o'clock every night she's got her coat on. She wants to go home.
* Where's home?
  Carl: It's a gym now. We were ninth floor. It's only got the two.
* Can't you take her?
  Carl: I did, once. It's a gym now. She told the lad on the desk to turn his music down.
* ...
  Carl: Home's a gym now. She'd be in with the rowing machines.
- ... 5
Carl: So I thought, well. I've still got the door.
... 14
-> thirty_mil

=== thirty_mil ===
{ gives_up: -> arriving }
* Will it fit?
  ... 1
* She'll be pleased.
  ... 1
* ...
  Carl: It won't fit, you know.
- Carl: It's thirty mil out.
... 3
Carl: I'm a kitchen fitter. I measured it Monday.
... 6 #hold
* Knock if you're all right.
  ... 5 #hold
  ~ sound("one-small-knock")
  ... 3
* What'll you tell her?
  ... 2
* ... #10s
  ~ sound("a-letterbox-closing-quietly")
  ... 4
- Carl: I'll tell her it's being painted.
... 12 #hold
... 8
-> arriving

=== arriving ===
Carl: Is there a big porch, with a light on? That's us. I can only see a door.
-> kerb

=== kerb ===
{ gives_up: -> any_old_pavement }
{ smooth():
  ~ tip(6, "not a chip on it")
- else:
  ~ tip(2, "it only wants touching up")
}
~ leaves("a card. DACRES. DOORS HUNG")
Carl: Hold on. Let me get it stood up.
~ gets_out("carl")
~ props("")
... 1
~ sound("a-front-door-being-stood-on-a-pavement")
... 2
Carl: That's got it. If I let go, it goes over. #outside
Carl: Is she in the porch? One of the girls sits with her. #outside
* Mauve cardigan?
  Carl: That's her. Don't wave, she'll want to know who you are. #outside
* She's looking right at you.
  Carl: She can't be. I'm a door. #outside
* ... #6s
  Carl: Mauve cardigan. She'll have her handbag on her. She sleeps with it. #outside
- Carl: If she comes over, it's being painted. You're the painter. #outside #whisper
... 2
~ sound("small-steps-coming-across-a-pavement")
... 4
~ sound("a-handbag-opening")
... 3
~ sound("a-good-look-through-a-handbag")
... 2
Carl: What's she after? #outside #whisper
* Just be a door.
  ... 1 #hold
* Hold it steady.
  ... 1 #hold
* ... #5s
- ... 2 #hold
~ sound("a-key-in-a-lock")
... 4 #hold
~ sound("the-lock-turning")
... 4 #hold
~ sound("a-front-door-opening")
... 3 #hold
~ sound("a-front-door-shutting")
... 5 #hold
Olive: Carl! You've left the heating on. #outside
... 4 #hold
Carl: Sorry, Mum. #outside
... 3
~ sound("a-letterbox-opening")
Carl: What do I owe you? #outside #whisper
* Nothing. Shut that, you're letting the heat out.
  ~ no_charge("they were letting the heat out")
  ... 1
* It's on the meter.
  ~ sound("beep")
  ... 1
* ...
  ~ tip(8, "it wasn't his either")
  Carl: Here. That's off Lambeth Walk. I only had it since dinner time. #outside #whisper
- Olive: Who's that at the door? #outside
... 1
Carl: It's the painter, Mum. #outside
... 1
Olive: Well, they can't be worse than your father. #outside
... 1
Olive: Don't leave them stood on the step! #outside
... 1
~ sound("a-front-door-opening")
... 2
* [Go in.]
  ~ sound("you-wiping-your-feet")
  ... 2
  Olive: Shoes. #outside
* I'd better get on.
  Olive: Take the stairs. That lift's not right. #outside
* ...
  Olive: In or out! #outside #shout
- ... 1
-> END

=== any_old_pavement ===                // you never found Saffron Hill
~ leaves("a card. DACRES. DOORS HUNG")
~ gets_out("carl")
~ props("")
~ sound("a-front-door-being-stood-on-a-pavement")
... 3
Carl: Which way am I facing? #outside
* Saffron Hill's over there.
  Carl: I can't see where you're pointing. I've got a door. #outside
* Get back in. I'll find it.
  Carl: No, you're all right. I've heard your work. #outside
* ...
  Carl: Never mind. I'll knock and ask. #outside
- ... 3
Carl: If my mum rings, it's being painted. #outside
-> END

// ---- When the drive butts in. He cannot see any of it. Once he has said it will not fit, only the letterbox answers.

=== on_bump ===
~ sound("a-letterbox-clapping")
{ not thirty_mil:
  { once:
    - Carl: That's only the letterbox.
    - Carl: It used to do that for the postman.
  }
}
-> DONE

=== on_hard_brake ===
{ thirty_mil:
  ~ sound("a-letterbox-clapping")
- else:
  { once:
    - Carl: The door's all right! So am I.
    - Carl: That was my nose. Don't say come in.
  }
}
-> DONE

=== on_hard_corner ===
{
- thirty_mil:
  ~ sound("a-letterbox-clapping")
- a_job_at_dinner_time:
  { once:
    - Carl: That's gone on your ceiling. It'll come off.
      ... 2
      Carl: It won't.
  }
}
-> DONE

=== on_crash ===
{ thirty_mil:
  ~ sound("a-letterbox-clapping")
- else:
  { once:
    - ~ sound("a-brass-number-falling-off-a-door")
      Carl: Something's come off. What number am I? #shocked
  }
}
-> DONE

=== on_speeding ===
{ not thirty_mil: Carl: Is it windy out, or is that you? }
-> DONE

=== on_savoy ===
{ not thirty_mil: Carl: Easy! It opens outwards! #shocked }
-> DONE

=== on_lost ===
{ not thirty_mil: Carl: I can't see where we're going. What's your excuse? }
-> DONE

=== on_stuck ===
{ not thirty_mil: Carl: Are we there? I'm not opening it till you say. }
-> DONE

=== on_smooth ===
{ not the_river: Carl: Not a clap out of that letterbox. You're good. }     // it claps on the bridge
-> DONE

=== resume ===
{ not thirty_mil:
  { shuffle once:
    - Carl: Where was I? Behind a door.
    - Carl: Still here.
  }
}
-> DONE

=== lull ===
{ not thirty_mil:
  { once:
    - Carl: Your own door's dropped, this side. I could see to that.
    - Carl: A lady's posted a birthday card in me. I've got to drop that in after.
  }
}
-> DONE

=== gives_up ===
Carl: This'll do me. I'll see myself out.
-> DONE
