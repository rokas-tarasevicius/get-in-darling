# title: Ten Pounds and a Day Off
# about: A man from Marseille cannot bear how you drive. His wife has not said a word. Then Tower Bridge starts to open.
# month: 8
# shift: day
# order: 3
# time: 14:00
# passengers: marseille, solange
# cast: Jean-Marc = marseille
# pickup: mansell-street
# via: tower-bridge
# dropoff: tooley-street
# minutes: 6
# setpiece: bridge
# keeps: bridge_jumped
# off: bridge_jumped = true
# satnav: Bridge closed. It was wide open.

// Everything Jean-Marc says about thirty-four years in a taxi is true, and none of it says he was driving. Keep it that way.
// What is only true of a passenger comes first: the hands, the brake, the horn. A quick driver may hear nothing after that.
// He never stops until the bridge. After it he does not get above a whisper until the last line.
// Solange has not opened her mouth all day. When she does, no word is spare. "You lifted" is said once.
// Until then he says it for her: she adores London, she says it's true. The breath down her nose is the only thing that is really hers.
// "I never once touched the brake" is the truest thing he says all day. She is the only one who knows it, and he is the one who tells you that she says so.
// "She adores London" gets its answer after the feet, if there is road for it. "Not bad" is as far as she ever goes, so for once he has translated it right.
// The bridge starts to go up 61 metres before its middle, which is about 945 from Tooley Street. The middle is at about 885. The metres below come from that.
// The button is not a goal until the road is moving, or it gives it away, and a keen driver would jump on the flat.
// Whatever he is saying at 1,250, he drops it: a fast driver is on the bridge in ten seconds. Under 850 we are past it, or they went round.
// Over thirty the cab flies the gap by itself. That is a jump, button or no button.
// Other rides need: "Never lift", and "Nobody tells you what to do with your feet".

VAR presses = 0         // this ride only: how often you had pressed the red button when the bridge came into sight
VAR bridge_jumped = false   // true if you went over the gap. The hut calls you a liar about it tonight, and in December the bridge master has the film
VAR tic_tic = false     // this ride only: he has heard the indicator
VAR bus_told = false    // this ride only: he has told you what they gave the bus driver

~ sound("a-man-kicking-a-tyre-and-approving")
Jean-Marc: A taxi! Me also, I am in a taxi! Marseille! Thirty-four years! #happy
* Where to, sir?
  Jean-Marc: First you go. After, you ask.
* What's it like, down there?
  Jean-Marc: Fast.
* ...
  Jean-Marc: You don't shout? I kicked your car!
- Jean-Marc: Tooley Street! By the big bridge! Go, go, go!
... 2
Jean-Marc: This is Solange. She adores London.
Solange: ... 3 #tired
... 3
-> two_hands

=== two_hands ===
Jean-Marc: Look at this. Two hands on the wheel! Me, never. Not one time.
* Ever had an accident?
  Jean-Marc: Never my fault.
* What did you have?
  Jean-Marc: The taxi? Peugeot. White. She goes like a slap.
* ...
  Jean-Marc: You want to know the secret.
- Jean-Marc: Thirty-four years, I never once touched the brake. #hold
~ sound("a-small-breath-down-a-nose-from-the-other-seat")
Solange: ... 2 #tired #hold
Jean-Marc: You hear? She says it's true.
{ metres_left() < 1250 and metres_left() > 850: -> the_bridge }
... 4
{ times("horn") > 0:
  Jean-Marc: And that was the horn? It's shy.
- else:
  Jean-Marc: And the horn? It's only for Sundays?
}
Jean-Marc: The horn does everything! Never one day off!
{ metres_left() < 1250 and metres_left() > 850: -> the_bridge }
... 5
{ metres_left() < 1250 and metres_left() > 850: -> the_bridge }
-> broken

=== broken ===
Jean-Marc: Is it broken?
* Is what broken?
  Jean-Marc: The car. It goes to twenty, and it has a rest.
* It's a twenty limit.
  Jean-Marc: Twenty what?
* ...
  Jean-Marc: The pedal on the right. It's decoration?
- Jean-Marc: Twenty is how we park.
~ sound("a-shoe-stamping-on-a-pedal-that-isnt-there")
{ metres_left() < 1250 and metres_left() > 850: -> the_bridge }
... stopped 20
{ metres_left() < 1250 and metres_left() > 850: -> the_bridge }
{ stopped(): -> a_red_one | -> an_opinion }

=== a_red_one ===
Jean-Marc: You stopped.
* It was red.
  Jean-Marc: It was becoming red.
* There's people crossing.
  Jean-Marc: They have legs!
* ...
  Jean-Marc: And nobody shouts. Somebody is dead?
- -> an_opinion

=== an_opinion ===
Jean-Marc: In Marseille the orange is a colour. The red is an opinion.
{ metres_left() < 1250 and metres_left() > 850: -> the_bridge }
... 5
Jean-Marc: At night, it's not the legs that hurt. It's the voice.
{ metres_left() < 1250 and metres_left() > 850: -> the_bridge }
-> the_bus

=== the_bus ===
... 7
{ metres_left() < 1250 and metres_left() > 850: -> the_bridge }
~ bus_told = true
Jean-Marc: I read it in the hotel, the big bridge. 1952, a bus, the seventy-eight. #happy
Jean-Marc: He's in the middle, and it opens. Does he brake? He jumps!
Jean-Marc: And they give him ten pounds, and a day off.
Solange: ... 2 #tired
Jean-Marc: In Marseille he has a street.
{ metres_left() < 1250 and metres_left() > 850: -> the_bridge }
{ time_for(8):
  ... 5
  Jean-Marc: You like my English? I learned it in the taxi. "Slow down." "Let me out." "I have children."
}
... near tower-bridge 300
{ near("tower-bridge") or been_past("tower-bridge"): -> the_bridge | -> no_bridge }

=== the_bridge ===
~ presses = times("button")
{ bus_told:
  { metres_left() > 1060:
    Jean-Marc: The bridge! Look, Solange, the bridge! #happy
    Jean-Marc: It's flat. #sad
  }
- else:
  { metres_left() > 1080:
    ~ bus_told = true
    Jean-Marc: The big bridge! 1952, a bus, the seventy-eight. He's in the middle, and it opens! #happy
    Jean-Marc: Does he brake? He jumps! They give him ten pounds, and a day off!
  }
  { metres_left() > 1000:
    Jean-Marc: At home, he has a street!
  }
}
... last 950 300
-> the_road

=== the_road ===
Jean-Marc: The road! In Marseille the road does not— #shout
{ metres_left() > 890 and times("button") == presses:
  ... last 910 6 #hold
  ~ goal("do button 1 The road's going up")
  ... button 6 #hold
}
{ times("button") > presses or (metres_left() < 890 and mph() > 30):
  ~ bridge_jumped = true
  -> in_the_air
- else:
  -> not_pressed
}

=== in_the_air ===
~ sound("a-gull-level-with-the-window")
... exactly 14 #hold
Jean-Marc: ... 4 #shocked
Solange: You lifted. #hold
... 1 #hold
* I what?
  Solange: A little.
* We just jumped Tower Bridge!
  Solange: Yes.
* ... #10s
  Solange: I was watching.
- Solange: Before the edge. Your foot.
-> her_taxi

=== not_pressed ===
{ stopped():
  Jean-Marc: We stop? For a bridge? #shocked
}
... exactly 9 #hold
Solange: There is a red button. #hold
... 1 #hold
* You're not meant to press it.
  Solange: No.
* What red button?
  Solange: That one.
* ... #10s
  Solange: The bus, he had no button.
- Solange: You looked at it, and you lifted.
-> her_taxi

=== no_bridge ===
Jean-Marc: The bridge is there! It's there! And we go round! #shocked
... 10
Solange: You lift. #hold
... 1 #hold
* I what?
  Solange: A little.
* ... #10s
  Solange: I was watching.
- Solange: Before every corner. Your foot.
-> her_taxi

=== her_taxi ===
Jean-Marc: Solange... #whisper
Solange: Be quiet, Jean-Marc. #spoken Tais-toi, Jean-Marc.
... 2
* But he's the taxi driver.
  Solange: Did he say that?
* What do you know about feet?
  Solange: Thirty-four years.
* ...
  Solange: You hear that? That's him, quiet.
- ... 3 #hold
Solange: It was my taxi. #hold
... 4
Solange: He hasn't got a licence. He sat next to me and he shouted.
... 2
Jean-Marc: I was the horn. #whisper #sad
... 3
Solange: There's a hole in the carpet, his side. That's him, going faster.
... 9
Solange: In June I sold it.
* What for?
  Solange: The road by the sea. They made it thirty.
  Jean-Marc: Kilometres! #whisper #shocked
* Who to?
  Solange: A boy. He hung a little tree in it.
* ...
  Solange: At five I'm on the stairs, with the keys. There's no taxi.
- Solange: The boy who has it now, he indicates.
Jean-Marc: Every time. #whisper #cry
... 9
-> the_back

=== the_back ===
Solange: I was never in the back before.
... 4 #hold
Solange: Nobody tells you what to do with your feet. #hold
... 8
{ time_for(8):
  Solange: London, it's not bad.
  ... 1
  Jean-Marc: She adores it. #whisper
  ... 4
}
-> arriving

=== arriving ===
Solange: Here. Now you can lift.
-> kerb

=== kerb ===
{ gives_up: -> walking }
~ gets_out("marseille")
~ sound("cab-door")
... 1
{ bridge_jumped:
  ~ sound("a-man-kissing-the-pavement")
  ... 2
  Jean-Marc: The road does not stand up. #outside #whisper
}
{ not bus_told:
  Jean-Marc: 1952, a bus, he jumped this. They gave him ten pounds, and a day off. #outside #whisper
}
... 2
~ gets_out("solange")
~ sound("flat-shoes-coming-round-to-your-window")
... 2
{ bridge_jumped: -> ten_pounds | -> five_pounds }

=== ten_pounds ===
Solange: Ten pounds. #outside #hold
... 2 #hold
Solange: And tomorrow you don't work. #outside
* I lifted, though.
  Solange: Yes. #outside
  ... 2
  Solange: Eight pounds. #outside
  ~ tip(8, "ten pounds, less one foot")
* Did he lift, the bus driver?
  Solange: If he lifts, he swims. #outside
  ~ tip(10, "ten pounds. The day off, you have to ask")
* ...
  Solange: No talking. It's very good. #outside
  ~ tip(10, "ten pounds. The day off, you have to ask")
- -> the_gloves

=== five_pounds ===
Solange: Five pounds. #outside #hold
... 2 #hold
Solange: And tomorrow you work. #outside
* { not_pressed } I'd have lost my badge.
  Solange: Him, they gave him ten pounds. #outside
* { no_bridge } You'd have had me jump it?
  Solange: You, no. #outside
* I'm off tomorrow.
  Solange: Now you're not. #outside
* ...
  { not_pressed:
    Solange: You're still looking at it. #outside
  - else:
    Solange: No talking. That, you do well. #outside
  }
- ~ tip(5, "half of it")
-> the_gloves

=== the_gloves ===
... 2
~ sound("old-leather-gloves-landing-in-your-lap")
Solange: The left one is the good one. #outside
... 3
Solange: Never lift. #outside #hold
... 4
Jean-Marc: Left, Solange! Go left! You have space! #outside #shout
~ leaves("a pair of driving gloves, worn through at the palms")
-> END

=== walking ===
~ gets_out("marseille")
~ gets_out("solange")
... 2
Solange: Never lift. #outside
... 2
Jean-Marc: Left, Solange! Go left! #outside #shout
-> END

// ---- When the drive butts in. Jean-Marc has a view on all of it, up to the bridge. After that, nobody says anything.

=== on_left ===
{ tic_tic or the_bridge or no_bridge: -> DONE }
~ tic_tic = true
~ sound("the-indicator-ticking")
Jean-Marc: What is this? Tic, tic, tic.
* I'm indicating.
  Jean-Marc: To who?
* We're turning.
  Jean-Marc: And you tell them? #shocked
* ...
  Jean-Marc: You tell them where you go? Now everybody knows!
- Jean-Marc: The others, they find out when you turn!
-> DONE

=== on_hard_brake ===
{ the_bridge or no_bridge: -> DONE }
{ once:
  - Jean-Marc: Why do you brake? For who?
  - Jean-Marc: He saw you! He can jump!
}
-> DONE

=== on_bump ===
{ the_bridge or no_bridge: -> DONE }
{ once:
  - Jean-Marc: Ah! Something happened!
}
-> DONE

=== on_crash ===
{ the_bridge or no_bridge: -> DONE }
{ once:
  - Jean-Marc: And nobody gets out? By now we'd be cousins!
}
-> DONE

=== on_near_miss ===
{ the_bridge or no_bridge: -> DONE }
{ once:
  - Jean-Marc: You had this much! You could put a piano!
}
-> DONE

=== on_red_light ===
{ the_bridge or no_bridge: -> DONE }
{ once:
  - Jean-Marc: There! There is a person in there! #happy
}
-> DONE

=== on_speeding ===
{ the_bridge or no_bridge: -> DONE }
{ once:
  - Jean-Marc: Twenty-six! Solange, hold my hand! #happy
}
-> DONE

=== on_airborne ===
{ the_bridge or no_bridge: -> DONE }
{ once:
  - Jean-Marc: What was that? Do this again! #happy
}
-> DONE

=== on_savoy ===
{ the_bridge or no_bridge: -> DONE }
{ once:
  - Jean-Marc: She turns like a chair! #happy
}
-> DONE

=== on_smooth ===
{ the_bridge or no_bridge: -> DONE }
{ once:
  - Jean-Marc: I'm asleep. The car's asleep. Wake the car.
}
-> DONE

=== on_stuck ===
{ the_road or no_bridge: -> DONE }
{ once:
  - Jean-Marc: The pavement is free! Look at it! Nobody's using it!
}
-> DONE

=== on_lost ===
{ the_bridge or no_bridge: -> DONE }
{ once:
  - Jean-Marc: You're lost? Never say. Say, "This is the old town."
}
-> DONE

=== resume ===
{ the_bridge or no_bridge: -> DONE }
{ once:
  - Jean-Marc: In Marseille, this is normal.
}
-> DONE

=== lull ===
{ the_back:
  { once:
    - Jean-Marc: You have space on the left. #whisper
      Solange: Jean-Marc.
    - Solange: There are shops. I never saw the shops.
    - Solange: The hands are good. It's only the foot.
  }
  -> DONE
}
{ the_road or no_bridge or (the_bridge and not stuck()): -> DONE }
{ once:
  - { mph() > 4 and mph() < 22: Jean-Marc: That was a hearse. It passed us. The dead man looked at me. | Jean-Marc: A hearse! Pass him! Twenty euros! He's not in a hurry! }
  - Jean-Marc: Some people, in the taxi, they sit on the floor. It's a choice.
  - Jean-Marc: On the door it says "Olivieri". My side.
}
-> DONE

=== gives_up ===
{ the_bridge or no_bridge:
  Solange: We walk.
- else:
  Jean-Marc: We walk! It's faster! It's much faster!
}
-> DONE
