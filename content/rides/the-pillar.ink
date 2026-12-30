# title: The Pillar
# about: Two people go back every year to the pillar where they met. You know when they put the pillar up.
# month: 3
# shift: day
# order: 1
# time: 10:10
# passengers: sheila, geoff
# pickup: holborn-viaduct
# via: mercer-street
# dropoff: seven-dials-pillar
# weather: windy
# minutes: 6
# goal: smooth 0.6 There's a flask open
# keeps: potters
# off: potters = "told"

VAR potters = "told"      // "told" or "kept": whether they know, from you, that the pillar went up in 1989

// They met in 1985, by a skip. The pillar went up in 1989. Since then each of them has been there once without the other:
// she went on her own in 1990, and he went on his own in 1991. Andrew was born in November 1990. Nobody ever says it.
// Every word they say is true, and neither of them is losing anything. Do not play them as muddled.
// Geoff is not a mild man. He is proud of that pillar, and the step, and the date, and he is showing you round them.
// The duet is held together on purpose, and so is the silence. Nothing on the road gets to join in.

~ potters = "kept"
Sheila: Seven Dials, please. We're having our lunch.
* It's ten past ten.
  Geoff: We like to get the step.
* What's at Seven Dials?
  Sheila: A step.
* ...
  Geoff: I know. It's ten past ten. She likes to get the step.
- Sheila: It's where we met. By the pillar. Fifth of March.
Geoff: Eighty-five. It was a Tuesday.
Sheila: We go every year. We've only missed two.
Geoff: I missed one and she missed one.
~ sound("a-flask-being-unscrewed")
... 4
Geoff: There was a station up here. I had the box at Blackfriars.
Sheila: Nobody wants the box, Geoff. Would you like to hear how we met? It's quite short.
* Is it romantic?
  Geoff: It's mainly about a toggle.
* Go on, then.
  Geoff: It used to be shorter.
* ...
  Geoff: That's what the last one said.
- -> how_we_met

=== how_we_met ===
Sheila: I'd come up on the train for a toggle. #hold
Geoff: For her duffle. #hold
Sheila: And he came over, and he said— #hold
Geoff: "You look lost." #hold
Sheila: And I said— #hold
Geoff: "I'm not." #hold
Sheila: And that was that. #happy
... 4
Sheila: Then he gave me half his sandwich. #hold
Geoff: Egg. #hold
Sheila: Ham.
... 3
Sheila: He'd been leaning on that pillar. He'd got a lovely moustache. #hold
Geoff: I've never had a moustache, Sheila. #hold
Sheila: You did then. #hold
Geoff: I've not got the lip for it. #hold
Sheila: It was gone by the wedding. I never liked to say.
... 5
Geoff: And she turns round. In that red coat. #hold
Sheila: I've never had a red coat. #hold
Geoff: You looked like a letter box. #hold
Sheila: It was the duffle, Geoff. It was navy. I'd come up for the toggle. #hold
... 3 #hold
Geoff: All right, love. #hold
Sheila: All right, Geoff.
... 5
Sheila: Look, Geoff. A pigeon. #hold
... 2 #hold
Sheila: He's going. He left the grill on, Tuesday. #whisper
* He seems all right to me.
  Sheila: That's how it starts. #whisper
* Sure it wasn't you?
  Sheila: I don't grill. #whisper
* ...
  Sheila: Don't let on. #whisper
- ... 6
-> very_good

=== very_good ===
Sheila: What did we have last night, Geoff? #hold
Geoff: Fish. What's today, Sheila? #hold
Sheila: Friday. Which year did you miss? #hold
Geoff: Ninety. I was on a course, in Crewe. Which year did you miss? #hold
Sheila: Ninety-one. I'd just had Andrew. #hold
... 3 #hold
Geoff: Very good. #hold
Sheila: Very good.
... 6
Geoff: Look, Sheila. Another pigeon. #hold
... 2 #hold
Geoff: She's going. She left the grill on, Tuesday. #whisper
... 6
Sheila: The driver'll know that pillar.
Geoff: They have to learn it.
Sheila: He could have been leaning on it, couldn't he? In eighty-five?
* That pillar only went up in 1989.
  ~ potters = "told"
  -> eighty_nine
* It's always been there, that pillar.
  Sheila: There you are, Geoff.
* ... #12s
  Sheila: That's a yes, Geoff.
- -> showing_off

// ---- You kept it to yourself. They have never been so happy.

=== showing_off ===
... 5
Sheila: You put on that accent. #happy #hold
Geoff: What accent? #hold
Sheila: The Italian. You kept it up till four o'clock. #hold
... 3 #hold
Geoff: I must have been showing off.
... 5
Geoff: Buongiorno, signora. #hold
... 2 #hold
Sheila: It was better than that.
... 8
Geoff: You told me you were a widow. #hold
... 3 #hold
Sheila: Did I? #hold
Geoff: I thought, she's bearing up.
* What did he die of, the husband?
  Geoff: I didn't like to ask.
* [Cough.]
  Geoff: You want to get that seen to.
* ...
  Sheila: The driver's gone a funny colour.
- ... 8
Sheila: I didn't get home till eleven. #hold
Geoff: I put you on the twenty past five. #hold
... 3 #hold
Geoff: They'd have held you at Nunhead.
-> the_step

// ---- You said it. Nobody is going to say anything else.

=== eighty_nine ===
Geoff: No. We met in eighty-five. #hold
... 3 #hold
Geoff: There was a skip there, in eighty-five. #hold
Sheila: You were leaning on the skip. #hold
Geoff: I was. #hold
... 5 #hold
Geoff: You couldn't be thinking of some other pillar?
* There was one before. They took it down in 1773.
  Sheila: That's no good to us.
* It says so on the side.
  Sheila: We've always had our backs to it.
* ...
  Geoff: No.
- ... 5 #hold
Geoff: I was in Crewe in ninety. #hold
... 4 #hold
Sheila: I was indoors in ninety-one. #hold
... 5 #hold
Geoff: You never said they'd put one up. #hold
... 2 #hold
Sheila: Nor did you. #hold
... 12 #hold
* I might be wrong.
  Geoff: You're not, though.
* Nice day for it.
  Sheila: It is.
  Geoff: It is.
* ... #10s
- -> egg_or_ham

=== egg_or_ham ===
... 10
Sheila: Egg or ham? #hold
Geoff: Egg. #hold
Sheila: Lovely.
... 4
{ on_road("Great Queen Street"):
  Sheila: That's the Freemasons. They don't tell their wives a thing. #hold
  ... 2 #hold
  Geoff: No.
}
... 5
Sheila: Was it a nice coat? #hold
... 3 #hold
Geoff: It had a hood. #hold
... 6 #hold
Geoff: Did it tickle? #hold
... 3 #hold
Sheila: I'd had two Camparis.
{ time_for(18):
  ... 10
  Geoff: Are you warm enough, Sheila?
  Sheila: I'm fine, thank you, Geoff. Are you?
  Geoff: I'm fine.
}
-> the_step

// ---- One of them gets out to bag the step, and it isn't the one you'd think.

=== the_step ===
... 12
{ potters == "told":
  Sheila: Let me out at the corner, driver. I'll go on and bag the step. #hold
  Geoff: I bag the step. #hold
  Sheila: I know you do, Geoff.
- else:
  Geoff: Let me out at the corner, driver. I'll go on and bag the step.
  Sheila: He runs. He's sixty-six.
}
... at mercer-street 180
{ gives_up: -> arriving }
{ not stopped():
  ... stopped 60           // stuck in a queue for three minutes: hop out here, then
}
{ potters == "told":
  ~ gets_out("sheila")
  ~ sound("cab-door-shuts")
  -> that_side
- else:
  Geoff: You settle up. I'll take the lunch.
  ~ gets_out("geoff")
  ~ sound("cab-door-shuts")
  -> the_plinth
}

=== the_plinth ===
... 3
Sheila: Go by nice and slow. I like him to see me coming. #happy
... last 14 60                // beside the stone
Sheila: I've never read that. We always sit with our backs to it. #hold
... 3 #hold
Sheila: "And rebuilt 1989." #hold
Sheila: ... 5 #shocked #hold
Sheila: Our Andrew's got a moustache. #hold
* How old's Andrew?
  Sheila: Thirty-six.
* Lots of people have got a moustache.
  Sheila: He's had it since he was fourteen.
* ...
  Sheila: He's coming Sunday. It's Mother's Day.
- Geoff: Egg or ham? #outside #shout #hold
Sheila: Egg! #shout #hold
... 1 #hold
Sheila: Drive. #whisper #hold
... exactly 7 #hold
{ not stopped():
  Geoff: That was it! That was the pillar! #outside #shout #hold
}
... exactly 7 #hold
{ stopped():
  Sheila: No. You're right. He's got the flask.
- else:
  Sheila: No. Stop. He's got the flask.
}
~ reroute("here")
... stopped 30
-> arriving

=== that_side ===
... 4
Geoff: Go round, would you? I'd like a look at it.
... last 14 60                // beside the stone
Geoff: "And rebuilt 1989." #hold
... 6 #hold
Geoff: Our Andrew's got a moustache. #hold
* How old's Andrew?
  Geoff: Thirty-six. Twenty-sixth of November. It was a Monday.
* Does it suit him?
  Geoff: It does. I've always said.
* ...
  Geoff: I gave him a comb for it.
- ... 4 #hold
Sheila: This side or that side? #outside #shout #hold
Geoff: That side! #shout
... 4
Geoff: She'll want her tea. I've got the flask.
-> arriving

=== arriving ===
{ potters == "told":
  Geoff: Anywhere here. This is my side.
- else:
  Sheila: Here. Before he sees which way I came.
}
-> kerb

=== kerb ===
{ smooth():
  ~ tip(3, "not a drop out of the flask")
}
~ mess(1)
~ leaves("one navy toggle")
{ aboard("sheila") and aboard("geoff"): -> standing_up }
{ potters == "told":
  -> kerb_geoff
- else:
  -> kerb_sheila
}

=== kerb_sheila ===
Sheila: What colour have I gone?
* A bit pink.
  Sheila: I'll say it's the wind.
* You look lovely.
  Sheila: Don't you start.
* ...
  Sheila: I'll say it's the wind.
- ... 5
Sheila: I have never owned a red coat. #hold
... 3
~ tip(6, "letting me read it myself")
~ gets_out("sheila")
~ sound("cab-door-slams")
Sheila: Geoff! #outside #shout #angry
Geoff: Ham? #outside #shout #happy
... 3
Sheila: Egg! #outside #shout
-> END

=== kerb_geoff ===
Geoff: He's very good on dates, our Andrew.
* He'll get that from you.
  ~ tip(4, "very good on dates")
  Geoff: He does. #happy
* ... #10s
  ~ tip(2, "knowing your pillars")
  Geoff: Never forgets one. #sad
- ... 3
~ gets_out("geoff")
~ sound("cab-door-shuts")
Geoff: Sheila! Pass your cup round! #outside #shout
Sheila: Which way? #outside #shout
Geoff: It's a pillar, Sheila! #outside #shout
-> END

=== standing_up ===           // they have had enough of the traffic, and nobody has got to any pillar
~ gets_out("sheila")
~ gets_out("geoff")
~ sound("cab-door-shuts")
Geoff: Somebody'll have our step. #outside
-> END

// ---- When the drive butts in. One of them may be out on the step.
// Nothing at all butts in between "1989" and the two Camparis.

=== on_hard_brake ===
{ aboard("geoff") and aboard("sheila") and not eighty_nine:
  { once:
    - Geoff: That's the flask.
    - Sheila: That's the egg.
  }
}
-> DONE

=== on_bump ===
{ aboard("sheila") and not eighty_nine:
  { once:
    - Sheila: Mind my sandwiches.
  }
}
-> DONE

=== on_crash ===
{ aboard("geoff"):
  { once:
    - Geoff: You're meant to stop before the buffers.
  }
}
-> DONE

=== on_red_light ===
{ aboard("geoff") and not eighty_nine:
  { once:
    - Geoff: You passed that one at danger. #shocked
  }
}
-> DONE

=== on_speeding ===
{ aboard("geoff") and not eighty_nine:
  { once:
    - Geoff: Line speed's twenty, along here.
  }
}
-> DONE

=== on_stuck ===
{ aboard("geoff") and not eighty_nine:
  { once:
    - Geoff: They'll be holding us for something. You never find out what.
    - Geoff: It'll be a signal.
  }
}
-> DONE

=== on_savoy ===
{ aboard("sheila") and not the_step and not eighty_nine:
  { once:
    - Sheila: Ooh. Do that round the pillar.
  }
}
-> DONE

=== resume ===
{ not eighty_nine and not showing_off:
  { once:
    - Geoff: Eighty-five. We were in eighty-five.
    - Sheila: Anyway.
  }
}
-> DONE

=== on_smooth ===
{ aboard("geoff") and aboard("sheila") and very_good and not eighty_nine:
  { once:
    - Sheila: Feel that, Geoff. Not a drop.
  }
}
-> DONE

=== lull ===
{
- not the_step:
  -> DONE
- aboard("sheila") and aboard("geoff"):
  { potters == "told":
    { once:
      - Geoff: It's a good step.
        Sheila: It is.
    }
  - else:
    { once:
      - Geoff: You had that little dog with you. #hold
        Sheila: I'm allergic. #hold
        ... 2
        Geoff: You never let on.
    }
  }
- aboard("geoff"):
  { once:
    - Geoff: She'll have put the cushions out. Both of them.
  }
}
-> DONE

=== gives_up ===
{ aboard("geoff") and aboard("sheila"):
  Geoff: We'll walk it. We'll have it stood up.
  Sheila: You can't have egg stood up, Geoff.
}
-> DONE
