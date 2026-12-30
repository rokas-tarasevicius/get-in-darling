# title: Fifty seconds in the dark
# about: A dresser of seventy-six did a quick change tonight in the pitch dark, and would like somebody to have seen it.
# month: 2
# shift: night
# order: 2
# time: 22:50
# passengers: laurie
# pickup: drury-lane
# dropoff: lamb
# minutes: 5
# goal: avoid street-russell-square Not by Russell Square
# satnav: By Russell Square.

// His name is Mr Beckford. He never says so, and he never says what his husband is called.
// He never raises his voice. The laugh is a tray going down a staircase, and other people will describe it to you by December.
// His husband never says "it's" or "they've". He is quoted once, word for word, and that is how you would know him.
// Clues other rides lean on: lights off; a thing about Russell Square; the shop they each walked past seven times;
// the little windows, shut; "He won't know who it's from." "Is that the idea?" "It is now."
// "Nobody looks in an empty cab" is Joy's, in November. Nobody says anything here about your light, or about being seen.

VAR cal_bag = false            // from your-place-or-mine: true if somebody has been sick on this seat tonight
VAR knocks = 0                 // this ride only: how many knocks there had been when he started
VAR good_table = false         // this ride only: you kept still while he changed

Laurie: Nine, ten, eleven hooks. And she's a nun.
... 3
Laurie: The Lamb, please. Lamb's Conduit Street. And not by Russell Square. I've a thing about it.
... 3
Laurie: Rhododendrons.
... 4
Laurie: She goes off a countess and she comes on a nun. Fifty seconds, in the pitch dark.
Laurie: First preview, and her own dresser's gone and broken a wrist. So somebody found my number.
... 3
Laurie: I did it in forty-six. #smug
* At your age?
  Laurie: Right.
* [Whistle.]
  ~ sound("you-whistling")
  ... 1
  Laurie: That's more than I got. She said, "Where's my rosary?"
* ...
  Laurie: You don't believe me.
- Laurie: Pull in where you can. I've a clean shirt in the bag. I'll show you.
... pull over 40
{ stopped():
  Laurie: Now put your lights out.
- else:
  Laurie: On the move? I've done it on a revolve. Put your lights out.
}
~ goal("do lights-off 1 Put your lights out")
... lights-off 12
{ did("lights-off"):
  Laurie: That's a blackout.
- else:
  Laurie: No? I'll shut my eyes, then.
}
{ stopped():
  Laurie: You count. And be a table. Tables don't fidget.
- else:
  Laurie: You count. And be a table. Tables don't brake.
}
-> the_change

=== the_change ===
// From "go" to "lights" is fifty-two seconds, near enough, which is what he says. Do not add to it.
~ goal("smooth 0.65 Be a table")
~ knocks = bumps() + crashes()
Laurie: And, go. #hold
~ sound("a-shirt-coming-off-in-the-dark")
... exactly 2 #hold
Laurie: You talk to them, all the way through. Then they know where you are. #hold
... exactly 1 #hold
{ cal_bag:
  Laurie: Eggs, in here. This evening. #hold
  ... exactly 1 #hold
}
Laurie: I've had a Hamlet be sick in Yorick. #hold
... exactly 2 #hold
Laurie: I've had a Falstaff do both boots, and go on in them. The papers loved the walk. #hold
... exactly 2 #hold
Laurie: Come on, thumb. #whisper #hold
... exactly 2 #hold
Laurie: Nobody's ever been sick in a wimple. I don't know why. It's the perfect shape. #hold
... exactly 1 #hold
Laurie: And never look at the face, dear. You look at the hooks. #hold
... exactly 2 #hold
Laurie: And, lights. #hold
~ good_table = bumps() + crashes() == knocks
... lights-on 8
{ not did("lights-on"):
  Laurie: You'll want those back on. They'll think we're courting.
}
{ good_table:
  ~ tip(3, "being a table")
  Laurie: And not a word out of the table.
- else:
  Laurie: That wasn't a table, dear. That was a trolley.
}
~ no_goal("smooth")
Laurie: How long was that?
* Forty-six.
  Laurie: Fifty-two. I count as well.
* Fifty-two.
  ~ tip(4, "counting properly")
  Laurie: It was the thumb. That's a nun in suspenders.
* ...
  Laurie: Oh, dear. As long as that.
- -> sequins

=== sequins ===
... 3
Laurie: I've no feeling in that thumb at all. That's sequins.
{ stopped():
  Laurie: You can go, dear. That was your cue.
}
... 8
Laurie: Nobody claps, you know. They think it's the electrics.
... 14
-> every_button

=== every_button ===
Laurie: I've a husband at home. I do him up of a morning. Every button. #hold
... 4 #hold
Laurie: He thinks I'm his dresser. #hold
* [Laugh.]
  ~ sound("you-laughing")
  ... 2 #hold
* Does he tip?
  Laurie: Ten pence. "For the telephone," he says. #hold
  ... 2 #hold
* ...
  Laurie: You can laugh. #hold
- Laurie: Well. I am. #hold
... 5 #hold
Laurie: This morning he said, "Have you been with the company long?" #hold
... 2 #hold
Laurie: I said, forty-seven years. #hold
... 3 #hold
Laurie: He said, "And they still have you on buttons?" #hold
~ sound("a-laugh-like-a-tray-going-down-a-staircase")
... 5 #hold
Laurie: Sorry, dear. I was never allowed front of house.
-> the_card

=== the_card ===
... 65%
Laurie: I'll get him a Valentine tomorrow. There's a shop on Marchmont Street.
Laurie: We'd each walked past it seven times before either of us went in. Different weeks. We compared notes.
... 4
Laurie: He won't know who it's from. #hold
* Is that the idea?
  ... 1 #hold
  Laurie: It is now.
* You could sign it.
  Laurie: You don't sign them, dear. It's supposed to be a secret. #hold
  ... 2 #hold
  Laurie: It is now.
* ...
  Laurie: You're thinking, is that the idea? #hold
  ... 2 #hold
  Laurie: It is now.
- -> arriving

=== arriving ===
Laurie: Just here's lovely. One drink. The lady downstairs has got him till midnight.
-> kerb

=== kerb ===
~ gets_out("laurie")
~ sound("cab-door-shuts")
... 2
{ gives_up:
  Laurie: They've little windows at the Lamb, all along the bar. Cut glass, on a swivel. #outside
- else:
  ~ sound("a-pub-door-on-a-saturday-night")
  ... 1
  Laurie: See the little windows, along the bar? Cut glass. They swivel. #outside
}
Laurie: That's so nobody could see who you'd come in with. We always had ours shut. #outside
... 4
Laurie: How do I look? #outside
* [Do up his top button.]
  ... 3 #hold
  Laurie: Not the face, dear. Look at the button. #outside #whisper
  ... 5 #hold
  ~ tip(8, "one button")
  Laurie: And she's a nun. #outside #happy
* Lovely.
  Laurie: You were looking at the face. I'm undone, look. #outside
  ... 3
  Laurie: Well. That's what the little windows are for. #outside
* ...
  Laurie: You don't have to say. It's the top one. It's always the top one. #outside
  ... 6 #hold
  Laurie: And she's a nun. #outside
- ... 2
{ gives_up:
  Laurie: I'll find it from here, dear. I'm dressed. #outside
  -> END
}
~ sound("a-pub-door-swinging-shut")
... 4
~ sound("one-little-glass-window-opening")
... 5
{ good_table: Laurie: What's the table having? #outside | Laurie: What's the trolley having? #outside }
-> END

// ---- When the drive butts in. He does not mind much. He has worked with worse.
// Nothing breaks in on the change, or between his husband and the laugh.

=== on_bump ===
{
- the_change and not sequins:
- every_button and not the_card:
- else:
  { once:
    - Laurie: That's how I did my knee.
  }
}
-> DONE

=== on_hard_brake ===
{
- the_change and not sequins:
- every_button and not the_card:
- else:
  { once:
    - Laurie: And hold. Two, three.
    - Laurie: You're meant to give a cue.
  }
}
-> DONE

=== on_crash ===
{
- the_change and not sequins:
- every_button and not the_card:
- else:
  { once:
    - Laurie: That'll bring the house lights up.
  }
}
-> DONE

=== on_savoy ===
{
- the_change and not sequins:
- every_button and not the_card:
- else:
  { once:
    - Laurie: You pick one spot and keep looking at it. That's how you don't fall over.
  }
}
-> DONE

=== on_smooth ===
{ sequins and (the_card or not every_button):
  { once:
    - Laurie: You'd have been lovely on a curtain.
  }
}
-> DONE

=== on_street_theobalds_road ===
{
- the_change and not sequins:
- every_button and not the_card:
- else:
  { once:
    - Laurie: There's a sign on that hole, look. "Sorry." It's more than I got for the knee.
  }
}
-> DONE

=== on_street_russell_square ===
{ not the_change or (sequins and not every_button) or the_card:
  { once:
    - Laurie: I'll look at my hands, then.
  }
}
-> DONE

=== on_lost ===
{ not the_change or (sequins and not every_button) or the_card:
  { once:
    - Laurie: I toured for nine years, dear. When you don't know where you are, it's Leicester.
  }
}
-> DONE

=== on_stuck ===
{ not the_change or (sequins and not every_button) or the_card:
  { once:
    - Laurie: No hurry. I've dressed nine Cinderellas. Midnight's further off than they think.
  }
}
-> DONE

=== resume ===
{ once:
  - Laurie: Now, where did I leave her?
}
-> DONE

=== lull ===
{
- the_change and not sequins:
- every_button and not the_card:
- else:
  { once:
    - Laurie: They all lift their chin, for the top one. Even Lear.
    - Laurie: I had a Peter Pan get stuck. He did all of the second act from up there.
  }
}
-> DONE

=== gives_up ===
Laurie: Set me down, dear. We can't be far off.
-> DONE
