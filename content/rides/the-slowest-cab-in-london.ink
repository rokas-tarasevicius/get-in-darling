# title: The slowest cab in London
# about: Imogen has been got out of bed to tell a traffic light that a man in a cardboard box is not a taxi. He stops at all of them, and he thinks there is somebody in there.
# month: 4
# shift: night
# order: 2
# time: 23:25
# passengers: imogen
# cast: Nigel = nigel-bus-lane, Voice = sandra
# pickup: birdcage-walk
# via: constitution-hill
# dropoff: late-finish
# minutes: 6
# setpiece: late-finish
# keeps: teach_lights
# satnav: Traffic is moving at walking pace. Find another way?

VAR teach_lights = false       // true if you said you would help Imogen teach her lights to look. The player always decides: she asks in no-football by day, here by night
VAR in_bed = false           // this ride only: she has lost her place once, after telling us where they rang her
VAR small_talk = false       // this ride only: Trev has asked the lights if they have far to go
VAR running = false          // this ride only: nobody makes small talk now
VAR kept_pace = false        // this ride only: you did walking pace until they had to run
VAR on_screen = false        // this ride only: we were nowhere near the gate, so they are watching it on her laptop

// What makes a taxi? The traffic light says a light on the roof and an arm out. Nigel says a licence, then a passenger, then money. Nobody says the question.
// Trev, Nigel and the man for Victoria are never in this cab. Trev has been in his own since eleven this morning.
// He has talked to the lights for six hours, and all they have ever said is "Wait." He takes it as advice. The voice is Sandra's, sold years ago.
// He thinks a man in there works it: that is why it is a woman's voice and Trev says "he".
// He has stopped at every red light in the Marathon. The one he runs is the last one, because the woman whose light it is tells him to.
// The N279 is for October.
// The speed limit starts on the hill and not at the gate, where people are still rolling. In the header it would be broken on Birdcage Walk.
// Nigel only ever goes by the rule. He moves no cone for anybody here. That is December.
// The run for it has to happen on the road, so a quick cab loses the sister-in-law and never "You're my first, sir".

~ cue("door-late-finish", true)
Imogen: Follow that cab.
* What cab?
  Imogen: It's round the corner. It's made of cardboard.
* You've always wanted to say that.
  Imogen: I have. It was better in my head.
* ...
  Imogen: You can't see it yet. It's cardboard.
- Imogen: No need to rush. It does two and a half miles an hour.
... 3
Imogen: He's called Trev. He's doing the Marathon in a cardboard taxi. He set off at eleven this morning.
Imogen: My traffic lights come back on behind the last runner. Every one since Tower Bridge has put him down as a taxi. #hold
... exactly 2 #hold
Imogen: That was six hours ago.
... 4
-> stuck_behind

=== stuck_behind ===
Imogen: So they go red. And he stops.
* It's the Marathon. Nobody stops.
  Imogen: He's the only man who's ever run it and stopped at the lights.
* Quite right. It's red.
  Imogen: Thank you. Nobody ever says that.
* ...
  Imogen: He indicates, as well.
- Imogen: I've brought him a banana. Somebody gave him one at Canary Wharf. He said, not while he's driving.
... 5
Imogen: My lights had a rhinoceros this morning. No trouble at all. They put "Pedestrian".
Imogen: Then him. That's what it's written over his head, look. "Taxi. Occupied."
Imogen: He's not even occupied. He's the driver.
* There's somebody in it, though.
  Imogen: Drivers don't count. ...Sorry. That's how it's put in the manual.
* So tell them he's not a taxi.
  Imogen: I have to see him with my own eyes first. There's a form.
* ...
  Imogen: Don't take its side.
- Imogen: I was in bed. They rang me up to come and tell a traffic light it's wrong.
... 5
-> the_sound_on

=== the_sound_on ===
Imogen: You can hear him, if you like. It's got microphones.
Imogen: It has to know how loud to beep.
~ sound_on("a-man-in-a-box-breathing-down-a-laptop")
... 3
Trev: You married, are you? #phone #tired #hold
... exactly 3 #hold
Trev: No. It's the hours. #phone #tired #hold
... 2
* Who's he talking to?
  Imogen: A traffic light. He thinks there's a man in there, working it.
* Is that to me?
  Imogen: It's to a traffic light. He thinks there's a man in there, working it.
* ...
  Trev: You're a good listener, you are. #phone #tired
  Imogen: That's to a traffic light. He thinks there's a man in there, working it.
- ... 1
Imogen: Six hours. He keeps agreeing with it. #hold
... 2 #hold
Trev: I won't ring Elaine now. She'll be asleep. I'll leave it. #phone #tired #hold
... exactly 2 #hold
Voice: Wait. #phone #hold
... exactly 2 #hold
Trev: No, you're right. I should ring her. #phone #tired
~ sound_off("a-man-in-a-box-breathing-down-a-laptop")
... 4
Imogen: There's a form for telling the light. There isn't one for telling him.
... 6
Imogen: They want to know why he's doing it. I've put "charity". There's always somebody.
... 5
Imogen: The finish shuts at one second to midnight. He'll just do it, if nobody stops him.
... last 220 200
-> the_gate

=== the_gate ===
{ metres_left() < 400:
  Imogen: There he is. Under the trees. Why's he stopped? I haven't got a light there.
  ... pull over 25
- else:
  ~ on_screen = true
  Imogen: He's on the screen, look. Under the trees. Why's he stopped? I haven't got a light there.
}
~ sound("wheezing-inside-a-cardboard-box")
Nigel: It's shut Sundays. #outside
Imogen: It is Sunday.
Nigel: That's what I'm telling you. Runners only. No taxis. #outside
* It's cardboard.
  Nigel: It's got its light on. #outside
* You let a rhinoceros through.
  Nigel: It didn't have its light on. #outside
* ...
  Trev: I'm nearly there. #outside #tired
  Nigel: He's got his light on. #outside
- Nigel: Has he got a licence for that? #outside #hold
... exactly 4 #hold
Trev: No. #outside #whisper #hold
... exactly 2 #hold
Nigel: Then it's not a taxi. #outside
~ sound("a-metal-barrier-being-dragged")
... 3
{ not on_screen:
  Nigel: You are, though. If I let you go I've got to let everybody go. #outside
  Imogen: This is everybody.
  ... 3
}
Nigel: Walking pace. No stopping. I'll be behind you. #outside
-> the_hill

=== the_hill ===
~ sound("very-fast-typing")
... 2
Imogen: There. "Not a taxi." I can go back to bed.
~ sound("traffic-lights-going-green-all-up-the-hill")
{ metres_left() < 300:
  ~ goal("slow 3 Walking pace, says Nigel")
}
... 6
Trev: He's gone quiet, that fella in the lights. Is he off? #outside #tired
* There's nobody in there, Trev.
  Trev: Since when? #outside #shocked
  ... exactly 2 #hold
  Trev: He told me to ring Elaine. #outside
* He thought you were a taxi.
  ... 1
  Trev: Did he? #outside #whisper
* ... #10s
  Trev: No, fair enough. He'll have a home to go to. #outside #tired
- ... 5
Imogen: Trev? Who's it for? It's just for the form.
Trev: Me. #outside #tired
... exactly 2 #hold
~ sound("seven-letters-being-deleted")
... 3
Trev: I did seven years on the Knowledge. I never got off fifty-sixes. #outside #tired
... 4
Trev: I'm on the night buses now. The N279. And you only get the one run. #outside #tired
... 3
-> run_one

=== run_one ===
Trev: I still call the runs. Keeps the legs going. Manor House to Gibson Square. #outside #tired
Trev: Highbury Grove. Right, St Paul's Road. Comply Highbury Corner. Leave by... #outside #tired #hold
... exactly 3 #hold
Trev: Leave by... It only goes when there's somebody listening. #outside #tired
* Upper Street.
  Trev: Upper Street! #outside #happy
* Holloway Road.
  Trev: You'd be in Archway! It's Upper Street! #outside #shout
* ... #10s
  Trev: Upper Street. Upper bloody Street! And you were listening! #outside #happy
- Trev: Right, Islington Park Street! Left, College Cross! #outside #happy
-> the_arm

=== the_arm ===
... 2
Draughty: Taxi! #outside #shout #drunk #hold
~ sound("trainers-squeaking-to-a-stop")
... exactly 2 #hold
* There's a real one here, sir.
  Draughty: I saw this one first. #outside #drunk
* Don't stop, Trev!
  Trev: He's got his arm out! #outside
* ...
  Imogen: Trev. No.
  Trev: He's got his arm out! #outside
- Nigel: That's stopping. #outside #hold
Trev: I'm picking up. #outside #hold
... exactly 2 #hold
Trev: Where to, sir? #outside #hold
Draughty: Victoria. #outside #drunk #hold
Trev: Jump in. #outside #hold
~ sound("a-cardboard-door")
... exactly 3 #hold
Draughty: Bit draughty. #outside #drunk
... exactly 2 #hold
~ sound("one-traffic-light-going-red")
... exactly 1 #hold
Imogen: It's gone red. #hold
... exactly 2 #hold
Imogen: "Taxi. Occupied."
-> in_step

=== in_step ===
... 3
Draughty: I usually go the other way. #outside #drunk
Trev: It's the Marathon, sir. They've shut everything. #outside
{ time_for(34):
  ... 4
  Draughty: Nice motor. What is she? #outside #drunk #hold
  Trev: Two fridges, sir. The boot's a freezer. #outside
}
{ time_for(20):
  ... 3
  Draughty: My sister-in-law said I'd never get a cab. #outside #drunk #hold
  Draughty: You've just got to know where to stand. #outside #drunk
  Trev: Quite right, sir. #outside
}
... 3
Draughty: Been busy? #outside #drunk #hold
... exactly 3 #hold
Trev: You're my first, sir. #outside #hold
... 4 #hold
... last 60 180
Voice: Wait. #outside #again
... 2
Nigel: He's got somebody in there. That's a taxi. I'll have to shut it. #outside #hold
Imogen: Run, Trev! Both of you! Run! #shout
Trev: It's red! #outside #shout #hold
Imogen: It's mine! Run! #shout
~ kept_pace = winning("slow")
~ no_goal("slow")
~ sound("four-feet-and-a-cardboard-box-running")
~ running = true
-> arriving

=== arriving ===
Draughty: No hurry, driver. #outside #drunk
-> kerb

=== kerb ===
... 2
Trev: Milner Square! Gibson Square! Set down on left! #outside #shout
~ sound("a-cardboard-box-coming-to-rest")
... 2
{
- clock() > 700 and clock() < 1436:
  Nigel: You've got minutes in hand. You needn't have run. #outside
- else:
  Nigel: They've unplugged the clock. It's four seconds to midnight till somebody plugs it in. #outside
}
... 3
Draughty: This isn't Victoria. #outside #drunk
Trev: It's as near as I can get you, sir. #outside #tired
Draughty: What do I owe you? #outside #drunk #hold
... 1 #hold
Nigel: If he takes money for that, it's a taxi. #outside #hold
... exactly 2 #hold
* First one's free, Trev.
  Trev: First one's free, sir. #outside
* Eleven pound forty.
  Trev: Don't. ...First one's free, sir. #outside
* ... #12s
  Trev: First one's free, sir. #outside
- Nigel: Then it's two men in a box. #outside
Draughty: Marvellous driver. You couldn't hear the engine. #outside #drunk
~ sound("one-traffic-light-going-green")
... 2
Imogen: There it goes. He's dropped somebody off.
Voice: Cross now. #outside
... 2
Trev: Now he tells me. #outside
... 4
Imogen: I've got to put what it got wrong.
~ sound("five-letters-being-typed")
... 3
Imogen: "Early."
... 4
Imogen: Where's that written down? First one's free.
* It isn't.
  Imogen: No. I thought not.
* Everybody knows it.
  Imogen: Mine don't.
* ...
  Imogen: Nowhere. No.
- Imogen: Would you help me teach them? One evening a month. Your lot won't speak to you.
* First one's free.
  ~ teach_lights = true
  Imogen: That's a yes. I'm getting better at this. #happy
* They can do their seven years.
  ~ teach_lights = false
  Imogen: Yes. That's fair.
* ... #12s
  ~ teach_lights = false
  Imogen: That's a no. It was a very polite one.
- { kept_pace:
  ~ tip(5, "staying with Trev")
}
~ leaves("a banana. It was for Trev")
... 2
Nigel: You've left your light on. #outside
... 2 #hold
Trev: I know. #outside
... 3 #hold
Draughty: Taxi! #outside #shout #drunk #again
-> END

// ---- When the drive butts in. After the gate it is Nigel who minds.

=== on_hard_brake ===
{
- the_hill:
  { not on_screen: Nigel: That's not walking pace. #outside }
- stuck_behind:
  { once:
    - Imogen: He stops better than that. And he's cardboard.
  }
}
-> DONE

=== on_speeding ===
{
- the_hill:
  { not on_screen: Nigel: Walking pace, I said. #outside }
- else:
  { once:
    - Imogen: You'll go past him. People do.
  }
}
-> DONE

=== on_bump ===
{ the_hill:
  { once:
    - Trev: Mind that one. I've got no suspension. #outside
  }
}
-> DONE

=== on_near_miss ===
{
- the_hill:
  { once:
    - Trev: That was my wing mirror. It's a paper plate. #outside
  }
- else:
  { once:
    - Imogen: That was forty centimetres. I'm not telling you off. I'm impressed.
  }
}
-> DONE

=== on_crash ===
{ once:
  - Imogen: Stop. Is anybody... No. Nobody. All right. #scared
  - Imogen: I've still got the form open from the last one.
}
-> DONE

=== on_red_light ===
{ not the_gate:
  { once:
    - Imogen: I'm obliged to notice that.
  }
}
-> DONE

=== on_savoy ===
{ not the_gate:
  { once:
    - Imogen: We've got that on film. The engineers watch it at lunch.
  }
}
-> DONE

=== on_lost ===
{ not the_gate:
  { once:
    - Imogen: He's doing two and a half miles an hour, and we've lost him.
  }
}
-> DONE

=== on_stuck ===
{ not the_gate:
  { once:
    - Imogen: He'll be overtaking us in a minute.
  }
}
-> DONE

=== resume ===
{
- the_sound_on and not the_gate and not in_bed:
  ~ in_bed = true
  Imogen: In bed. I was in bed.
- not the_gate:
  { once:
    - Imogen: Sorry. Go on. No, that was me.
  }
}
-> DONE

=== lull ===
{
- running:
  ~ running = true
- in_step:
  { once:
    - Draughty: Could you do Heathrow in the morning? #outside #drunk
      Trev: I'd have to leave now, sir. #outside
    - Draughty: My sister-in-law's asked me to leave. #outside #drunk
      ... 2
      Draughty: It's my house. #outside #drunk
  }
- the_hill:
  { once:
    - Nigel: I like an event with nobody at it. #outside
  }
- the_sound_on and not the_gate and not small_talk:
  ~ small_talk = true
  Trev: You got far to go, after this? #phone #tired
  ... 3
  Trev: No. Nor me. #phone #tired
- not the_gate:
  { once:
    - Imogen: These are my good pyjamas. I keep a pair for work now.
    - Imogen: My mum tells people I'm in taxis. I've stopped correcting her.
  }
}
-> DONE

=== gives_up ===
{ the_gate: Imogen: Stop when you can. I'm not missing this. | Imogen: Stop when you can. We'll watch it from here. }
-> DONE
