# title: Trousers
# about: Reg is 86, a retired police sergeant, and in leather. He got as far as the queue once, and he is having another go.
# month: 6
# shift: day
# order: 1
# time: 11:30
# passengers: reg
# pickup: petty-france
# via: buckingham-palace, marlborough-road
# dropoff: suffolk-street
# minutes: 6
# weather: clear
# goal: smooth 0.65 Every bump is a safety pin
# keeps: reg_knows
# off: reg_knows = true

// The Haymarket is shut for the parade, so Suffolk Street is as near as they'll let you. The barrier is round the corner.
// The more it matters, the more Welsh he gets, and the less he says. Never play him as a man making a joke.
// Three things are offered in the same words: crackers, a blanket, a flag. "There's ... by here, if you want it." Do not touch them, or the "Thank you" after each.
// The first two are Reg's. The last is Maurice's, and it is how we know that he knew. Nobody says so.
// Reg and Maurice go by again in He Sings, at teatime: "One is in lilac. The other does not bend."
// He never finds out in this ride that nobody was raiding anybody. That is for New Year's Eve: "I thought you were undercover."
// Nothing the driving does gets into the queue, or into the C.

VAR reg_knows = false         // true if you told Reg that Mr Prewitt is alive or, if Maurice had told him that already, that he is not well
VAR maurice_knows = false     // from canapes-in-the-cells

~ sound("leather-creaking-for-some-time")
Reg: Bear with me, driver. I don't bend.
~ sound("leather-creaking-for-some-time")
... 3
Reg: There we are. The Haymarket, please. As near as they'll let you.
* Nice trousers.
  Reg: What trousers?
* Off to the Legion, sir?
  Reg: The top half is.
* ...
  Reg: I'm obliged to you.
- Reg: I'd take it steady, if you would. There are pins.
... 9
~ sound("one-long-creak")
* What's that noise?
  Reg: The suspension.
* [Turn the radio up.]
  Reg: Very kind. That'll be your suspension.
* ...
  Reg: You want to get that suspension looked at.
- ... 5
Reg: The lady upstairs did me up. She's ninety. She put her knee in my back.
Reg: She said, "Have a nice time at the Legion, Reg."
-> the_palace

=== the_palace ===
... near buckingham-palace 90
{
- near("buckingham-palace"):
  Reg: I did fourteen hours on that gate, for the Jubilee. Standing up. I'd swap.
- been_past("buckingham-palace"):
  Reg: I did fourteen hours on that gate back there, for the Jubilee. Standing up. I'd swap.
- else:
  Reg: We've missed the Palace. I did fourteen hours on that gate once, standing up. I'd swap.
}
... 6
~ sound("one-long-creak")
... 3 #hold
Reg: It's not the suspension.
... 5
-> a_black_one

=== a_black_one ===
Reg: I bought them in 1979. I'd just gone to the Carriage Office. New job, new trousers.
Reg: I told the man they were for a motorbike.
... 1
Reg: He said, "What do you ride?" I said, "A black one." #hold
... 4
Reg: They've been out twice, counting now. They've never been in anywhere.
... 7
Reg: New Year's Eve, it was. A Monday. Mondays was the night for it.
Reg: There was a place called Bang, under the Astoria. We had a file on it.
* Who's "we"?
  Reg: The police. I'd typed it.
* Good night, was it?
  Reg: I couldn't tell you. I was a police sergeant.
* ...
  Reg: The police, that is. I'd read it twice.
- ... 3
-> the_queue

=== the_queue ===
Reg: I got as far as the queue.
... 5
Reg: I'd been desk sergeant at Bow Street. I knew half of them. I'd had their bootlaces.
Reg: They'd have known me, mind. Only they were looking at the trousers.
... 6
Reg: There was a cab coming, with its light on. I put my arm out.
... 1
Reg: It went straight past me. Down through Sutton Row.
* With its light on?
  Reg: With its light on. I thought that would upset you.
* Sutton Row doesn't go through.
  Reg: It did for him.
* ...
  Reg: With its light on. I can see that's upset you.
- ... 4
Reg: And who's sat in the back of that cab, bolt upright, in a collar and tie?
... 1
Reg: Prewitt. From work.
... 3
Reg: They used to stand him at a bus stop, in his own clothes. You'd only to ask him the time.
Reg: And there's another fellow next to him.
Reg: I thought, it's a raid. They've sent Prewitt, and that's the decoy.
* Was it a raid?
  Reg: No. I've never understood that.
* Maybe he was just out.
  Reg: In a collar and tie?
* ...
  Reg: There was no raid. I've never understood that.
- ... 3
Reg: Light on, and two in the back. I could have had his badge by the Wednesday.
... 1
Reg: I'd have had to say where I was standing.
... 4
Reg: I walked home. You can't run, in these.
... 5
Reg: Twenty-one years I was on the same corridor as that man. I never once met his eye.
{ maurice_knows: -> over_some_cheese | -> never_mentioned_it }

=== never_mentioned_it ===
* He's alive. He gets in this cab.
  ~ reg_knows = true
  ... 3 #shocked
  Reg: Has he ever mentioned me?
  * * Not yet.
      Reg: No. He wouldn't. That's good of him.
  * * He forgets things, now.
      ... 2
      Reg: Then there's only me knows I was there.
  * * ...
      Reg: No. He never let on. That's good of him.
  - -
* What would you say to him?
  Reg: "Good morning." I owe him about five thousand.
* ...
  Reg: You've not looked round once. I'm obliged to you.
- -> the_wedding

=== over_some_cheese ===
... 2
Reg: He's alive, you know. A man told me, last month, over some cheese.
Reg: He never said how he knew him. I never said how I did.
... 2
Reg: I got the 63 at King's Cross, to see him. I got off at Honor Oak.
* That's miles past.
  Reg: It's the last stop. They make you.
* He's not well. He forgets people.
  ~ reg_knows = true
  ... 3
  Reg: There's only me knows I was there, then.
* ...
  Reg: I'd only have said good morning. I owe him about five thousand.
- -> the_wedding

=== the_wedding ===
... 8
Reg: Bow Street's a hotel, now. They have me in for weddings. I come with the cells.
Reg: Last month they sat me by a gentleman in lilac. He'd been left in charge of the cheese.
... 2
Reg: I said, "There's crackers by here, if you want them." #hold
... 1
Reg: And he said, "Thank you."
... 4
Reg: We danced to everything. There was one about the YMCA. I said, "I've raided that."
Reg: He laughed so much, he had to hold on to me. #happy
... 3
Reg: He does all the letters.
-> the_c

=== the_c ===
... 1 #hold
Reg: He'd got as far as the C, and he said, "Where were you stationed?"
... 1 #hold
Reg: I said, "Here."
... 2 #hold
Reg: He said, "When?" #hold
... 6 #hold
Reg: October, 1978. He'd asked a fellow for the time. They'd put him in number four.
Reg: There's a hatch. I said, "There's a blanket by here, if you want it." #hold
... 2 #hold
Reg: He said, "Thank you." #hold
... 6 #hold
Reg: He'd still got his arms up, for the C. #hold
* Did he know it was you?
  ... 2
  Reg: He put them down. One, and then the other.
* What did you say to him?
  Reg: I couldn't think. Everybody else had gone on to the A.
* ... #10s
  Reg: Everybody else had gone on to the A.
- ... 2
Reg: I said I had a train.
... 4 #hold
Reg: There wasn't a train. I'd come on the bus.
-> near_him

=== near_him ===
... 80% 90
{ stopped() and metres_left() < 60:
  Reg: He'll be round that corner, by the barrier. He goes every year. He says it's got very loud.
- else:
  Reg: He'll be on the Haymarket, by the barrier. He goes every year. He says it's got very loud.
}
... 3
Reg: I thought I'd go and stand near him.
... 5
Reg: Do you wave, at these? Or is it more of a nod?
* You wave.
  Reg: What, at everybody?
* You dance, mostly.
  Reg: We only got as far as the C.
* ...
  Reg: I'll see what he does.
- -> arriving

=== arriving ===
Reg: There's the barrier. As near as you can. Not that near.
-> kerb

=== kerb ===
{ gives_up: -> walks_the_rest }
~ sound("whistles-and-a-great-many-people")
... 2
Reg: I can't turn round. Is there a man in lilac?
* There is. He's got a little flag.
  Reg: Small, is it? That's him.
* He's looking at his watch.
  Reg: He would be.
* ...
  Reg: There is, then.
- ... 4 #hold
Reg: I think I've got a train. #scared #hold
* There isn't a train, Reg.
  ... 2
  Reg: No.
* [Open the door for him.]
  ... 2
  Reg: Ah.
* ... #12s
  Reg: No. I came in a cab.
- {
- smooth():
  ~ tip(10, "every pin accounted for")
- else:
  ~ tip(4, "one pin accounted for")
}
~ sound("leather-creaking-for-some-time")
... 2
~ gets_out("reg")
~ leaves("a safety pin")
... 2
Maurice: You're late, Sergeant. #outside
... 2
Reg: I missed my train. #outside #hold
... 2 #hold
~ sound("a-safety-pin-going")
... 1 #hold
~ sound("leather-giving-way-at-the-back")
... 4 #hold
Maurice: There's a flag by here, if you want it. #outside #hold
... 4 #hold
Reg: Thank you. #outside
-> END

=== walks_the_rest ===                     // you never got him there
~ sound("leather-creaking-for-some-time")
~ gets_out("reg")
~ leaves("a safety pin")
... 2
Reg: If you should see a man in lilac, tell him I was in the queue. #outside
-> END

// ---- When the drive butts in. The seat has no grip, and neither have the trousers.
// Two places are shut to all of it: from the queue to the wedding, and from the C to the bus.

=== on_bump ===
{ not the_palace: -> DONE }
{ the_queue and not the_wedding: -> DONE }
{ the_c and not near_him: -> DONE }
{ once:
  - Reg: That was a pin.
  - Reg: That was the same pin.
  - Reg: They're not all in the trousers, now.
}
-> DONE

=== on_hard_brake ===
{ not the_palace:                          // before anybody has said "trousers"
  { once:
    - Reg: I'm all right. I can't fold.
  }
  -> DONE
}
{ the_queue and not the_wedding: -> DONE }
{ the_c and not near_him: -> DONE }
{ near_him:
  { once:
    - Reg: Are we there? #scared
  }
  -> DONE
}
{ once:
  - Reg: I went forward, then. They didn't.
}
-> DONE

=== on_hard_corner ===
{ not a_black_one or the_c: -> DONE }
{ the_queue and not the_wedding: -> DONE }
{ once:
  - Reg: I'm sliding, driver. There's nothing to get hold of.
}
-> DONE

=== on_crash ===
{ the_queue and not the_wedding: -> DONE }
{ the_c and not near_him: -> DONE }
{ once:
  - Reg: I'd get out and take the particulars. Would you mind if I didn't?
}
-> DONE

=== on_stuck ===
{ the_c: -> DONE }
{ the_queue and not the_wedding: -> DONE }
{ once:
  - Reg: I'd get out and direct it. Only they'd think I was with the parade.
}
-> DONE

=== on_speeding ===
{ the_c: -> DONE }
{ the_queue and not the_wedding: -> DONE }
{ once:
  - Reg: Steady. I've done that speed in a van with a bell on.
}
-> DONE

=== on_red_light ===
{ the_c: -> DONE }
{ the_queue and not the_wedding: -> DONE }
{ once:
  - Reg: I never saw that. I'm at the Legion.
}
-> DONE

=== on_savoy ===
{ the_queue and not the_wedding: -> DONE }
{ the_c and not near_him: -> DONE }
{ once:
  - Reg: Are we going home? #shocked
    ... 2
    Reg: No. No, go on.
}
-> DONE

=== on_lost ===
{ the_queue and not the_wedding: -> DONE }
{ the_c and not near_him: -> DONE }
{ once:
  - Reg: I'd have had a man on that corner, to stop that.
}
-> DONE

=== on_smooth ===
{ the_c or not the_palace: -> DONE }
{ the_queue and not the_wedding: -> DONE }
{ once:
  - Reg: That's lovely, that is. I've gone quite numb.
}
-> DONE

=== resume ===
{ the_c: -> DONE }
{ once:
  - Reg: As I was saying. I wasn't, was I?
  - Reg: There we are.
}
-> DONE

=== lull ===
{ near_him:
  { once:
    - Reg: You could go round again, if you wanted. I wouldn't say anything.
    - Reg: He carries a stick. He doesn't need it.
    - Reg: What if he's brought the cheese?
  }
  -> DONE
}
{ the_c: -> DONE }
{ the_queue and not the_wedding: -> DONE }
{ once:
  - Reg: Talc. Nobody tells you about the talc.
  - Reg: They'd only see the blazer, from outside. Would they?
  - Reg: Would it be all right if I stood up for a bit?
}
-> DONE

=== gives_up ===
Reg: I'll walk from here. It's only sitting I can't do.
-> DONE
