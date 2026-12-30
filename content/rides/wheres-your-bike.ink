# title: Where's Your Bike?
# about: Josh came off a balcony with nothing on but a toothbrush, into the one hour of the year when that is normal. At half past two he meets her parents.
# month: 6
# shift: day
# order: 2
# time: 14:00
# passengers: josh
# cast: Maggie = josh-mum, Phil = josh-dad
# pickup: horseferry-road
# via: parliament-square
# dropoff: marsham-street
# minutes: 6
# weather: clear
# satnav: It would have been quicker by bike.

// Fast. He is polite all the way through, and he tells the truth all the way through, until it matters. Then he says "Aye".
// Everybody he meets today takes him for somebody else, and he is too polite to put them right.
// Nobody in the cab may say "kilt", or "Scottish". He describes what he is putting on, bit by bit, and we do not see it until the door opens.
// What he puts on: Des's balaclava, a very long scarf, Clifford's blanket (it still smells), and the safety pin Reg left this morning.
// "I go red. All the way down." is for his mother. "Ah." is for hers, and she has said it once already. The toothbrush is on a timer. "See you at the finish!" is for the last minute.
// The Pastor has waited thirty years for that note. Play it as joy, never as a fool. Grace knew before the door opened.

~ sound_on("an-electric-toothbrush")
Josh: Hi. Sorry. Marsham Street, please. I should say, I've got no money on me. #hold
... 1
Josh: I've got nothing on me.
* Where's your bike?
  Josh: What bike? You're the fourth person who's asked me that.
* Where are your clothes?
  Josh: First floor. Everybody else has asked me where my bike is.
* ...
  Josh: Thank you. Everybody else has asked me where my bike is.
- Josh: A man in a hi-vis gave me a whistle.
~ sound_on("hundreds-of-bicycle-bells")
... 5 #hold
Josh: Oh. #shocked
... 6 #hold
Josh: There's a bike ride.
... 2 #hold
Josh: And nobody's got anything on.
... 2
Josh: Could you stop a second? Just let them come round us.
... pull over 25
~ goal("slow 10 Under ten, in the middle of the bikes")
... 2
Josh: Could we go the long way round? Right in the middle? I'd be nobody, in there.
-> the_key

=== the_key ===
... 4
{ mph() > 14:
  Josh: Slow down! We're coming out of the front! #scared
}
* Is that thing going to stop?
  Josh: It's on a timer. You have to do the whole two minutes.
* What happened to you?
  Josh: I was doing my teeth.
* ...
  Josh: I was doing my teeth. That's all I was doing.
- Josh: I'm at Eno's. My girlfriend's. Her mum and dad are coming at half past two, to meet me.
Josh: They came at two. She'd gone out for milk. They've got a key.
* And you didn't say hello?
  Josh: I'd have had to shake hands. I hadn't got one free.
* So you went out of the window?
  Josh: The balcony. I said, "Excuse me." I don't know who to.
* ...
  Josh: It's only the first floor. There's a hydrangea. There was.
- Josh: Somebody behind me said, "Ah." I didn't look round.
~ sound_off("an-electric-toothbrush")
... 2
Josh: There. That's two minutes.
... 3
Josh: I'd ironed a shirt. It's on a chair. It'll have met them by now.
-> all_the_way_down

=== all_the_way_down ===
... 5
Josh: What am I going to tell them?
* Say you were on the bike ride.
  Josh: I can't lie. I go red. All the way down.
* Tell them the truth.
  Josh: I always do. If I don't, I go red. All the way down.
* ...
  Josh: I can't make anything up. I go red. All the way down.
- Josh: Her dad's a pastor.
... near parliament-square 100
{ winning("slow"): -> one_of_them | -> bergen }

=== one_of_them ===
Josh: That man just said, "First time?"
... 1
Josh: I said, "I'm only going to Marsham Street."
... 4
Josh: They're all looking in. #scared
... 2
Josh: Oh. It's you. You've got a shirt on.
* [Undo a button.]
  Josh: Thank you. That's made a real difference.
* It's a clean shirt.
  Josh: It's lovely. It's just a lot, for here.
* ...
  Josh: It's all right. I've told them you're with me.
- -> out_of_six

=== bergen ===
~ sound_off("hundreds-of-bicycle-bells")
Josh: We've lost them. We've lost the bikes. There's a coach. #scared
Josh: It's from Bergen. They're all waving.
... 2
Josh: I shouldn't have waved. #shocked
-> out_of_six

=== out_of_six ===
... 4
Josh: There's an old lady at that bus stop, holding up four fingers. And now one. #hold
... 1
Josh: Is that out of five? #hold
Ivy: Six. Sit up. #outside #hold
Josh: Sorry. Thank you.
... 6
-> joshy

=== joshy ===
{ not winning("slow"):
  ~ sound_on("hundreds-of-bicycle-bells")
  Josh: Oh, thank God. They've found us.
  ... 2
- else:
  ~ tip(5, "nobody looked twice")
}
~ sound("a-bicycle-bell")
Maggie: Joshy? #outside
... 1 #hold
Josh: No. #whisper
~ sound("a-bicycle-bell")
Maggie: Phil! It's Joshy! #outside #shout
Josh: That's my mum and dad. #whisper #shocked
... 1
Josh: That's all of my mum and dad. #whisper
Phil: He's here! Good lad! He's got his whistle and everything! #outside #happy
Maggie: He's here, Phil. Look at him. He's here. #outside #cry
... 2 #hold
Maggie: We bring your helmet, you know. Every year. Just in case. #outside #cry
~ sound("a-bicycle-helmet-coming-in-at-the-window")
... 4 #hold
Josh: What do I say? #whisper
* You wouldn't miss it.
  Josh: I wouldn't miss it, Mum.
* Tell them the truth.
  Josh: Mum. I was just doing my—
  ... 2 #hold
  Josh: I wouldn't miss it.
* ...
  ... 1 #hold
  Josh: I wouldn't miss it, Mum.
- ... 2 #hold
Maggie: Oh, he's caught the sun, Phil. Look. All the way down! #outside
Phil: Where's your bike, son? #outside
Josh: It's electric.
Phil: That's cheating! #outside #laugh
~ sound("a-bicycle-bell")
Maggie: See you at the finish! #outside #shout
~ sound_off("hundreds-of-bicycle-bells")
~ no_goal("slow")
-> nine_years

=== nine_years ===
... 5
Josh: Every June, they ask me. I always said I'd think about it.
... 2
Josh: I did think about it.
~ sound("a-bicycle-helmet-light-clicking-on")
... 3
Josh: The light works. #whisper
... 2 #hold
Josh: They've been changing the battery.
... 8
-> under_the_seat

=== under_the_seat ===
Josh: Has anybody ever left any trousers in here?
* Never once.
  Josh: People are so careful.
* There was a leather pair in here this morning.
  Josh: Where are they now?
* ...
  Josh: No. You'd have said.
- Josh: There's a balaclava. It's got a bobble on.
... 3
Josh: Now I look as if I've done something.
... 4
Josh: There's a blanket! That goes right round.
... 3
Josh: What is that smell?
* You stop noticing it.
  Josh: When?
* It had a flower in it.
  Josh: And what happened to the flower?
* ...
  Josh: It's not me, is it?
- ... 3
Josh: Ow! There's a safety pin on this seat. #shocked
... 2
Josh: Oh, that's really useful.
-> bobble_down

=== bobble_down ===
... 5
Josh: I've moved the balaclava. It's on the front now, with the bobble down.
... 2
Josh: It was that or nothing. We've had nothing.
... 5
Josh: And I've put the toothbrush down the back. It's the only thing here that's mine.
{ time_for(12):
  ... 6
  Josh: I've practised the handshake. Eno was her dad. She said, "Firmer."
}
-> arriving

=== arriving ===
Josh: It's that one. By the hydrangea. Oh, no.
-> kerb

=== kerb ===
{ gives_up: -> flat_battery }
Josh: How do I look?
* Like yourself.
  Josh: That's what I'm worried about.
* Like somebody else.
  Josh: Oh, good. He can go in first.
* ...
  Josh: Right. OK.
- Josh: I'm taking the helmet.
~ gets_out("josh")
~ sound("a-doorbell")
... 3
~ sound("a-front-door-opening-wide")
{
- clock() < 866:
  Emmanuel: Welcome! Welcome! You are early, and so were we! You must be— #outside #happy
- clock() < 876:
  Emmanuel: Welcome! Welcome! Half past two exactly! You must be— #outside #happy
- else:
  Emmanuel: Welcome! Welcome! You are late, but we were early! You must be— #outside #happy
}
... 3 #hold
Emmanuel: You are Scottish! #outside #shocked
... 4 #hold
Josh: Aye. #outside #scared
Emmanuel: Grace! The boy is Scottish! He has come in the sporran! #outside #shout
... 1
Emmanuel: I can smell the heather! #outside #happy
... 2
Emmanuel: The Scots built my school. In Calabar. We had every psalm by heart, in metre. #outside
Emmanuel: Thirty years I have looked for somebody in this family to sing them with. #outside
... 1
Emmanuel: Church of Scotland? #outside
... 4 #hold
Josh: Aye. #outside
~ sound("an-electric-toothbrush-coming-on-inside-a-blanket")
... 2 #hold
Emmanuel: He is giving me the note! #outside #shocked
~ sound("a-very-large-man-humming-in-tune-with-an-electric-toothbrush")
... 5 #hold
~ sound("an-electric-toothbrush-falling-on-a-doorstep")
... 2 #hold
Josh: That's mine. Sorry. I'll get it. #outside
... 3 #hold
Grace: Ah. #outside
... 2 #hold
Grace: We've met. #outside
Emmanuel: You have met? #outside
Grace: Only in passing. #outside
~ tip(10, "from Grace, in passing")
~ leaves("one whistle")
... 3 #hold
~ sound("a-bicycle-bell")
Maggie: Coo-ee! Joshy! Is this the finish? #outside #shout
... 4 #hold
Emmanuel: And who are these? #outside #hold
... 4 #hold
Josh: Church of England. #outside
-> END

=== flat_battery ===                       // you never got him there
~ gets_out("josh")
~ leaves("one whistle")
... 3
{ nine_years:
  ~ sound("a-bicycle-bell")
  Maggie: Joshy! You're walking! #outside #shout
  ... 3 #hold
  Josh: It ran out, Mum. #outside
  ... 2
  Phil: That's electric for you! #outside #happy
- else:
  Josh: It's all right. Nobody's looking. #outside
  ... 4 #hold
  Josh: No, officer. I came by taxi. #outside
}
-> END

// ---- When the drive butts in. He says sorry to everything.
// Shut from "Joshy?" until he asks about trousers: his parents, and the battery.

=== on_bump ===
{ not the_key: -> DONE }
{ joshy and not under_the_seat: -> DONE }
{ once:
  - Josh: I felt that. I felt all of that.
  - Josh: Sorry. That was me, landing.
}
-> DONE

=== on_hard_brake ===
{ not the_key: -> DONE }
{ joshy and not under_the_seat: -> DONE }
{ once:
  - Josh: Not by the pavement! #scared
  - Josh: I've come off the seat. It took a second. #shocked
}
-> DONE

=== on_hard_corner ===
{ not the_key: -> DONE }
{ joshy and not under_the_seat: -> DONE }
{ once:
  - Josh: Sorry. I'd hold on, but I'd have to choose.
}
-> DONE

=== on_crash ===
{ not the_key: -> DONE }
{ joshy and not under_the_seat: -> DONE }
{ once:
  - Josh: Oh, now everybody's looked round. #scared
}
-> DONE

=== on_stuck ===
{ the_key and not joshy:
  { once:
    - Josh: A man on that wall is drawing me.
  }
}
-> DONE

=== on_savoy ===
{ not the_key: -> DONE }
{ joshy and not under_the_seat: -> DONE }
{ once:
  - Josh: Are you showing people? #shocked
}
-> DONE

=== on_lost ===
{ joshy and not under_the_seat: -> DONE }
{ once:
  - Josh: Is this still the long way?
}
-> DONE

=== resume ===
{ joshy and not under_the_seat: -> DONE }
{ once:
  - Josh: Sorry. What was I saying?
  - Josh: Sorry. Yes.
}
-> DONE

=== lull ===
{ not the_key: -> DONE }
{ joshy and not under_the_seat: -> DONE }
{ under_the_seat:
  { once:
    - Josh: There's a scarf as well. It goes over my shoulder, and then it comes back.
    - Josh: It's quite breezy, isn't it, a blanket?
  }
  -> DONE
}
{ once:
  - Josh: We met at a fire drill. I was the one who went back for his coat.
  - Josh: She had a list, and I wasn't on it. She put me on it. In pen.
}
-> DONE

=== gives_up ===
Josh: I'll get out here. I've done it once today.
-> DONE
