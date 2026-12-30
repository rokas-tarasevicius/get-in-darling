# title: Decibels
# about: He runs the loudest sound system at Carnival. She is the council, and at seven tonight she will turn him off. They are married.
# month: 8
# shift: day
# order: 2
# time: 09:35
# passengers: deacon, marcia
# cast: Nigel = nigel-bus-lane
# pickup: gloucester-road
# via: kensington-high-street, kensington-church-street
# dropoff: notting-hill-gate
# minutes: 7
# goal: arrive-by 25 They shut the road at ten
# goal: quiet 85 She writes down the loudest

// Deacon is always a bit too loud and answers a different question. Until the hill it must pass for grandeur, and for haggling.
// Marcia lowers her voice to be heard, and he has not heard it for years. She says the turn in her ordinary voice, a foot from him.
// She does not round. That is said once, over the bins, and nobody mentions it again. The last thing she does is round.
// "Since we did the kitchen" is said twice: he has gone up one a year, and they have not had a row. Do not lean on it.
// The game scores any knock as 85, so 85 is the fair number for the driver. It is also her husband's.
// Nigel says his rule in the same words as in April. This is the first time it has not worked.

VAR hoots = 0       // this ride only: how often you had used the horn when she last mentioned it

~ sound("two-cab-doors-one-after-the-other")
Marcia: Notting Hill Gate, please. They shut it at ten. We're not together.
Deacon: We have a mortgage! #happy
Marcia: Not on Carnival Monday.
* Shall I do you two receipts?
  Marcia: Please. Mine's council.
* What happens on Carnival Monday?
  Marcia: He turns it on. I turn it off.
* ...
  ~ sound("beep")
  Marcia: Thirty-six. Thank you.
- ... 2
Marcia: I'm the noise officer. For the borough.
Deacon: I am the noise. #hold
... 4
Marcia: Loudest sound system at Carnival. Seven o'clock tonight, I walk up to it and pull the plug out.
Deacon: Nineteen ninety-three, she walks up to my sound. She gives me her number. #hold
Marcia: It was a hundred and two.
-> the_talks

=== the_talks ===
... 7
Marcia: What are you running today?
Deacon: I can't discuss that with the council. #hold
Marcia: I'm in your bed, Winston. #hold
Deacon: Not since Friday. #hold
Marcia: It's a conflict of interest. I'm in the spare room till Wednesday.
... 5
Deacon: Driver. Between me and you. #hold
Deacon: TWELVE BOXES A SIDE. AND TWO MORE IN THE VAN. #shout #hold
... 1 #hold
~ sound("pen-on-a-clipboard")
Marcia: Two more in the van.
... 2
Deacon: You told her! #shocked
* I think she heard.
  Deacon: She has people everywhere.
* I never said a word.
  Deacon: I saw your mouth move.
* ...
  Deacon: Look at that. Not even sorry.
- -> the_meter

=== the_meter ===
... 7
~ sound("beep")
Marcia: You're a sixty-three, driver. That's mostly tyres. I'll let you have eighty-five.
* What was the last cab?
  Marcia: Seventy-eight. He had opinions.
* What's my horn?
  Marcia: I'll tell you once.
* ...
  Marcia: Thirty-eight. You're a pleasure.
- { times("horn") > 0:
  Marcia: Your horn's a hundred and four. We've met.
- else:
  Marcia: Your horn's a hundred and four. Don't.
}
~ hoots = times("horn")
... 8
{ times("horn") > hoots:
  Marcia: A hundred and four. I did say.
}
-> the_licence

=== the_licence ===
~ hoots = times("horn")
Marcia: Seven o'clock, Winston.
Deacon: What's that?
Marcia: Seven.
Deacon: Half past.
Marcia: It's the licence.
Deacon: Quarter past. And I give you ninety. #hold
Marcia: You've gone up one a year since we did the kitchen. #hold
Deacon: I've improved! #hold
Marcia: Eighty-five. #hold
Deacon: Eighty-six. And I'll do the bins. #hold
Marcia: I don't round, Winston.
... 2 #hold
Deacon: Eighty-five is a hairdryer! #hold
Marcia: You're eighty-five in my house, Winston, and you're eighty-five on my street. #hold
... 8
-> the_radio

=== the_radio ===
{ times("horn") > hoots:
  Marcia: A hundred and four. I'm only writing it down.
}
~ hoots = times("horn")
~ sound_on("an-old-love-song-low-on-the-cab-radio")
... 6
Deacon: You have a radio, driver? Put it on.
* It is on.
  Deacon: That's not on. That's a rumour. #hold
* [Turn it up.]
  Deacon: Good. Now put it on. #hold
* ...
  Marcia: It's on, Winston. #hold
  Deacon: That? That's a rumour. #hold
- Marcia: ... 3 #sad #hold
Deacon: Turn it off. I have the man here, in a sleeve. Today I let him out.
~ sound_off("an-old-love-song-low-on-the-cab-radio")
{ time_for(12):
  ... 6
  Deacon: I asked her to marry me on the microphone. #hold
  Marcia: Four minutes past seven. I had to write it up.
}
... near kensington-church-street 120
-> the_hill

=== the_hill ===
... 8
~ hoots = times("horn")
~ sound("beep")
Marcia: Forty-four. That's birds.
... 3
Marcia: There's birds, Winston. #hold
... 5 #hold
Marcia: Last year I pulled the plug at seven. #hold
... 2 #hold
Marcia: He danced till ten past. #hold
... 5 #hold
Deacon: What's that?
... 1 #hold
Marcia: I said it's clouding over.
Deacon: It wouldn't dare.
... 3
* Does he know?
  Marcia: I've told him twice.
* [Put the radio back on. Loud.]
  ~ sound("an-old-love-song-loud-on-the-cab-radio")
  Deacon: Now it's on! #happy
  Marcia: Seventy-nine. Leave it.
* ... #10s
  Marcia: I've not written that down anywhere.
- ... 4
Marcia: Half the street joined in. #hold
... 7
Marcia: I go quiet when I'm cross. He thinks we've not had a row since we did the kitchen.
... 10
-> the_top

=== the_top ===
{ times("horn") > hoots:
  Deacon: Now that, I like! #happy
}
Deacon: Driver! What is she telling you?
* She says you're very loud.
  Deacon: Thank you! #happy
* Nothing.
  Deacon: Good. Don't believe it.
* ...
  Deacon: Don't sign anything.
- -> arriving

=== arriving ===
Marcia: Up to the barrier, please. That's Nigel. He'll be looking at his watch.
-> kerb

=== kerb ===
Marcia: Seven o'clock.
Deacon: Five past!
Marcia: Seven.
Deacon: Give me the tripod. You'll hurt your back.
~ gets_out("deacon")
~ sound("cab-door-shuts")
... 2
{ gives_up: -> the_record }
{ clock() < 600:
  Nigel: It's still a road, sir. You can't walk in it till ten. #outside
- else:
  Nigel: That's ten o'clock, sir. Walkers go round by the side. #outside
}
Nigel: If I let you go I've got to let everybody go. #outside #hold
... 2 #hold
~ sound("very-large-shoes-walking-past-a-barrier")
... 3 #hold
Nigel: Sir? #outside
... 3
Nigel: He didn't hear me. #outside
... 1
Marcia: No.
... 3
-> the_record

=== the_record ===
Marcia: He's left the man on your seat, in his sleeve.
... 1
Marcia: Winston. #hold
... 3 #hold
{ winning("quiet"):
  ~ tip(8, "eighty-five, and she meant it")
- else:
  ~ tip(3, "over eighty-five. She's written it down")
}
~ no_goal("quiet")
Marcia: Would you give him your horn, please?
... horn 12
{ did("horn"):
  ... 2 #hold
  Deacon: Yes! What are you running in there? #outside #shout #happy
  ... 2 #hold
  ~ sound("beep")
  ... 1 #hold
  Marcia: A hundred and four. #hold
  ~ sound("pen-on-a-clipboard")
  ... 2 #hold
  Marcia: Eighty-five. #hold
  ... 2 #hold
  Deacon: Again! #outside #shout #happy
  ... horn 5
- else:
  Marcia: No. It's a residential street. You're quite right.
  ... 2
  ~ sound("pen-on-a-clipboard")
  Marcia: Eighty-five. That's tonight's done.
  ... 2
  Marcia: I'll go round the front of him. He likes to see me coming.
}
~ gets_out("marcia")
~ leaves("a packet of council earplugs marked WINSTON, never opened")
-> END

// ---- When the drive butts in. Marcia gives the reading. Deacon enjoys it. Nothing until she has got her meter out, and nothing at all on the hill.

=== on_hard_brake ===
{ not the_meter or (the_hill and not the_top): -> DONE }
{ once:
  - Marcia: Eighty-three. That was brakes.
  - Marcia: Eighty-four. That was me.
}
-> DONE

=== on_hard_corner ===
{ not the_meter or (the_hill and not the_top): -> DONE }
{ once:
  - Marcia: Eighty-four. That was him, landing on me.
}
-> DONE

=== on_bump ===
{ not the_meter or (the_hill and not the_top): -> DONE }
{ once:
  - Marcia: Eighty-five. That's one of our humps. I'll have a word.
  - Deacon: Did you feel that? That's what they pay for.
}
-> DONE

=== on_crash ===
{ not the_meter or (the_hill and not the_top): -> DONE }
{ once:
  - Deacon: Lovely bottom end. #happy
    Marcia: Eighty-five. Just.
}
-> DONE

=== on_airborne ===
{ not the_meter or (the_hill and not the_top): -> DONE }
{ once:
  - Marcia: Forty-one. That was the bit with no road.
}
-> DONE

=== on_near_miss ===
{ not the_meter or (the_hill and not the_top): -> DONE }
{ once:
  - Marcia: Ninety-one. That was Winston. I'm not counting Winston.
}
-> DONE

=== on_savoy ===
{ the_hill and not the_top: -> DONE }
{ once:
  - Deacon: We're going home? She gives up? #happy
}
-> DONE

=== on_smooth ===
{ not the_meter or (the_hill and not the_top): -> DONE }
{ once:
  - Marcia: Fifty-five. I've been in louder libraries. I've closed one.
}
-> DONE

=== on_speeding ===
{ the_hill and not the_top: -> DONE }
{ once:
  - Marcia: That's not my department. That's Brian.
}
-> DONE

=== on_stuck ===
{ not the_meter or (the_hill and not the_top): -> DONE }
{ once:
  - Marcia: Thirty-four. I could live here.
}
-> DONE

=== on_lost ===
{ the_hill and not the_top: -> DONE }
{ once:
  - Marcia: This isn't the way. It's very well insulated, though.
}
-> DONE

=== on_late ===
{ the_hill and not the_top: -> DONE }
{ once:
  - Marcia: They shut it at ten. Nigel does it with his own hands.
}
-> DONE

=== resume ===
{ not the_meter or (the_hill and not the_top): -> DONE }
{ once:
  - Marcia: Back to seventy.
}
-> DONE

=== lull ===
{ the_top:
  { once:
    - Deacon: You feel a good sound in the ribs. If it's only in your ears, that's a telephone.
    - Marcia: Fifty-three. We're nearly there. I can hear generators.
    - Marcia: He tests it in the garden. We've had next door's tortoise back three times.
  }
  -> DONE
}
{ the_hill: -> DONE }
{ once:
  - Marcia: There was a petition about him. He signed it. He thought it was autographs.
  - Deacon: Last year a window came out in Ladbroke Grove. The lady sent me the frame, to sign.
  - Marcia: I did a wedding on Saturday. They had doves. Sixty-six.
}
-> DONE

=== gives_up ===
Marcia: Just here, please. We'll walk. It's quieter.
-> DONE
