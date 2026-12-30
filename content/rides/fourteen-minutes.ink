# title: Fourteen Minutes
# about: Imogen has a recording from last night. She would like one person to hear it before it turns into evidence.
# month: 10
# shift: day
# order: 1
# time: 08:30
# passengers: imogen
# pickup: drury-lane
# via: glass-theatre
# dropoff: red-lion-square
# weather: fog
# minutes: 7
# goal: slow It's the morning after, and the dead are going home
# goal: scenic glass-theatre She'd like to go round by the place
# satnav: Delays last night on Charing Cross Road. No reason given.

// Three voices on a telephone, held up by your ear. Mr Prewitt is thirty, it is a Monday in 1979, and he has got through at last.
// Trev drives the N279 and has rung in to say why it is standing still. He holds out his phone, and Sol, on the night line, goes along with all of it.
// Nobody has told either of them to. She is seven thousand miles away and it is broad daylight there.
// Trev did seven years on the Knowledge and never got off fifty-sixes. In April (the-slowest-cab-in-london) he got stuck at "Leave by...", in the same place.
// He makes no speech about being passed, and nobody makes one for him.
// While it plays, Imogen only gives facts, and only afterwards. She never tells us what we have just heard.
// "I've let five go by, waiting for you" is a compliment until she gets the list out. She came looking for this plate. Nobody says so.
// At the glass theatre she gets out and sits down in the road where he sat. You are behind her with everything on, and London goes round the pair of you.
// It is what Trev did. The order of it, that night: sixty-one go round him, her light goes red and stays red, and the first thing to come up to it is the bus.
// Do not fill the count in for her.
// Our plate is on the list at 01:24. It was Terry, with a priest and a rabbi in the back (on-the-other-side). He tells the hut himself, this evening.
// The wheezing at the end of the recording is Terry as well, come for Mr Prewitt with Laurie, and shaking Trev's hand. Nobody says so here.
// "Our second bin": July's came floating out from under the railway, and that was twenty minutes as well (the-slow-corner, off-jul-night).
// A light asks you if you are all right by beeping at you. It beeped at the bin.
// She has not slept. She gets drier. The dead going home are only ever noises: she never says a word about you stopping for them.

VAR arthur_minute = false      // from January: true if you told her he needs a minute. She put it on the map
VAR teach_lights = false         // from April: true if you said you would help
VAR teach_answer = "stop"      // from May: what you do if you don't know what a thing is. "stop", "lights" or "ask"
VAR hush = false               // this ride only: he is talking, and nothing on the road gets a remark

Imogen: I've let five go by, waiting for you. Can you drive and listen?
* It's all I do.
  Imogen: That's why I let them go.
* Depends who's talking.
  Imogen: Nobody, for the first bit.
* ...
  Imogen: Perfect. Just like that.
- Imogen: Red Lion Square, by the Charing Cross Road. I've been on the news in two left shoes.
... 2
Imogen: The lawyers get this at nine.
Imogen: Or ten. I had one in the morning twice.
... 2
Imogen: It's off the night line. Fourteen minutes. I'd like somebody to hear it before it's evidence.
~ hush = true
~ sound("a-phone-coming-through-the-hatch-and-up-to-your-ear")
~ sound_on("hazard-lights-ticking")
... 2
Imogen: Middle of the night, thick fog. One of my lights has gone red, and stayed red.
Imogen: A night bus has stopped, and the driver's rung in to say why.
Imogen: There's a man sitting in the road.
-> switchboard_please

=== switchboard_please ===
~ sound("bus-doors-opening-on-a-recording")
... 3 #hold
Trev: D'you want to wait in the warm, sir? #phone #hold
... 4 #hold
Prewitt: I should like Switchboard, please. #phone #hold
... 3 #hold
Trev: Hang on, sir. #phone #hold
... 3 #hold
Sol: You're through, sir. #phone #hold
* That's Mr Prewitt.
  Imogen: I know. I've been trying not to know since January.
* Is he all right?
  Imogen: Listen.
* ...
  Imogen: You do know him. It's all right. So do I.
- ~ sound("bus-doors-closing-on-a-recording")
... 2
Prewitt: You people are still sending them by Waterloo Bridge. #phone
Sol: I'm so sorry, sir. Where would you like them to go? #phone
... 1 #hold
Prewitt: Home. #phone #hold
... 3 #hold
Prewitt: Not by the Square. Have you a pencil? #phone
Sol: I have a keyboard, sir. #phone
Prewitt: Then press hard. #phone
~ sound("careful-typing-a-long-way-off")
... 2
Imogen: She did, as well. It's in the log. "Caller advises, not by the Square."
-> the_seat

=== the_seat ===
~ hush = false
... 7
~ hush = true
Prewitt: This seat is warm. #phone #hold
... 3 #hold
Prewitt: He has only just gone. #phone #hold
... 4 #hold
Sol: He's on his way back, sir. #phone #hold
... 4 #hold
Imogen: It's over the engine. She could have said it was the engine.
-> the_light

=== the_light ===
~ hush = false
... 6
~ hush = true
Prewitt: I cannot see your light. There is generally a light on. #phone #scared #hold
... 2 #hold
Sol: One moment, sir. #phone #hold
~ sound("a-chair-and-then-a-light-switch-a-long-way-off")
... 2 #hold
Sol: How's that, sir? #phone #hold
... 4 #hold
Prewitt: Thank you. That is it. #phone #hold
... 2 #hold
Imogen: It's nine in the morning, where she is. #hold
... 3 #hold
Prewitt: Five, Caledonian Road. I have never told anybody. #phone #hold
... 3 #hold
Prewitt: You want a thicker curtain. #phone
-> the_exam

=== the_exam ===
~ hush = false
... 7
~ hush = true
Prewitt: Who is driving this? #phone
Trev: I am, sir. #phone
Prewitt: Then you may sit up straight. Manor House Station to Gibson Square. #phone
~ sound("a-man-sitting-up-straight-and-breathing-in")
... 3 #hold
Trev: Comply Highbury Corner. Leave by... #phone #hold
... 4 #hold
Trev: Upper Street. #phone #hold
... 1 #hold
Trev: Left Milner Square. Forward Milner Place. Forward Gibson Square. #phone #hold
... 3 #hold
Prewitt: Correct. #phone
* It took Terry twenty-seven goes.
  Imogen: It took him seven years. He's called Trev. He never got off fifty-sixes.
* He's passed him!
  Imogen: Seven years he waited for somebody official to say that.
* ...
  Imogen: I may have played that bit more than once. #smug
- ~ hush = false
... 4
Imogen: Then somebody comes for him. I stop it there. That's not evidence.
... 2
Imogen: He's in hospital. He's failed two of the nurses.
-> the_wheeze

=== the_wheeze ===
... 4
~ hush = true
Imogen: Only there's this, right at the end. I thought somebody was attacking the driver.
~ sound("somebody-wheezing-and-shaking-a-bus-drivers-hand")
... 3
* I know that wheeze.
  Imogen: Don't tell me. I'd have to log it.
* What is it?
  Imogen: Somebody's shaking his hand. Up and down.
* ...
  Imogen: It's a handshake. It goes on for quite a while.
- ~ sound_off("hazard-lights-ticking")
~ hush = false
-> the_place

=== the_place ===
... at glass-theatre 150
{
- near("glass-theatre"):
  -> in_the_road
- stopped() and not stuck() and metres_left() > 900 and metres_left() < 1600:     // stood in the queue for it, on the same road. That will do
  -> in_the_road
- else:
  -> gone_by
}

=== in_the_road ===
~ hush = true
Imogen: Here. Put everything on.
~ gets_out("imogen")
~ sound_on("hazard-lights-ticking")
... 3
Imogen: It's one of his sweet papers. On the white line. It's a perfect square. #outside
... 2
Imogen: There's a box for this. "Pedestrian, stationary." #outside
~ sound("a-good-coat-sitting-down-in-a-wet-road")
... 4 #hold
Imogen: You can see his bollards, from down here. #outside #hold
... 3 #hold
~ sound("a-van-going-round-her")
... 1 #hold
Imogen: One. #outside #hold
... 2 #hold
~ sound("a-bus-going-round-her")
... 1 #hold
Imogen: Two. #outside #hold
... 2 #hold
~ sound("a-cyclist-going-round-her-and-saying-what-she-is")
... 1 #hold
Imogen: Three. That's fair. #outside #hold
... 3 #hold
* Get up. You'll get hit.
  Imogen: You don't get hit. They go round. #outside #hold
  ... 2 #hold
* What are you counting?
  Imogen: How many go round. #outside #hold
  ... 2 #hold
* ... #6s
- Imogen: He had sixty-one. #outside #hold
... 5 #hold
Imogen: There's a camera, for the bus lane. It had him the whole time. #outside
* Didn't anybody stop?
* It was Halloween.
  Imogen: I know it was. #outside #hold
* ...
- Imogen: Four of them indicated. #outside #hold
... 4 #hold
Imogen: Then my light went red. #outside #hold
... 3 #hold
Imogen: The sixty-second one was a bus. #outside #hold
... 3 #hold
~ sound("a-wet-coat-coming-up-to-your-window")
... 1
Imogen: It's only number plates. #outside
... 2 #hold
Imogen: One of them's yours. #outside #hold
* I was off.
  Imogen: I know. #outside
* It's only half my cab.
  Imogen: I know. It was the other half. #outside
* ... #12s
  Imogen: You were off. I looked it up. #outside
- ... 4 #hold
Imogen: One twenty-four. It's a good picture. There's two people in the back. #outside #hold
... 2 #hold
Imogen: They're having a lovely time. #outside #hold
... 7 #hold
Imogen: Nobody's asked me for the list. They've asked me why the bus was late. #outside
... 2
~ sound_off("hazard-lights-ticking")
~ gets_in("imogen")
~ sound("cab-door-shuts")
Imogen: We should go. We're in the way.
-> the_leaves

=== gone_by ===                 // you never stopped. Nobody is standing still, so nobody counts
~ hush = true
{ been_past("glass-theatre"):
  Imogen: That was it. We've gone past.
- else:
  Imogen: Never mind the theatre. Keep going.
}
... 4 #hold
Imogen: It's all right. Sixty-one people went past it last night. #hold
... 5 #hold
Imogen: There's a camera, for the bus lane. It had him the whole time.
Imogen: Four of them indicated. #hold
... 4 #hold
Imogen: Then my light went red. #hold
... 3 #hold
Imogen: The sixty-second one was a bus. #hold
... 3 #hold
~ sound("a-list-being-unfolded")
Imogen: It's only number plates.
... 2 #hold
Imogen: One of them's yours. #hold
* I was off.
  Imogen: I know.
* It's only half my cab.
  Imogen: I know. It was the other half.
* ... #12s
  Imogen: You were off. I looked it up.
- ... 4 #hold
Imogen: One twenty-four. It's a good picture. There's two people in the back. #hold
... 2 #hold
Imogen: They're having a lovely time. #hold
... 7 #hold
Imogen: Nobody's asked me for the list. They've asked me why the bus was late.
-> the_leaves

=== the_leaves ===
... moving 20
... 4
... stopped 30
{ metres_left() > 60:
  ~ sound("a-heap-of-leaves-blowing-over-the-road")
  ... 3
  { stopped(): Imogen: That's only leaves. | Imogen: That was only leaves. }
  ... 5
}
-> the_note

=== the_note ===
... 6
Imogen: It's meant to do forty seconds, that light. I've been through the log.
... 1
{
- arthur_minute:
  Imogen: Then I remembered. I put a note on the map, just there. January.
  ... 1 #hold
  Imogen: "Give him a minute." #hold
  ... 3 #hold
  Imogen: That was you. You said that.
  ... 3
  Imogen: It gave him fourteen.
- teach_lights:
  Imogen: I went looking for a reason. I'd got one thing written down, from May. It's yours.
  ... 1 #hold
  { teach_answer == "ask":
    Imogen: "If you don't know what a thing is, ask it if it's all right." #hold
  }
  { teach_answer == "lights":
    Imogen: "Stop, and leave your lights on, so it can see you." #hold
  }
  { teach_answer == "stop":
    Imogen: "If you don't know what a thing is, stop." #hold
  }
  ... 3
  Imogen: I read that out to the board, at five this morning.
  Imogen: They wanted to know which consultant.
- else:
  Imogen: I went looking for a note on the map. I thought, somebody's told it. There isn't one.
  ... 3
  Imogen: It had just met him enough times.
}
-> a_medal

=== a_medal ===
~ hush = false
... 10
Imogen: The papers want to give Trev a medal.
* I'd give him one.
  Imogen: He said, "For stopping? It's a bus."
* What does he want?
  Imogen: The tape. Just the bit where he passes.
* ...
  Imogen: That's what I said.
- Imogen: He thought it was somebody dressed up, you know. They all did.
... 2
Imogen: He said he'd sooner look stupid.
-> arriving

=== arriving ===
Imogen: It's the one with the brass plate. And the man with the sausage roll.
-> kerb

=== kerb ===
... 2
~ sound("a-stapled-page-being-turned-over")
Imogen: Can I try something on you? The police want me to sign it.
... 1
Imogen: "Last seen, one twenty-four. Found, one minute past one." #hold
... 3 #hold
* Say that again.
  Imogen: The clocks went back.
* That's the wrong way round.
  Imogen: It's right. The clocks went back.
* ... #10s
  Imogen: The clocks went back.
- Imogen: He was found twenty-three minutes before he was lost. I've got to file that.
... 4
Imogen: And I've got to tell them about Thursday. The same light stayed red twenty minutes for a wheelie bin.
... 1
Imogen: It's our second bin.
* You could leave that out.
  Imogen: I couldn't, though.
* What was the bin doing?
  Imogen: "Pedestrian, stationary."
* ...
  Imogen: I know. Ten minutes, I could have defended.
- { teach_lights:
  {
  - teach_answer == "ask":
    Imogen: It asked the bin if it was all right. That one's you as well.
  - teach_answer == "lights":
    Imogen: It left its red on, so the bin could see it. For twenty minutes. That one's you as well.
  - else:
    Imogen: You told it when to stop. You never said when to start again.
  }
- else:
  Imogen: It beeped at the bin for twenty minutes. I think it was worried.
}
{ winning("slow"):
  ~ tip(9, "the dead all got home")
- else:
  ~ tip(4, "driving and listening")
}
~ gets_out("imogen")
~ sound("cab-door-shuts")
... 3
{ gives_up or metres_left() > 150:
  Imogen: "Good morning. It's about a bin." I'll practise on the way. #outside
- else:
  ~ sound("a-lawyer-putting-away-a-sausage-roll")
  ... 2
  Imogen: Morning. It's about a bin. #outside
}
~ leaves("a list of number plates, folded so that yours is on the outside")
-> END

// ---- When the drive butts in. Half the traffic this morning is dead, and it has right of way.
// While the recording runs, and from the bollards to the note, nobody makes a joke about the driving. That is what "hush" is for.
// It is off in the long gaps between one bit of the recording and the next, so that she can still say something there.

=== on_stop ===
{ the_note and aboard("imogen"):
  { once:
    - ~ sound("a-zombie-going-over-the-crossing-in-one-shoe")
    - ~ sound("two-vampires-saying-thank-you")
    - ~ sound("a-nun-going-after-the-zombie-with-a-shoe")
    - ~ sound("half-a-horse-looking-for-the-other-half")
  }
}
-> DONE

=== on_hard_brake ===
{ aboard("imogen") and not hush:
  { once:
    - Imogen: What was it? No. Never mind what it was.
    - Imogen: Was that a person or a pumpkin?
  }
}
-> DONE

=== on_near_miss ===
{ the_seat and aboard("imogen") and not hush:
  { once:
    - Imogen: He was dressed as a bollard. That's not your fault.
  }
}
-> DONE

=== on_crash ===
{ aboard("imogen"):
  { once:
    - Imogen: Is everybody all right? Say everybody's all right. #scared
  }
}
-> DONE

=== on_red_light ===
{ the_note and aboard("imogen") and not hush:
  { once:
    - Imogen: I'm not starting another list.
  }
}
-> DONE

=== on_bump ===
{ in_the_road and aboard("imogen") and not hush:
  { once:
    - Imogen: I've sat on worse, this morning.
  }
}
-> DONE

=== on_speeding ===
{ aboard("imogen") and not hush:
  { once:
    - Imogen: Not today. There are nuns about.
  }
}
-> DONE

=== on_lost ===
{ aboard("imogen") and not hush:
  { once:
    - Imogen: Take your time. I'm in no hurry to give this to anybody.
  }
}
-> DONE

=== resume ===
{ switchboard_please and not the_wheeze:
  { once:
    - Imogen: I'll wind it back a bit.
  }
}
-> DONE

=== lull ===
{
- the_leaves and aboard("imogen"):
  { once:
    - Imogen: My mum's rung. She wants to know, was it one of my buses?
      ... 1
      Imogen: And for once there was a bus in it.
    - Imogen: Somebody's left flowers by the light. It's been red for them since six.
  }
- the_wheeze and not in_the_road and not gone_by:
  { shuffle once:
    - Imogen: I did get some sleep. Twenty minutes, on a photocopier. It did both sides.
    - Imogen: It's by the glass theatre. You can't miss it. Well.
  }
}
-> DONE

=== gives_up ===
{ aboard("imogen"): Imogen: Here's fine. I'll walk it in to them. }
-> DONE
