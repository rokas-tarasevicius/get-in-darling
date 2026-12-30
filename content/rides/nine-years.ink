# title: Nine years
# about: Clifford is taking a corpse flower to the Show. It opens for one day in nine years, and it has picked your cab.
# month: 5
# shift: day
# order: 1
# time: 09:30
# passengers: clifford
# cast: Constable = chelsea-constable
# pickup: victoria
# via: chelsea-hospital
# dropoff: royal-hospital-road
# minutes: 6
# weather: clear
# props: covered-flower
# goal: arrive-by 40 The judges have gone home. The show shuts tonight

// He is not being funny, ever. He answers what he is asked, and it is always the wrong question.
// For the voice: he is in love, and he nearly whispers, so as not to wake her. The month before was Dale, who is loud. Keep them well apart.
// The arrive-by is the wrong goal. He asks you to stop while he is still on the pavement, so the cab is standing, and driving off is what you would have to choose.
// The policeman is outside the Royal Hospital, 250 metres short of the gate. The cab is held there till Clifford is back in.
// The blanket has to be left behind, however it ends: Josh wears it in June. The smell never comes out.

VAR label = "in his pocket"    // this ride only: "her name", "turned over" or "in his pocket"
VAR chatted = false            // this ride only: you talked to a plant
VAR watched = false            // this ride only: you stood still for it
VAR purple = false             // this ride only: he has got as far as the purple

~ sound("a-wheelchair-coming-up-the-ramp")
Clifford: Mind her frill.
... 2
Clifford: The Flower Show, please. She's nine. She's never been out.
* She's tall for nine.
  Clifford: She did five inches on Thursday.
* Is she all right under that blanket?
  Clifford: She likes it dark. She's been in a loft.
* ...
  Clifford: I've done her belt up.
- ... 3
Clifford: She's a plant. I should have led with that.
... 2
Clifford: Amorphophallus titanum. #hold
... 3 #hold
Clifford: I just say "titanum" to my mother.
* What does she do?
  Clifford: Nothing, for nine years. Then she opens, and smells of a dead body. It's for the beetles.
* Has she got an easier name?
  Clifford: Corpse flower. It's only the smell. It's for the beetles.
* ...
  Clifford: You'll have heard "corpse flower". It's only the smell. It's for the beetles.
- Clifford: And it's only for the one day.
-> the_loft

=== the_loft ===
... 7
Clifford: I grew her at home, in Penge. The bulb was the size of a Labrador.
Clifford: I brought it back on the train. I paid the child fare.
... 4
Clifford: She wants thirty degrees, day and night. The gas people thought there was a leak.
Clifford: They sent an engineer round. #hold
... 2 #hold
Clifford: I let myself in.
... 6
Clifford: The Show's kept her a plinth all week, with a card on. "Watch this space."
Clifford: It won a silver medal on Tuesday.
* What, the plinth did?
  Clifford: They said it was very restrained.
* What'll she get, then?
  Clifford: Nothing. The judges have gone home. She was late.
* ...
  Clifford: I was pleased for it.
- -> not_due

=== not_due ===
... 6
~ sound("something-big-unfolding-under-a-blanket")
... 2
Clifford: That's nothing. She's not due. They open about half past three.
* It's half past nine.
  Clifford: Not in Sumatra.
* We've got ages, then.
  Clifford: Half past three in Sumatra. That's... now. #shocked
* ...
  Clifford: Half past three in Sumatra. That's... #shocked
- ... 2
Clifford: I never liked to tell her it was Penge.
Clifford: Could you go a bit faster? Without her noticing?
-> the_label

=== the_label ===
... 8
Clifford: You get to name her, if you grow her. I've had a label engraved.
* What have you called her?
  Clifford: Janet. After my wife.
* Titanum?
  Clifford: Janet. It's my wife's name.
* ...
  Clifford: Janet. For my wife.
- ... 1
* That's lovely.
  Clifford: Is it?
* What does she make of that?
  Clifford: She hasn't said.
* ...
  Clifford: Everybody nods.
- ... 2 #hold
Clifford: She left in year six.
... 5
Clifford: There was a note on the loft hatch. On the landing side.
Clifford: It said Monday. I found it on the Thursday.
* What did it say?
  Clifford: That my tea was in the oven.
* And you've still named it after her?
  Clifford: She's the only Janet I know.
* ...
  Clifford: I'd thought it was quiet.
- ... 4
Clifford: I've left a ticket for her, on the gate.
-> the_smell

=== the_smell ===
... 6
~ sound("something-big-unfolding-under-a-blanket")
... 2
Clifford: Can you smell cabbage? #whisper
* [Open a window.]
  Clifford: Would you mind not? She's never felt a draught.
* That'll be Terry's lunch.
  Clifford: No. That's Janet.
* ...
  Clifford: You can say. She won't mind.
- ... 4
Clifford: It comes in three goes. Cabbage, then drains. #hold
... 5 #hold
Clifford: Drains. #whisper
... 2
Clifford: I've only read about the third one.
... 6
Clifford: Gas doesn't smell of anything, you know. They put it in. So somebody'll notice.
... 5
{ stopped() and near("chelsea-hospital"):
  Clifford: There's a policeman coming over. He's got his sleeve on his nose.
- else:
  Clifford: There's a policeman wants us to stop. He's got his sleeve on his nose.
}
... at chelsea-hospital 300
-> the_constable

=== the_constable ===
Constable: Morning. Don't get up, sir. #outside
~ gets_out("clifford")          // he gets down to explain
~ sound("cab-door")
... 2
Constable: We've had a call about a smell. #outside
... 2
Constable: Is the gentleman all right? #outside #whisper
Clifford: It's a lady. #outside
... 2
Clifford: Janet. I've had her in the loft nine years. #outside #hold
* It's a plant, officer.
  Constable: Let him tell it his own way, driver. #outside
* I only picked them up at Victoria.
  Constable: Nobody's in trouble, driver. #outside
* ... #6s
  ... 2 #hold
- ... 2 #hold
Constable: Thank you for telling me that, sir. #outside
... 2
Constable: I'm just going to have a little look under the blanket. Is that OK with Janet? #outside #scared
~ sound("a-heavy-blanket-lifting")
... 3
Clifford: He's taken his helmet off to her. #outside #whisper
... 2
Clifford: You don't see that now. #outside #whisper #hold
~ sound("somebody-being-sick-in-a-policemans-helmet")
... 4 #hold
Constable: Sorry. Sorry, Janet. #outside #sick
... 2
Clifford: I've got a towel somewhere. Would you talk to her a minute? She's used to it. #outside
... 3
* Nearly there, Janet.
  ~ chatted = true
  ~ sound("something-big-unfolding-under-a-blanket")
* He should have come down on the Monday.
  ~ chatted = true
  ~ sound("one-long-creak-under-a-blanket")
* ... #10s
  ~ sound("something-dripping-under-a-blanket")
- ... 4
Clifford: He says it isn't an offence. He's asked a sergeant. #outside
{ chatted:
  Clifford: What did you say to her? She's started. #outside
- else:
  Clifford: She's started. #outside
}
... 2
Clifford: The one at Kew went in the night. They came in with their coffees, and she'd been. #outside
... 3
Clifford: Would you mind switching everything off? Just for a minute? #outside #hold
~ no_goal("arrive-by")
~ gets_in("clifford")
~ sound("cab-door-shuts")
~ goal("slow 2 Everything off. Look at her")
... pull over 12 #hold
... exactly 5 #hold
{ mph() > 5: -> not_stopping }
-> the_minute

=== the_minute ===
~ sound_on("a-brass-band-a-long-way-off")
~ props("corpse-flower")
~ sound("a-heavy-blanket-lifting")
... exactly 6 #hold
Clifford: There she is. #whisper #hold
... exactly 11 #hold
{ mph() > 5: -> are_we_off }
Clifford: She's a lot more purple than the book. #whisper #cry
~ purple = true
... exactly 9 #hold
{ mph() > 5: -> are_we_off }
Clifford: That'll be the third one. #cry #hold
... exactly 3 #hold
* Are you crying?
  Clifford: It's mostly the sulphur. #cry
* [Give him a tissue.]
  Clifford: You have one. You're worse than me. #cry
* ... #12s
  Clifford: You're very good. The policeman couldn't look. #cry
- ... exactly 7 #hold
{ mph() < 5:
  ~ watched = true
}
~ no_goal("slow")
~ sound_off("a-brass-band-a-long-way-off")
Clifford: Right. We'd better show the others.
-> the_question

=== are_we_off ===             // you had enough before she had
~ sound_off("a-brass-band-a-long-way-off")
~ no_goal("slow")
Clifford: Oh. Are we off?
... 3
-> tell_you

=== not_stopping ===           // he asked, and you drove on
~ no_goal("slow")
Clifford: No. You're right. They'll be waiting for her.
... 3
~ props("corpse-flower")
~ sound("a-heavy-blanket-lifting")
... 3
Clifford: There she is. #whisper #hold
... 2
-> tell_you

=== tell_you ===
Clifford: You can't look, can you? You're driving. I'll tell you.
... 3
{ not purple:
  Clifford: She's purple. The book said red. #cry
  ... 4
}
Clifford: That'll be the third one. #cry #again
* Are you crying?
  Clifford: It's mostly the sulphur. #cry
* [Look anyway.]
  Clifford: Isn't she? #cry
* ...
  Clifford: I can see your eyes in the mirror. It's the sulphur. #cry
- -> the_question

=== the_question ===
... 3
Clifford: I've got the label here. The back's blank. I could put her in back to front.
* Put her name on it.
  ~ label = "her name"
  Clifford: You haven't met her. #scared
* I'd turn it over.
  ~ label = "turned over"
  Clifford: Yes. I've thought that since about year seven.
* ...
  Clifford: The engraver looked at me like that. He did it in italics.
- { time_for(9):
  ... 5
  Clifford: There's another bulb. It's in the airing cupboard. I haven't told anybody.
}
-> arriving

=== arriving ===
Clifford: It's this gate. Where they're all stepping back.
-> kerb

=== kerb ===
{ gives_up: -> he_pushes_her }
~ sound("a-wheelchair-going-down-the-ramp")
... 3
Clifford: There she is. #whisper #again
... 3
Janet: Cliff. #outside #tired
... 2
Janet: What is that smell? #outside
{
- label == "her name":
  Clifford: It's you.
  ... 4
- label == "turned over":
  Clifford: Amorphophallus titanum.
  Janet: I know what it is, Cliff. I lived under it. #outside
  ... 2
  Janet: What's on the back of that? #outside
  ... 4
- else:
  Clifford: I've had a label done. #whisper
  ... 4
}
Janet: Oh, Cliff. #outside
... 4
{ watched:
  ~ tip(10, "looking")
- else:
  ~ tip(4, "letting him tell you")
}
Clifford: I'm sorry about your cab. I'm told you stop noticing it.
Janet: You did. #outside
... 3
Janet: I'm on a meter till eleven. Mind her frill. #outside
~ gets_out("clifford")
~ props("")
~ leaves("one grey blanket. And the smell")
-> END

=== he_pushes_her ===          // you never got them there
~ gets_out("clifford")
~ props("")
~ sound("a-wheelchair-going-down-the-ramp")
... 3
Clifford: They're all stepping back for her. That's very kind of them. #outside
~ leaves("one grey blanket. And the smell")
-> END

// ---- When the drive butts in. Nothing, once the policeman has his hand up.

=== on_bump ===
{ the_constable: -> DONE }
{ once:
  - Clifford: Her frill! #shocked
  - Clifford: She felt that. She doesn't say. #sad
}
-> DONE

=== on_hard_brake ===
{ the_constable: -> DONE }
{ once:
  - Clifford: It's all right. I've got her by the pot. #scared
  - Clifford: That's the furthest she's ever been on her own. #shocked
}
-> DONE

=== on_hard_corner ===
{ the_constable: -> DONE }
{ once:
  - Clifford: She leans towards the window. She thinks it's sun.
}
-> DONE

=== on_crash ===
{ the_constable: -> DONE }
{ once:
  - Clifford: She's gone in. No. No, she's coming back out. #scared
}
-> DONE

=== on_airborne ===
{ the_constable: -> DONE }
{ once:
  - Clifford: I don't think one's flown before.
}
-> DONE

=== on_speeding ===
{ the_constable: -> DONE }
{ not_due:
  Clifford: She noticed. #whisper
}
-> DONE

=== on_smooth ===
{ the_constable: -> DONE }
{ once:
  - Clifford: She's stopped shaking. She shook all the way from Penge.
}
-> DONE

=== on_savoy ===
{ the_constable: -> DONE }
{ once:
  - Clifford: She'll think that was a day. #scared
}
-> DONE

=== on_lost ===
{ the_constable: -> DONE }
{ once:
  - Clifford: Is this the way? I don't mind. She's never seen anything.
}
-> DONE

=== on_stuck ===
{ the_constable: -> DONE }
{ once:
  - Clifford: The traffic's worse at four. They sell it all off, and everybody wants a taxi for a tree.
}
-> DONE

=== on_late ===
{ the_constable: -> DONE }
{ once:
  - Clifford: It's all right. She's used to waiting for me. #tired
}
-> DONE

=== on_street_buckingham_palace_road ===
{ the_constable: -> DONE }
{ once:
  - Clifford: I do the boilers along here. They're all enormous, and nobody's in.
}
-> DONE

=== resume ===
{ the_constable: -> DONE }
{ once:
  - Clifford: She's settled.
  - Clifford: Sorry. Where had I got to?
}
-> DONE

=== lull ===
{ the_question:
  { once:
    - Clifford: Janet was never late. Not her. The first one.
    - Clifford: I had to put "Penge" on the form. She'll see it on the card.
  }
  -> DONE
}
{ the_constable: -> DONE }
{ once:
  - Clifford: You pollinate her with a brush. I've brought the brush. There's nobody to pollinate her with.
  - Clifford: We had to take the roof off to get her out. Next door have been very good about it.
}
-> DONE

=== gives_up ===
{ aboard("clifford"):
  Clifford: I'll push her from here. She's only got the day.
}
{ not the_constable:
  ~ leaves("one grey blanket. And the smell")
}
-> DONE
