# title: Forty Cabs
# about: Dave goes over Vauxhall Bridge in a biscuit tin, with forty cabs behind him and the woman who divorced him holding the lid.
# month: 9
# shift: day
# order: 3
# time: 15:00
# passengers: jackie
# pickup: arch
# via: albert-embankment
# dropoff: vauxhall-bridge
# minutes: 7
# goal: slow 10 Walking pace, all the way past the green building

// Jackie does not leave gaps, because of what is in them. When she does leave one, leave it alone.
// The light at the bridge goes green, and stays green for all forty. Nobody pressed it, and nobody says who did it.
// By day this is where you find out that he is dead. Reet tells you with a parking instruction.
// The walkie-talkies were for when they turn the phones off. Nobody ever switched theirs on. That is why it is forty cabs.
// "Is there somebody there?" is what he says to Sol in November, and she answers. Same words.
// At walking pace the green building comes along just as they have all said theirs, on the driver's side. The wave has to happen there. The form is for the one-way system after it.
// What he put about squash is Kieran, their boy: he tells you in August. Jackie reads it out like the others and nobody asks.
// Everybody hears about Argos. At the hut tonight Reet asks Jackie what that paper is, and that is what she says.
// Reet does not find out about the form today. The dog is on the button for one line and no more.
// While the form is out, nothing the cab does gets a joke.
// Butter is you. Terry is sitting next to Reet in the second cab, because you have got his.
// Do not play the last line for a laugh. He means it. No sound after it.

VAR dave_told = false          // from the hut in August: you told him to go and get it looked at
VAR crept = false              // this ride only: walking pace, all the way past the green building
VAR form_out = false           // this ride only: she has got it in her hand

Reet: You've got Dave, Butter, so you're at the front. Light on, walking pace. Thirty-nine of us behind. #outside
~ sound("taxi-light-clicking-on")
Jackie: Shift up. Not you, driver. Her.
~ sound("a-dog-sighing")
* Is that Dave?
  Jackie: That's him. It was his tin. He kept his passwords in it.
* How are you doing, Jackie?
  Jackie: Fine. There's egg on this seat.
* ...
  Jackie: I know. It's a biscuit tin.
- Jackie: I've put fresh foil in. So they can't read him.
... 2
Jackie: Friday was only the official version.
Jackie: That's Terry's, in your glove box. Still in its wrapper. You press it to talk, and then you let go.
~ sound("a-walkie-talkie-coming-on")
... 2
{ winning("slow"):
  Reet: Is this on? Terry, is it on? Don't touch it. I'm talking to Butter. #radio
- else:
  Reet: I said walking pace! That's forty cabs, that's not a relay! #radio #shout
  ~ no_goal("slow")
  ~ goal("slow 10 Walking pace. All the way past the green building")
}
... 2
-> forty_of_them

=== forty_of_them ===
Jackie: He bought forty of those. For when they turn the phones off.
Jackie: I found it on the statement. Nine hundred pounds. I thought it was a woman.
* What did he say?
  Jackie: He said, "Keep your voice down."
* And was it?
  Jackie: It was forty walkie-talkies.
* ...
  Jackie: I'd bought a nightie and everything.
- Jackie: I'd have known where I was with a woman.
... 3
Jackie: He gave them out, at Paddington. New ones got theirs with the badge. Nobody ever switched one on.
Jackie: Nine o'clock, every night, before he went out, he'd be in the kitchen with his. "Is there somebody there?" #hold
... 3 #hold
Jackie: And I'd shout, "Only me." #hold
... 5 #hold
Reet: Right. Sound off, so I know they're working. #radio #hold
Cab Three: Three. Here. #radio #hold
Cab Nine: Nine. Here. #radio #hold
Cab Seventeen: Seventeen. Here, Dave. #radio #hold
~ sound("a-lot-of-cabbies-saying-here-one-after-another")
... exactly 8 #hold
Cab Forty: Forty. Sorry. Here. #radio
... 4 #hold
Jackie: He'd go mad. Nobody's used a code name.
-> one_each

=== one_each ===
... 2
{ not winning("slow"):
  Cab Forty: I'm sorry, which way did everybody go? #radio
  { progress() < 42:
    ~ no_goal("slow")
    ~ goal("slow 10 Walking pace, past the green building. Last go")
  }
}
Reet: One each. Keep it clean, and let go of the button after. #radio
Cab Three: He told me pigeons knock off at five. I've watched. #radio #hold
... 1 #hold
Jackie: They do. #hold
Cab Three: They do. #radio
... 3
Cab Nine: He said there's no such place as Belgium. I said, I've been. He said, "Have you, though?" #radio
... 3
Cab Seventeen: He told me my hip was wi-fi. I've had it done. #radio #hold
... 1 #hold
Cab Seventeen: It was my hip. #radio
... 3
Terry: He told me they'd moved Fulham. I went to look. Road closed. #radio
... 3
Cab Forty: Can I do mine after? It's a bit awkward. #radio
-> whoevers_on

// The building twice: from the Embankment, and again, closer, just before the bridge. Anybody who shot past it the first time waves the second.

=== whoevers_on ===
... 40% 100
{ progress() > 48 and progress() < 88: -> at_the_back }
-> his_spies

=== his_spies ===
{ pockets:
  ... 91% 40
}
{ on_road("Albert Embankment") or progress() > 88:
  Jackie: There they are. His spies. He gave them a wave, every time he went past.
- else:
  Jackie: They're by the bridge, his spies. He gave them a wave, every time he went past.
}
Jackie: I said, "Who are you waving at?" He said, "Whoever's on."
* [Wave.]
  Jackie: Bigger. He did it from the shoulder.
* Go on, then, Jackie.
  Jackie: I've got my hands full.
* ... #6s
  Jackie: Go on. They've got you on film already.
- Reet: Right arms, everybody. #radio
~ sound("forty-arms-going-out-of-forty-windows")
{ winning("slow") and progress() < 80:
  ~ crept = true
}
... exactly 9 #hold
Cab Seventeen: Sixth floor. Somebody's pulled the blind up. #radio
... 4 #hold
Jackie: He'd be sick he missed that.
... 3
~ no_goal("slow")
{ crept:
  Reet: That'll do him lovely, Butter. Arms in, everybody. #radio
- else:
  Reet: I said walking pace, Butter. We've lost nine of them. One's in Stockwell. #radio
}
... 4
Jackie: Eleven hundred and forty-eight pounds fifty, all this. Out of the swear jar.
Jackie: Nearly all his.
... 5
{ pockets: -> suitcase }
-> at_the_back

=== at_the_back ===
Cab Forty: Reet? These lights have gone green. There's nobody pressed it. #radio
... 4 #hold
Reet: Don't look at it. #radio
... 3
Cab Forty: It's staying green. It's letting us all through. #radio
... 4 #hold
-> pockets

=== pockets ===
~ form_out = true
Jackie: I divorced him over those radios. I never stopped doing his washing. He'd have boiled it.
Jackie: And you do the pockets first. This was in his good trousers. #hold
~ sound("a-form-being-unfolded")
Jackie: Tommy's. He went, you know. He walked in and asked them to look at his heart.
Jackie: He told me he was in Argos.
* He never said.
  Jackie: He said they'd got no kettles.
* When was this?
  Jackie: The Tuesday. Six days before.
* ...
  Jackie: No. He never told anybody.
- Jackie: That's his writing. "Left arm?" No. "Chest?" No. "Breathless?" No. #hold
Jackie: "Heart trouble in the family?" No. He's put "squash" next to it. #hold
... 4 #hold
Jackie: So they gave him the fourth of October. He's had a text to remind him. #hold
... 3 #hold
* Somebody should have—
  Jackie: Don't you dare. #hold
* I saw him holding that arm.
  Jackie: Don't you dare. #hold
* ... #10s
  Jackie: I can hear you thinking it. Don't you dare. #hold
- Jackie: He did that. #hold
... 6 #hold
{ dave_told:
  Jackie: There's a bit on the back. "Butter said go. Butter's all right." #hold
  ... 5 #hold
}
{ dave_told: Jackie: And underneath he's put, "Don't tell Reet." #hold | Jackie: And on the back he's put, "Don't tell Reet." #hold }
... 1 #hold
Reet: Don't tell Reet what? #radio #hold
... 2 #hold
Jackie: The dog's sat on the button. #whisper
* You're breaking up, Reet.
  Reet: I'm in the cab behind you. #radio
* He owed you two pound, Reet.
  Reet: I know he did. I'd let him off. #radio #sad
* ...
  Reet: I can see the backs of your heads, you know. #radio
- ~ form_out = false
... 1
~ sound("a-dog-being-lifted-off-a-walkie-talkie")
... 6
{ not his_spies: -> his_spies }
-> suitcase

// The man with the suitcase, two ways: in your own mirror, or, if you are already on the bridge, in somebody else's.

=== suitcase ===
{ time_for(30): -> come_on }
-> back_of_the_line

=== come_on ===
Jackie: There's a man there with a suitcase. He's got his arm out.
* [Shake your head at him.]
  Jackie: He's pointing at your light.
* Sorry, sir! We're full!
  Jackie: He can see me. I'm one woman with a tin.
* ...
  Jackie: He thinks you've not seen him.
- Jackie: He's put it down. No. He's seen the next one.
... 5
Jackie: Up it goes.
... 3
-> your_light_on

=== back_of_the_line ===
Cab Nine: There's a bloke here with a suitcase. That's nine of us he's had his arm out for. #radio #hold
... 2 #hold
-> your_light_on

=== your_light_on ===
Cab Nine: I can't, sir. It's a funeral. #radio #hold
Suitcase Man: You've got your light on! #radio #hold
... 6 #hold
Suitcase Man: Oh, come on! #radio
Jackie: ... 2 #laugh
Jackie: He'd have followed that man for a month.
-> the_middle

=== the_middle ===
... near vauxhall-bridge 60
{ stopped() and progress() > 95:
  Jackie: Don't get out. This is the wrong side. He can't see them from here. Can you turn her round? #hold
  ~ goal("do savoy 1 Turn round on the spot, so he can see them")
  ... savoy 14
- else:
  Jackie: The middle, please. No. Hang on. That's the wrong side. He can't see them from there. #hold
  ~ goal("do savoy 1 Turn round on the spot, so he can see them")
  ... savoy 25
}
{ did("savoy"):
  Jackie: That's better. That's his side.
  Cab Three: Are we all doing that? #radio
  Reet: Of course we're all doing it! #radio
- else:
  Jackie: Never mind. I'll walk him over.
  Reet: Well, somebody turn round! #radio
}
~ sound("thirty-nine-cabs-turning-round-on-the-spot-one-after-another")
... exactly 10 #hold
Cab Forty: It's looking right at me now. #radio
-> arriving

=== arriving ===
Jackie: Here. By the lamp.
-> kerb

=== kerb ===
{ gives_up: -> from_here }
Jackie: Hold on to her. She'll only go after him.
~ gets_out("jackie")
~ sound("cab-door")
... 3
~ sound("a-biscuit-tin-lid-not-coming-off")
... 3
Jackie: He's bent it. He never could shut anything properly. #outside
* D'you want a hand?
  Jackie: No. I always did his jars. #outside
* [Look the other way.]
  ... 2
* ...
  ... 2
- ~ sound("a-biscuit-tin-lid-coming-off")
... 3 #hold
Jackie: There you are. You can see them from there. #outside #hold
... exactly 8 #hold
~ sound("one-enormous-bark")
... 5 #hold
Jackie: I don't know what to do with this foil. #outside
... 5
-> only_saying

=== from_here ===                  // only if she has had enough of you, wherever that is
Jackie: We'll walk him from here. He always got off a stop early. In case.
~ gets_out("jackie")
~ sound("four-very-short-legs-going-after-a-biscuit-tin")
... 6
-> only_saying

=== only_saying ===
Cab Forty: Can I do mine now? #radio
... 1
Reet: Go on, then. #radio
Cab Forty: He said to me, "If you ever hear I'm dead, don't believe it." #radio
... 5 #hold
Cab Forty: I'm only saying. #radio
~ no_charge("he'd paid, fifty pence at a time")
~ leaves("a walkie-talkie, switched on")
-> END

// ---- When the drive butts in. Everything you do, thirty-nine cabs do after you. Not while the form is out.

=== on_hard_brake ===
{ forty_of_them and not form_out:
  { once:
    - Jackie: I've got him.
    - Cab Three: Is that a code? #radio
    - Jackie: I've still got him.
  }
}
-> DONE

=== on_bump ===
{ forty_of_them and not form_out:
  { once:
    - Jackie: That was him, not me.
  }
}
-> DONE

=== on_crash ===
{ not form_out:
  { once:
    - Jackie: He'd say that was deliberate.
  }
}
-> DONE

=== on_red_light ===
{ forty_of_them and not form_out:
  { once:
    - Reet: That's forty of us just gone through that! #radio #shocked
  }
}
-> DONE

=== on_speeding ===
{ forty_of_them and not form_out:
  { once:
    - Reet: It's a funeral, Butter! #radio #shout
  }
}
-> DONE

=== on_savoy ===
{ forty_of_them and not form_out and not the_middle:
  { once:
    - Cab Three: Do we all do that? #radio
      Reet: Not yet! Get back in line! #radio #shout
  }
}
-> DONE

=== on_lost ===
{ forty_of_them and not form_out:
  { once:
    - Reet: Where are we going, Butter? Only, I've got thirty-nine cabs in a cul-de-sac. #radio
  }
}
-> DONE

=== on_wrong_way ===
{ forty_of_them and not form_out:
  { once:
    - Cab Nine: This is one way, Butter. There's forty of us going the other. #radio
  }
}
-> DONE

=== on_stuck ===
{ not form_out:
  { once:
    - Jackie: Forty cabs, stuck. He'd want to know who arranged it.
  }
}
-> DONE

=== on_smooth ===
{ not form_out:
  { once:
    - Jackie: You're very good. He always drove like he was being followed.
  }
}
-> DONE

=== resume ===
{ not form_out:
  { once:
    - Jackie: Anyway.
  }
}
-> DONE

=== lull ===
{ not form_out:
  { once:
    - Jackie: He kept a bag packed, by the door, in case. Every couple of months he'd have eaten it.
    - { one_each: Cab Three: Pigeon, on the left. Still on duty. #radio }
    - Jackie: He rang me every Sunday to tell me not to answer the phone.
    - Jackie: That's not a lead she's on. It's garden twine. I've ironed it.
    - Jackie: Father Moy did it lovely, Friday. He said Dave had questions.
  }
}
-> DONE

=== gives_up ===
Jackie: This'll do. He'd say it's where they wanted us to end up.
-> DONE
