# title: Switchboard
# about: There is no telephone in the telephone box, so Mr Prewitt tries the next one along, and it is your cab.
# month: 5
# shift: night
# order: 3
# time: 23:35
# passengers: prewitt
# pickup: cally-phone-box
# via: donegal-street, claremont-square
# dropoff: percy-circus
# vague: Up Pentonville Road. Not down King's Cross Road.
# nav: off
# minutes: 6
# goal: avoid police Keep off anything with a blue light on it
# keeps: switchboard
# off: switchboard = "driver"
# satnav: Did you mean: customer support?

VAR switchboard = "driver"    // "switchboard" if you said you were, or let him think so. "driver" if you told him who you are
VAR coin_back = false         // this ride only: you gave him his ten pence back, so the call never ends

// He is on the telephone, in 1979, from start to finish. Everything the cab does is something the line or the box does.
// He is thirty, and out of breath, and extremely polite. No contractions, ever. He is not confused. He has got the wrong room and is right about all of it.
// The way he sends "one who lives up here" is his own way home: round the back, and never on King's Cross Road, where the police station was.
// Nobody says so. Nobody asks who the young man at the bus stop is, either. Leave the silences after the time alone.
// His directions are the only ones the driver gets. The first turn is 580 metres off, so if there is no time he does the road first and the bridge after.

~ sound("phone-box-door")
... 2
Prewitt: Is this one working? There is no telephone in that one.
* It's a taxi, sir.
  Prewitt: That one says "Telephone". One cannot go by the sign.
* It's working. Come in, sit down.
  Prewitt: Thank you. One stands, as a rule.
* ...
  Prewitt: It smells. They all do.
- Prewitt: If it moves, it must go up Pentonville Road. Not down King's Cross Road.
Prewitt: There is a lamp outside number seventy-six.
~ sound("intercom-click")
... 2
Prewitt: Hello? #whisper
... 2
Prewitt: Is that Switchboard?
* Switchboard.
  ~ switchboard = "switchboard"
  Prewitt: Good evening. I have been ringing since ten past eleven. You were engaged.
* No, sir. It's the driver.
  ~ switchboard = "driver"
  Prewitt: They have been engaged since ten past eleven. You will have to do.
* ... #10s
  ~ switchboard = "switchboard"
  Prewitt: You need not speak. I can hear that you are there.
  Prewitt: I have been ringing since ten past eleven.
- ... exactly 1
Prewitt: I shall not give my name.
{ metres_left() > 1550: -> the_bridge }    // the bridge first, if there is road for it
-> the_hill

=== the_bridge ===
... exactly 2
Prewitt: I can see that there is a light on, at number five. So I know there is somebody up.
... exactly 1
{ switchboard == "switchboard":
  Prewitt: You people will keep sending them to the Vauxhall Tavern by Waterloo Bridge.
- else:
  Prewitt: They will keep sending people to the Vauxhall Tavern by Waterloo Bridge.
}
* What's wrong with Waterloo Bridge?
  Prewitt: It goes to Waterloo.
* It's a lovely view, though.
  Prewitt: They missed last orders for that view.
* ...
  Prewitt: Quite. I should not know what to say either.
- { the_hill: -> tonight }
-> the_hill

=== the_hill ===
... exactly 2
Prewitt: There is one who lives up here. He has to get home, like anybody else.
{ been_past("cynthia-street"):
  Prewitt: You have let him go by Cynthia Street. Right at the top, then, Claremont Square.
  -> the_reservoir
}
... junction cynthia-street 60
{ near("percy-circus"): -> already_there }
Prewitt: Send him left, Cynthia Street.
... turn cynthia-street 25
{ not took("cynthia-street"):
  Prewitt: No. You have given him a wrong number.
  Prewitt: Right at the top, then. Claremont Square.
  -> the_reservoir
}
Prewitt: Then right, Donegal Street. They are all in bed in Donegal Street.
... junction penton-street 45
Prewitt: Right again, and straight over the main road.
Prewitt: Penton Street is quite safe at night. They all go home at half past five.
-> the_reservoir

=== already_there ===       // you know where he lives, and have brought him straight down. He is on the telephone, and has not looked
{ the_bridge: -> tonight }
-> the_bridge

=== the_reservoir ===
... 2
Prewitt: He can go round the reservoir. Nobody looks out of a window at a reservoir.
Prewitt: Then left, and left again, Penton Rise. He knows the way from there.
{ the_bridge: -> tonight }
-> the_bridge

=== tonight ===
... 5
Prewitt: Now, tonight. Have you a pencil?
Prewitt: Not the Square. Not the Embankment.
* Who are we sending, sir?
  Prewitt: The gentlemen who telephone. One assumes they would like to get home.
* Which square?
  Prewitt: You know very well which square.
* ...
  Prewitt: You are writing it down. Good.
- ... 2
Prewitt: There are two men on the Embankment, waiting for a bus. There is no bus.
... 3
Prewitt: There is another at the stop in the Strand. Quite a young man.
Prewitt: They are not to ask him the time. #hold
... 4 #hold
Prewitt: He will say, "Ten past eleven". #hold
... 4 #hold
* And then what?
  Prewitt: And then they have missed their bus.
* What does he look like?
  Prewitt: Respectable.
* ... #10s
  Prewitt: Seven of them have asked him.
- -> the_adelphi

=== the_adelphi ===
... 5
Prewitt: If they are in the Strand already, there is a little road goes down under the Adelphi. #hold
Prewitt: Nobody will see them there. #hold
... 3 #hold
Prewitt: They should put their lights out. #whisper #hold
... 7 #hold
-> the_one

=== the_one ===
{ switchboard == "switchboard":
  Prewitt: Is it you tonight? The one who laughs?
- else:
  Prewitt: Do you know if he is on tonight? The one who laughs?
}
* { switchboard == "switchboard" } Yes. That's me.
  Prewitt: Laugh, please.
  ... 4 #hold
  Prewitt: No. It was civil of you.
* { switchboard == "driver" } What's it like, this laugh?
  Prewitt: I can hear it from across the road. Without the telephone.
* He's not on tonight. Can I give him a message?
  Prewitt: There is no message. It is purely about the bridge.
* ... #10s
  { switchboard == "switchboard":
    Prewitt: No. He would have said something by now.
  - else:
    Prewitt: No. One never knows who one will get.
  }
- ... 5
Prewitt: The first time I rang, I had something else written down.
... 3
Prewitt: Then I saw that the bridge was wrong.
... 4
Prewitt: I said to him on Monday, "You are sending people the wrong way."
Prewitt: He said, "They were going that way when they rang." #hold
... 3 #hold
* Did you laugh?
  Prewitt: In a public telephone box? I rang off.
* That's good, that.
  Prewitt: Yes. I thought so by about Wednesday.
* ...
  Prewitt: I had to ring off. I had made a noise.
- -> the_pips

=== the_pips ===
... 84% 60
{ not winning("police"):
  Prewitt: There was a lamp, back there. He will have to say that he was posting a letter.
  ... 2
}
~ sound("seat-belt-chime")
... 1
Prewitt: That is the pips. I have only the one ten pence. #scared
~ sound("ten-pence-in-the-coin-tray")
* [Push it back through to him.]
  ~ coin_back = true
  Prewitt: It has given me my money back. I ought to report it.
* Take as long as you like, sir.
  Prewitt: Everybody gets three minutes. It is on the wall.
* ...
  Prewitt: Hello? Are you still there?
- ... 3
Prewitt: You might tell him it was very well put. On Monday.
-> still_there

=== still_there ===         // the call is over, and he has not hung up
... 2
-> arriving

=== arriving ===
Prewitt: Round the corner here. And that should bring him out at— #hold
-> kerb

=== kerb ===
{ gives_up: -> out_of_order }
... 3
Prewitt: This is Percy Circus. #shocked
* { been_past("claremont-square") } It's where you sent him, sir.
  Prewitt: Did I? Then it works.
* { not been_past("claremont-square") } I came the short way, sir.
  Prewitt: By King's Cross Road? Then he has been seen. #whisper
* You're home, sir.
  Prewitt: I never gave you this address.
* ...
  Prewitt: You did not get that from me.
- ... 3
Prewitt: There is a lamp on, upstairs.
... 2
Prewitt: Somebody has waited up. #hold
... 4 #hold
* [Wave at the window.]
  Prewitt: Do not wave. One does not know who might see.
  ... 3
  Prewitt: He has not waved either. Quite right.
* Go on up, sir. They'll be glad you're in.
  Prewitt: One ought to ring first.
* ... #12s
  Prewitt: Well. I hope they come, whoever it is.
- ... 2
{ winning("police"):
  ~ tip(3, "not one lamp")
}
{ coin_back:
  Prewitt: I shall want the ten pence for Monday.
  ~ leaves("a mint wrapper, folded into a perfect square")
- else:
  ~ leaves("a ten-pence piece, the big old sort")
}
~ gets_out("prewitt")
... 3
Prewitt: I have finished. Thank you for waiting. This one works. #outside
~ sound("a-front-door-opening-before-he-knocks")
... 2
-> END

=== out_of_order ===         // only if he has had enough, wherever that is. Somebody is out for a stroll, as ever, and will see him home
~ gets_out("prewitt")
... 2
Prewitt: I should leave it, if I were you. This one is out of order. #outside
... 2
Prewitt: There is a gentleman across the road, in a camel coat. He may have it next. #outside
-> END

// ---- When the drive butts in. It is all the fault of the line, or the box, or somebody outside waiting to use it.

=== on_bump ===
{ once:
  - Prewitt: There is a fault on the line.
  - Prewitt: That will be the exchange.
}
-> DONE

=== on_hard_brake ===
{ once:
  - Prewitt: Hello? Hello? We were cut off. #scared
  - Prewitt: Somebody is leaning on the box.
}
-> DONE

=== on_hard_corner ===
{ once:
  - Prewitt: This box is not level.
}
-> DONE

=== on_near_miss ===
{ once:
  - Prewitt: There is a person out there in a great hurry to telephone.
}
-> DONE

=== on_crash ===
{ once:
  - Prewitt: Somebody has kicked the box. #shocked
}
-> DONE

=== on_lost ===
{ the_reservoir:
  { once:
    - Prewitt: No. The one up here wants Penton Rise.
  }
- else:
  { once:
    - Prewitt: I think you have a crossed line.
  }
}
-> DONE

=== on_wrong_way ===
{ once:
  - Prewitt: You have dialled that backwards.
}
-> DONE

=== on_red_light ===
{ once:
  - Prewitt: You have jumped the queue. One does not want to be remembered. #whisper
}
-> DONE

=== on_savoy ===
{ once:
  - Prewitt: This one goes round as well.
}
-> DONE

=== on_speeding ===
{ once:
  - Prewitt: You need not rush. It is the cheap rate until eight.
}
-> DONE

=== on_airborne ===
{ once:
  - Prewitt: I have been disconnected.
}
-> DONE

=== on_smooth ===
{ once:
  - Prewitt: It is a very good line tonight.
}
-> DONE

=== on_stuck ===
{ once:
  - Prewitt: There is a queue for this box. They will have to wait.
}
-> DONE

=== on_street_kings_cross_road ===
{ once:
  - Prewitt: Do not stop along here. #whisper
}
-> DONE

=== on_street_penton_rise ===
{ been_past("claremont-square") and tonight and winning("police"):
  { once:
    - Prewitt: That is him nearly in. And not one lamp, all the way round. #happy
  }
}
-> DONE

=== resume ===
{ shuffle once:
  - Prewitt: Are you there?
  - Prewitt: Where had we got to?
}
-> DONE

=== lull ===
{ still_there:
  { once:
    - Prewitt: You may ring off first. I generally do.
  }
  -> DONE
}
{ the_pips: -> DONE }
{ once:
  - Prewitt: I expect a good many of them do not say anything at all.
  - Prewitt: Somebody has been eating peppermints in here. They might have opened the door.
  - Prewitt: I have the number by heart. One does not write it down.
  - Prewitt: It is a good deal warmer than the other one. I shall not tell anybody.
}
-> DONE

=== gives_up ===
Prewitt: I shall try the next box.
-> DONE
