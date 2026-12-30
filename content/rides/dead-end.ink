# title: Dead End
# about: Imogen has got out of bed to see who it is that one of her traffic lights goes green for, every night, in a dead end.
# month: 1
# shift: night
# order: 3
# time: 01:52
# passengers: imogen
# pickup: drury-lane
# via: sutton-row
# dropoff: soho-square
# minutes: 6
# goal: arrive-by 22 It goes green at ten past two
# keeps: arthur_minute
# satnav: Make a U-turn where possible.

// She talks about the light the way a mother talks outside a headmistress's office. She is meant to be complaining.
// It stands by the bollards, where Sutton Row used to come out. It has an eye on top, and it sees somebody waiting, so it asks him to cross.
// She was shown him yesterday morning, on slide thirty-one (no-after-you): the hat, the little one with the flask, the wrappers. She wants to see him.
// "What would you do?" In October sixty-one drivers go round him, and one of them is you. Nobody reminds you.
// "Have you ever hit anyone?" is not a joke. She does not explain it until July. Leave the silence alone.
// Whatever the driver says he needs, what she types is "Give him a minute." It is still on the map in October.
// She never learns his name: she asks not to be told.
// The dead end is a stop on the way, because the cab has to turn round in it. She gets out in the square.
// The turn is a goal only once she asks for it. If she asks, the player has not seen it coming.

VAR arthur_minute = false     // true if you told Imogen who the man in the hat is, and what he needs. The player always decides, on either shift
VAR turned = false            // you have shown her the turn
VAR missed = false            // we were so late that it had gone
VAR walked = false            // she gave up on you, so this is not Soho Square

Imogen: Soho Square. The dead end behind it. Before ten past two, please.
* Evening.
  Imogen: Don't.
* Are those pyjamas?
  Imogen: They're my good ones.
* ...
  Imogen: Thank you for not saying anything.
- ... 3
Imogen: One of these shoes isn't mine.
... 4
Imogen: I live alone.
... 8
-> what_she_does

=== what_she_does ===
Imogen: I do the traffic lights. All of them. You can say it.
* So it's you.
  Imogen: It's me. Six thousand four hundred.
* Say what?
  Imogen: There's normally something about Vauxhall.
* ...
  Imogen: That's very restrained. There's normally something about Vauxhall.
- ... 6
Imogen: One of them's been going green in a dead end. Every night for a month.
Imogen: I found out yesterday. Off a woman with forty-seven slides. I was slide four.
... 4
Imogen: They shut the street, and nobody took the light down. It stays green for eleven minutes.
* What for?
  Imogen: That's what I got out of bed for.
* So it's broken.
  Imogen: It is not broken. #angry
* ...
  Imogen: I'm not cross with it. I'd just like to know.
- Imogen: And for eleven minutes the whole of the Charing Cross Road's on red. For nobody.
... 9
-> in_a_hat

=== in_a_hat ===
Imogen: The log says, "Pedestrian, stationary." The slide says he's got a hat.
... 3
Imogen: What would you do? Dead end, ten past two in the morning, man stood in it.
* Go round him.
  Imogen: Everybody says that. There isn't a round. It's a dead end.
* Ask him where he's going.
  Imogen: With the meter running?
* ... #10s
  Imogen: You're having a think. That's what it does.
- ... 30% 30
-> the_statue

=== the_statue ===
// He is real, he is bronze, and he has been hailing a taxi in John Carpenter Street for years.
{ near("sutton-row"): -> nobody_read_it }      // too quick for a statue
Imogen: One of them's gone green for a statue. Down by the river.
* Him with his arm out? By Blackfriars?
  Imogen: It thinks he wants to cross.
* What's it doing that for?
  Imogen: He's at the kerb with his arm out. What would you think?
* ...
  Imogen: He's hailing a cab. He's had his arm out for years.
- ... 2
Imogen: It's been asking him to cross since six o'clock. I've put him down as undecided.
... 48% 45
-> nobody_read_it

=== nobody_read_it ===
Imogen: I don't drive. So I get a lot of cabs.
* What, at all?
  Imogen: At all.
* And they put you in charge of the traffic lights?
  Imogen: It was on the form. Nobody read the form.
* ...
  Imogen: I can see your eyebrows from here.
- ... 6
Imogen: Have you ever hit anyone?
{ crashes() > 0: Imogen: Before tonight, I mean. }
* It's my first night.
  Imogen: Good. Keep it that way.
* Not yet.
  Imogen: No. Don't.
* ... #10s
  Imogen: You'd know the date.
- ... 18 #hold
Imogen: It's a size eleven.
* What is?
  Imogen: The shoe. I'm a five.
* I wasn't going to ask.
  Imogen: I'm a five.
* ...
  Imogen: I'm a five.
- -> the_dead_end

=== the_dead_end ===
// However the wait ends without us getting there, it has to end after twenty-five to three, or she admires a light that has long gone red.
// And it has to end before she runs out of patience, or the ride never does. So: longer for whoever got here early.
{ clock() < 128:
  ... at sutton-row 660
- else:
  ... at sutton-row 440
}
{ clock() > 155: -> missed_it }
~ sound("a-traffic-light-humming-and-a-slow-beep")
{
- clock() < 129:
  Imogen: It's early. So was he, then.
- clock() < 133:
  Imogen: Ten past two. To the minute.
- clock() > 141:
  Imogen: It's still green. It should have gone back by now.
}
{ clock() < 135:
  ~ tip(2, "there for ten past two")
}
~ no_goal("arrive-by")
... 3
Imogen: Look at it. It's asking him to cross.
... 4
Imogen: Where is he?
... 5
Imogen: It's stopped a whole road for a man who isn't there. Do you know how few Londoners would do that? #happy
~ gets_out("imogen")
~ sound("cab-door")
... 4
Imogen: Hello. #outside #whisper
... 3
-> the_wrapper

=== missed_it ===
// Twenty-five to three, and still not there. It went red a quarter of an hour ago.
~ missed = true
~ no_goal("arrive-by")
Imogen: It only does eleven minutes. It'll have gone red.
... 3
Imogen: It's had a better night than we have.
-> the_square

=== the_wrapper ===
Imogen: There's one of his sweet wrappers by the pole. He folds them. It's a perfect square. #outside
{ raining():
  Imogen: It's still dry. #outside
- else:
  Imogen: It still smells of mint. #outside
}
* I think I know who that is.
  ~ arthur_minute = true
  -> is_somebody_with_him
* It's only litter.
  Imogen: Litter hasn't got corners. #outside
* ... #12s
  Imogen: You did a face. I won't log it. #outside
- Imogen: That's my number. If you see a hat. I'm usually up. #outside
-> stationary

=== is_somebody_with_him ===
Imogen: Is somebody with him? #outside
* There was a man over the road. With a flask.
  Imogen: Small? He's on the slide. Thirty yards back. That's a good distance. #outside
* I took him home. Two hours ago.
  Imogen: And he's come out again. #outside
* ...
  Imogen: You're not sure. No. #outside
- ... 2
Imogen: Don't tell me his name. I'd have to log it. #outside
... 2
Imogen: What does he need? There's a box. #outside
* He needs a minute.
  Imogen: It's not one of the options. #outside
* He's looking for somebody.
  Imogen: There isn't a box for that. So he needs a minute. #outside
* ... #12s
  Imogen: You need a minute. All right. So might he. #outside
- ~ sound("typing-with-one-finger")
... 3
Imogen: "Give him a minute." There. It's an option now. #outside
-> stationary

=== stationary ===
... 4
Imogen: There's nobody here. Who's it staying green for? #outside
~ sound("a-traffic-light-humming-and-a-slow-beep")
... 4
Imogen: Oh. I'm a pedestrian. #outside
... 1
Imogen: I'm stationary. #outside
... 1
~ gets_in("imogen")
~ sound("cab-door-shuts")
... 2
Imogen: There's no way out of here but backwards. I'm told you lot have got another one.
~ goal("do savoy 1 Turn round on the spot")
... savoy 25
{ did("savoy"): -> again }
Imogen: Not in front of the light. That's fine.
-> the_square

=== again ===
~ turned = true
Imogen: What was that? #shocked
* Seven point six metres.
  Imogen: I have to find twenty-three for a bus.
* I've had a lot of practice tonight.
  Imogen: At that? Who with?
* ...
  Imogen: Don't explain it. I'll never sleep.
- Imogen: Do that again. I'm filming. #happy
... savoy 20
{ did("savoy"):
  Imogen: Now you're facing the bollards.
  ... 2
  Imogen: Oh, no. You'll have to do another one. #happy
  ... savoy 20
}
-> the_square

=== the_square ===
... 6
{ turned:
  ~ sound("typing-with-one-finger")
  Imogen: I've put, "On a sixpence." It wants it in metres.
}
... 5
-> arriving

=== arriving ===
{ missed: Imogen: Just here. I'll say good night to the bollards. | Imogen: Just here. I want to see it go red. }
-> kerb

=== kerb ===
{ walked:
  Imogen: Which way's Soho? No. Don't tell me. I'll follow the green ones.
  -> one_shoe
}
{ turned:
  Imogen: Can you hold the end of this?
  ~ sound("a-tape-measure-running-out")
  ... 4
  Imogen: You're nearly five metres long. That turn's just showing off.
  ... 2
}
{ missed:
  Imogen: Same again tomorrow, then. #tired
- else:
  ~ sound("one-key-on-a-laptop")
  Imogen: "No fault found."
}
... 4
* You've still got the wrong shoe on.
  Imogen: It's growing on me.
* Want me to wait?
  { missed: Imogen: Everybody's gone home. It's only me. | Imogen: No, you're all right. It's doing that. }
* ... #12s
  { missed: Imogen: You're allowed to go. I'm going to look at some bins. | Imogen: You're allowed to go. It's green. }
- ~ leaves("one shoe, size eleven")
~ gets_out("imogen")
... 4
{ missed:
  Imogen: You'd have liked it. There are bins and everything. #outside
- else:
  ~ cue("dead-end-light-red", true)
  ~ sound("a-clunk-and-a-whole-road-pulling-away")
  ... 6
  Imogen: Night night. #outside #whisper
}
-> END

=== one_shoe ===
~ leaves("one shoe, size eleven")
~ gets_out("imogen")
~ sound("one-shoe-and-one-good-pyjama-leg-in-a-puddle")
... 3
-> END

// ---- When the drive butts in. She logs it. Not while she is out on the pavement.

=== on_hard_brake ===
{ aboard("imogen"):
  { once:
    - Imogen: What did you see? #shocked
    - Imogen: No, that was right. That was a good one.
  }
}
-> DONE

=== on_near_miss ===
{ aboard("imogen"):
  { once:
    - Imogen: Eyes up. #whisper
  }
}
-> DONE

=== on_crash ===
{ aboard("imogen"):
  { once:
    - Imogen: Is anyone hurt? Is anyone hurt? #scared
  }
}
-> DONE

=== on_bump ===
{ aboard("imogen"):
  { once:
    - Imogen: That's not one of mine. That's the council's.
  }
}
-> DONE

=== on_red_light ===
{ aboard("imogen"):
  { once:
    - Imogen: That was red. I'm going to pretend I was asleep.
  }
}
-> DONE

=== on_speeding ===
{ aboard("imogen"):
  { once:
    - Imogen: It's a twenty. I'm not saying anything. I'm only typing.
  }
}
-> DONE

=== on_late ===
{ what_she_does and not the_dead_end:
  { once:
    - Imogen: It won't wait for us. Well. It will. That's the problem.
  }
}
-> DONE

=== on_lost ===
{ aboard("imogen"):
  { once:
    - Imogen: Are we lost, or is this knowledge?
  }
}
-> DONE

=== on_smooth ===
{ what_she_does and aboard("imogen"):
  { once:
    - Imogen: I've just typed a whole sentence. Nobody ever drives like that.
  }
}
-> DONE

=== on_savoy ===
{ not stationary and aboard("imogen"):
  { once:
    - Imogen: What did we just do? No. Later. #shocked
  }
}
-> DONE

=== resume ===
{ aboard("imogen"):
  { once:
    - Imogen: Sorry. Where was I?
  }
}
-> DONE

=== lull ===
{ aboard("imogen"):
  { once:
    - Imogen: My mum tells people I'm in buses.
    - Imogen: I was asleep by ten. I'd like that noted.
    - Imogen: I was in this cab yesterday. There was half a sandwich in the door.
    - { nobody_read_it: Imogen: I passed my theory. I'd like that noted as well. }
  }
}
-> DONE

=== gives_up ===
{ aboard("imogen"):
  ~ walked = true
  Imogen: I'll walk it. In these.
}
-> DONE
