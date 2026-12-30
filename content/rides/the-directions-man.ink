# title: The Directions Man
# about: Dervla has a date at ten past eleven and does not want to look keen. To calm herself down she reads you some old telephone calls.
# month: 9
# shift: night
# order: 3
# time: 22:32
# passengers: dervla
# pickup: malet-street
# via: russell-square
# dropoff: housmans
# minutes: 7
# goal: at 23:10 Ten past eleven, and not a minute early
# keeps: dervla_knows
# off: dervla_knows = true

// Words in quotation marks are what is written in the log books, or what somebody said. She reads as if she is chairing a meeting, and does the voices.
// She is telling you all this because she is frightened of getting out of a taxi. That is the whole reason, and it never comes up.
// The driver very likely knows the man, and the one who laughs. Neither of them gets a name here but "Laurie", and nobody says the two of them are still together.
// "Where are you, love?" is answered by the cab pulling up. Nobody remarks on it.
// What other rides need: Switchboard, number five, Mondays, ten past eleven. "Is it the one who laughs?" Laurie, in a yellow scarf he'd nicked. She said, "Go." They shook hands.
// An ordinary drive gets there a few minutes early, and she sits. A quick one gets there very early, and she has you drive past. The road round is York Way and Wharfdale Road, about 770 metres.

VAR dervla_knows = false      // true if you let on that the Directions Man is alive
VAR switchboard = "driver"    // from switchboard: "switchboard" if you took his call in May
VAR ducked = false            // this ride only: we were early, and she is on the floor
VAR sat_early = false         // this ride only: we pulled up before ten past, so there is a ten past to sit through

Dervla: Five Caledonian Road. And would you smell that. Is it too much?
* In this cab? It's a mercy.
  Dervla: I didn't like to say.
* What is it?
  Dervla: Aftershave. I won it in a raffle. It's called "Tycoon".
* ...
  Dervla: You've stopped breathing. It's too much.
- Dervla: I've a date. The last one I had, the miners were out.
... 3
Dervla: What do you wear for a woman who's already had you in a headlock?
* On a first date?
  Dervla: It wasn't a date. She was the police.
* Not a scarf.
  Dervla: No. She'd get a purchase on it. She was the police.
* ...
  Dervla: No, I don't know either. I ironed a shirt. For the police.
- -> the_fence

=== the_fence ===
... 3
Dervla: 1983. Greenham Common. I'm chained to a fence, in the mud. She has me round the neck.
... 1
Dervla: And she says, "Sorry about my hands."
... 2
Dervla: I've told that story in every hall in Britain. I always left out the "sorry".
... 4
Dervla: So, April, I'm giving a talk. Any questions? And a hand goes up at the back.
Dervla: "I believe I've arrested you."
-> not_keen

=== not_keen ===
... 5
Dervla: Ten past eleven, I told her. So not nine minutes past. I'll not look keen.
* And if we're early?
  Dervla: Then you'll go round.
* Funny sort of time for a date.
  Dervla: It's an old habit. We'd a man used to ring.
* ...
  Dervla: You're right. It's keen already.
- Dervla: I'll read to you. It settles me.
~ sound("a-folder-of-photocopies")
Dervla: This is us. Switchboard. A room with a phone in it, in 1979.
Dervla: You rang if you were gay, or lost. We didn't always ask which.
... 2
Dervla: "Caller wants to know if his cat is gay."
... 2 #hold
Dervla: "Told him yes." #hold
-> the_sauce

=== the_sauce ===
... 6
Dervla: "Caller did not speak. Stayed on till it got light. Told him how to do a cheese sauce." #hold
... 4 #hold
Dervla: "Thursday. Same caller. Says it went lumpy."
{ time_for(60):
  ... 8
  Dervla: "Caller says he's the only one in Kettering." #hold
  ... 2 #hold
  Dervla: "That's four of them now."
}
-> mondays

=== mondays ===
... 10
Dervla: And then there's your man. "Monday, ten past eleven. Directions Man again."
Dervla: "NOT Russell Square tonight, he says." He could do capitals down a phone.
{ been_past("russell-square"):
  Dervla: You've just brought me through it. You'd have been lifted.
}
... 1
Dervla: "Says we have STILL got people going to the Vauxhall Tavern by the wrong bridge."
* I know that voice.
  Dervla: You do not. Nobody does. He'd never give a name.
* What was wrong with the bridge?
  Dervla: It was the wrong one. We had them going over Waterloo.
* ...
  Dervla: We'd sit like that as well. We'd hold the phone out, so everybody could hear him.
- ... 3
Dervla: Every Monday, fourteen months. And it wasn't me he wanted. "Is it the one who laughs?" he'd say.
... 1
Dervla: I'd to say, no, it's the other one.
-> the_one_who_laughs

=== the_one_who_laughs ===
... 6
Dervla: This one's Laurie's writing, look. Laurie something. A dancer. He wrote them up like reviews.
Dervla: "Told him they were going that way when they rang. He rang off. Made a noise."
... 5
Dervla: And then you turn over. "Tuesday. Nine calls for the solicitor. All of them Russell Square."
... 3
Dervla: It took us till Easter to read the two pages together.
* He was tipping you off.
  Dervla: He'd have told you it was purely about the bridge.
* How did he know?
  Dervla: We didn't ask. He'd have rung off.
* ...
  Dervla: Aye. Nobody said a word. Somebody put the kettle on.
- Dervla: And Laurie said, nobody's to thank him. He'll stop.
-> what_time_is_it

=== what_time_is_it ===
{ time_for(20):
  ... 8
  Dervla: "Crossed line. Two callers got each other. Left them to it."
}
{ time_for(45):
  ... 10
  Dervla: "Caller's mother came on the line. Told her he was at the library." #hold
  ... 2 #hold
  Dervla: "She said, it's Sunday."
}
{ time_for(30):
  ... 10
  Dervla: What time is it? Don't tell me.
}
... last 400 400
{ clock() < 1377 and metres_left() > 170: -> how_early }
-> that_night

=== how_early ===              // very quick. If she would be there before eleven, or as good as, they go round
... near caledonia-street 90
{ clock() < 1380: -> drive_past }
-> that_night

=== drive_past ===
~ ducked = true
Dervla: Is that her? What time is it? She's early! Don't stop! #shocked #hold
~ reroute("york-way")
~ looks("dervla", "hide")
~ sound("two-old-knees-hitting-the-floor")
Dervla: Drive past! Drive past! Is she looking? #whisper
* She's got her hands behind her back.
  Dervla: Oh, she would have. #whisper
* She's got a bottle with her.
  Dervla: So have I. It's gone under your seat. #whisper
* ...
  Dervla: Say something. No, don't. She's looking. #whisper
- Dervla: Go round. And don't rush. No, I'll stop down here. I'm grand.
... near york-way 45
~ reroute("housmans")
... last 500 60
-> that_night

=== that_night ===
... 3
Dervla: New Year's Eve, 1979. It's a Monday, so we're all sat waiting on him.
Dervla: Laurie's not even on. He's come straight from his work, in a yellow scarf he'd nicked.
... 2
Dervla: Ten past eleven. It rings. And it's him. And he doesn't say anything. #hold
... 4 #hold
Dervla: No Square. No bridge. #hold
... 3 #hold
Dervla: And Laurie, that's taken the mickey out of him for fourteen months, he says, "Where are you, love?" #hold
... 4 #hold
-> arriving

=== arriving ===
Dervla: Just here, driver. By the phone box.
-> kerb

=== kerb ===
{ gives_up: -> just_here }
{ ducked:
  ~ looks("dervla", "neutral")
}
{
- clock() < 1390:
  ~ sat_early = true
  ~ no_goal("at")
  Dervla: It's not ten past. I'm not getting out at a time like that.
  ~ tip(10, "sitting there till ten past")
- clock() < 1393:
  { clock() > 1390:
    ~ no_goal("at")
  }
  Dervla: Ten past eleven. Oh, that's desperate. That's dead keen.
  ... 2
  Dervla: I'll be a wee bit late. That's better.
  ~ tip(10, "ten past eleven, and then a wee bit")
- else:
  Dervla: I'm late. Is late good? Late's good. I'll just sit.
}
... 2
{ ducked:
  Dervla: She's still there. Don't look at her. Look at the window.
}
Dervla: That's the window, look. Up there, with the light on. That was us. And that's the phone box.
... 2
Dervla: There's a bus goes by, down the phone. And then it goes by the window. #hold
... 3 #hold
Dervla: And there's a fella in that box, holding an umbrella. And it isn't raining.
* What did he look like?
  Dervla: He was standing to attention. On the telephone.
* What did Laurie do?
  Dervla: He didn't laugh.
* ...
  Dervla: Aye. Not a sound out of Laurie. I'd never known it.
- Dervla: You never met a caller. It was the one rule. You'd be out.
... 3 #hold
Dervla: I said, go. #hold
... 2 #hold
Dervla: I'll do the phones. Go. #hold
... 4 #hold
Dervla: They didn't kiss. You couldn't. They shook hands. Like two bank managers. #hold
... 3 #hold
Dervla: And they didn't let go. #hold
... 4 #hold
Dervla: So that was Laurie out. I'd the Mondays to myself.
... 1
Dervla: Ten past eleven, I'd look at the phone. He never rang again.
... 2
Dervla: I always took it he was dead. Most of them are.
... 3
{ sat_early and clock() >= 1390:
  Dervla: That's it gone ten past. Right. Any other business?
- else:
  Dervla: Right. Any other business?
}
* He's still cross about the bridge.
  ~ dervla_knows = true
  ... 3 #shocked
  Dervla: You said "still".
  -> the_leaflet
* { switchboard == "switchboard" } I took one of his calls. In May.
  ~ dervla_knows = true
  ... 3 #shocked
  Dervla: Was it the bridge? #whisper
  -> the_leaflet
* Go.
  ... 2
  Dervla: You cheeky article.
* ... #12s
  Dervla: No. Then I've no excuse.
- -> carried

=== the_leaflet ===
... 3
~ sound("one-sheet-coming-out-of-a-folder")
Dervla: Give him that. We changed it.
~ leaves("a leaflet, 1980. Vauxhall Tavern: go by VAUXHALL Bridge")
-> carried

=== carried ===
... 2
~ sound("a-knuckle-on-a-cab-window")
Pam: You can't stop here, I'm afraid. #outside
... 2 #hold
Dervla: Then you'll have to carry me.
~ gets_out("dervla")
~ sound("cab-door")
... 2
{ ducked:
  Pam: I saw you go by. You were on the floor. #outside
  ... 1
}
Dervla: Your hands are still freezing. #outside
Pam: I've been here since ten. #outside
{ ducked:
  ~ tip(6, "going round")
- else:
  ~ tip(6, "letting her sit")
}
... 3
~ sound("two-bottles-clinking")
-> END

=== just_here ===            // only if she has had enough of you, wherever that is
~ gets_out("dervla")
... 3
Dervla: Is my collar straight? #outside
-> END

// ---- When the drive butts in. Once New Year's Eve has started, only a crash or a near thing gets a word out of her.

=== on_bump ===
{ the_sauce and not that_night:
  { once:
    - Dervla: That's 1979 all over your floor.
  }
}
-> DONE

=== on_hard_brake ===
{ not that_night:
  { once:
    - Dervla: Good. Do more of that. #happy
  }
}
-> DONE

=== on_hard_corner ===
{ not that_night:
  { once:
    - Dervla: I've been carried off by four bailiffs smoother than that.
  }
}
-> DONE

=== on_near_miss ===
{ once:
  - Dervla: Easy! This shirt's ironed!
}
-> DONE

=== on_crash ===
{ once:
  - Dervla: I want that minuted.
}
-> DONE

=== on_speeding ===
{ not that_night:
  { once:
    - Dervla: What's the rush? There's no rush! Do I look like there's a rush?
  }
}
-> DONE

=== on_red_light ===
{ not that_night:
  { once:
    - Dervla: That was a perfectly good red!
  }
}
-> DONE

=== on_savoy ===
{ not that_night:
  { once:
    - Dervla: That's great. Could you do that till ten past?
  }
}
-> DONE

=== on_lost ===
{ not that_night:
  { once:
    - Dervla: This is the wrong way. Keep going.
  }
}
-> DONE

=== on_stuck ===
{ not that_night:
  { once:
    - Dervla: This is ideal.
  }
}
-> DONE

=== on_late ===
{ not that_night:
  { once:
    - Dervla: She'll think I've changed my mind. Have I changed my mind?
  }
}
-> DONE

=== on_street_tavistock_place ===
{ not that_night:
  { once:
    - Dervla: There's a shop down there did me a card for her. It's got a badger on. Is it too much?
  }
}
-> DONE

=== resume ===
{ the_sauce and not that_night:
  { once:
    - Dervla: Wait till I find my place.
  }
}
-> DONE

=== lull ===
{ that_night:                  // nothing funny between "Where are you, love?" and the window
  { once:
    - Dervla: Keep going. You can see the window from there.
  }
  -> DONE
}
{ once:
  - Dervla: I've been lifted a dozen times. You don't keep in touch with them all.
  - Dervla: "Caller asks what to wear on Saturday. Told him, less."
  - Dervla: "Wrong number. Wanted a minicab. Talked for an hour."
  - Dervla: "Caller asks what gay people have for breakfast. Told him, toast."
  - Dervla: "Caller says it was only a phase. Same caller, Friday."
}
-> DONE

=== gives_up ===
Dervla: I'll get out here. I've walked to Aldermaston, I can walk to King's Cross.
-> DONE
