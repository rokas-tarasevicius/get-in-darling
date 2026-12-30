# title: No, After You
# about: Venetia has forty-seven slides about a traffic light, and is showing them to the woman who runs them all.
# month: 1
# shift: day
# order: 2
# time: 11:15
# passengers: venetia, imogen
# pickup: soho-square
# via: st-jamess-square, duke-of-york-street
# dropoff: st-jamess-piccadilly
# minutes: 6
# goal: arrive-by 30 The meeting starts at quarter to twelve, and Venetia is the first item
# satnav: Still on Duke of York Street.

// The player reads Imogen's name over her lines from the start. Venetia says it out loud at slide four and does not look round.
// Imogen never lies. She says true things and hopes.
// Venetia calls the light hers, and has given it a name, and has not noticed that she has. Nobody points it out.
// She does his noise in the first minute. Later the second light makes the same noise, and that is how she knows him. She shouts to him out of the window. The two sounds must be the same sound.
// It is not Derek. It is one from the same batch, on a white pole with a yellow box for a foot. Nobody says so.
// Temporary lights at the two ends of Duke of York Street, both on red, and nobody digging. We come at them from the square, so they are between us and the church. The hall is sixty metres off, past them.
// Slide thirty-one is why this ride is here: the hat, the bollards, ten past two, the flask, the folded cellophane. Nothing may break in on it. Mr Prewitt gets in next.
// The savoy goal arrives with the stand-off, so that it does not give it away.

VAR cover = "nothing"      // this ride only: "lied" for Imogen, or "dropped" her in it. They each remember

Venetia: The church hall on Jermyn Street. This lady's sharing. I've told her.
Imogen: She has.
Venetia: "Traffic Lights: Have Your Say." I'm having mine first. Forty-seven slides.
~ sound("a-laptop-opening")
Venetia: One, Falconberg Mews. Two, Falconberg Mews at night. Three, Falconberg Mews at night, bright green.
Imogen: Why's it green?
Venetia: They shut the street, and they left the light on.
Venetia: It goes green at ten past two in the morning, for nobody. And it beeps.
Imogen: ... 1 #shocked
~ sound("a-lanyard-going-into-a-pocket")
... 2
Venetia: Four. The person responsible. Imogen Sarpong. #hold
... 2 #hold
Imogen: What's she like? #hold
Venetia: Heartless, one imagines. #hold
Imogen: One does.
* I'd know her anywhere.
  Imogen: It's very blurred. #scared
  Venetia: I was behind a bin.
* Nice coat.
  Venetia: It's a very ordinary coat.
  Imogen: It looks like it was in the sale.
* ...
  Imogen: Thank you. #whisper
  Venetia: What for? I haven't finished.
- -> the_noise

=== the_noise ===
Venetia: Five to eight, the pole. Nine is the noise.
Imogen: There's sound?
Venetia: I do the sound.
~ sound("venetia-being-a-traffic-light")
... 4 #hold
Imogen: That's really good. That's the old one, though. They changed it in November.
... 1
Venetia: How on earth would you know?
* I told her. We hear them all day.
  ~ cover = "lied"
  Venetia: You see? The trade's with us.
* Yes, how would you know?
  ~ cover = "dropped"
  Imogen: I'm up a lot at night. #scared
  Venetia: You poor thing. You're one of us.
* ... #10s
  Imogen: I don't sleep.
  Venetia: Nobody does. That's slide ten.
- Venetia: Well, mine still does the old one.
... 4
... 27% 40
-> faster

=== faster ===
Venetia: Eleven to twenty, my bedroom ceiling. It's meant to be white. Twenty-one's a man delivering a sofa. He agreed with me.
Venetia: Twenty-two, my letter. Twenty-three, their reply.
Imogen: What did they say?
Venetia: "Thank you for reaching out."
Imogen: Oh, no. #sad
Venetia: Twenty-four to thirty, bins. Thirty-two—
Imogen: You missed one.
Venetia: Thirty-one's no use. It's got a man in it. #hold
... 2 #hold
Imogen: Can you go back? #hold
-> thirty_one

=== thirty_one ===
... 2 #hold
Venetia: Some old boy in a hat. Ten past two, and he stands there and looks at four bollards. #hold
Imogen: Every night? #hold
Venetia: One only worries when he's late. #hold
... 2 #hold
Imogen: Who's that behind him? #hold
Venetia: Behind whom? #hold
Imogen: The little one. Thirty yards back, with a flask. #hold
... 3 #hold
Venetia: I've had that on my wall for a month. #shocked #hold
Imogen: And what's that on the ledge? #hold
Venetia: Sweet wrappers. He folds them. Perfect little squares, all in a row. #hold
... 1 #hold
Venetia: I haven't the heart to move them. #hold
Imogen: ... 12 #sad
... 62% 75
-> any_questions

=== any_questions ===
Venetia: Thirty-two to forty-six, the same bins, from the other side. Forty-seven's "Any questions?"
... 6
Venetia: What is it you do?
Imogen: Safety. #scared
Venetia: What, other people's?
Imogen: Mostly.
* Are we safe now?
  { smooth():
    Imogen: So far. I've been counting.
  - else:
    Imogen: I've been counting. No.
  }
* You must worry a lot.
  Imogen: It's nearly all worrying. The rest is spreadsheets.
* ...
  Venetia: How dull for you.
- -> stand_off

=== stand_off ===
... at duke-of-york-street 480
{ not near("duke-of-york-street"):       // in a jam as bad as that, they have met somewhere else. She gets out, so the cab has to stand
  Venetia: Stop. Stop the cab.
  ... pull over 40
}
-> those_two

=== those_two ===
Venetia: What in God's name are those two doing?
Imogen: They've met. Each of them's letting the other one go first.
... 1
Imogen: They're both on red. They never did this on the bench.
~ sound("a-traffic-light-clicking-and-staying-red")
... 3
~ sound("the-other-light-making-venetias-noise")
... 3
Venetia: That's the old noise. #shocked
~ sound("a-cab-window-going-down")
... 1
Venetia: Derek! What are you doing up? #shout
... 2
* You going to tell her?
  Imogen: I was going to. Round about slide six. #whisper
* Is he one of yours?
  Imogen: They're all mine. None of them's called Derek. #whisper #tired
* ... #6s
  Imogen: I know. I know. I was going to say at slide four. #whisper
- Imogen: How many residents does he wake up?
... 1
~ sound("cab-door")
~ gets_out("venetia")                    // she gets out sooner than answer. The game holds the cab for 45 seconds after a door, so do not make either half much longer
... 2
Venetia: Residents. #outside
Imogen: Roughly.
... 3
Venetia: There are eleven flats. They're investments. #outside #hold
~ sound("a-hand-patting-a-yellow-battery-box")
... 6 #hold
Venetia: It's me. #outside #hold
... 6 #hold
Venetia: Driver, for God's sake, do something. #outside
* [Creep up to the line, and wave.]
  Imogen: You've waved. Now they're both waiting for you.
* [Sound the horn.]
  ~ sound("a-cab-horn-twice")
  Imogen: They don't mind that. We looked into it.
* ...
  Venetia: Don't you start. #outside
- Venetia: Well, turn round! I'm the first item! #outside
~ gets_in("venetia")                     // the cab is held until she is in, so she gets in last
~ sound("cab-door-shuts")
~ goal("do savoy 1 Turn round on the spot. She's the first item")
... savoy 20
{ did("savoy"):
  Imogen: How did you do that?
  Venetia: Never ask them. They'll tell you.
  ~ sound("two-traffic-lights-going-green-at-once")
  Imogen: They've both gone green. I think you frightened them.
  Venetia: Then do it again! We're facing the wrong way!
- else:
  Venetia: Then go between them. Derek won't say anything. He'll just be hurt.
}
-> arriving

=== arriving ===
{ late():
  Venetia: There, by the railings. They'll have started with dog mess.
- else:
  Venetia: There, by the railings. And I'm before dog mess.
}
-> kerb

=== kerb ===
~ sound("a-lanyard-coming-out-of-a-pocket")
Venetia: ... 4 #shocked
Venetia: I knew I knew that coat.
... 3
Venetia: You let me do all forty-seven.
Imogen: They're very good.
{ cover == "lied": Venetia: And you, driver. "We hear them all day." }
{ cover == "dropped": Imogen: And you, driver. "Yes, how would you know?" }
... 2
Imogen: Could I see thirty-one again?
Venetia: The old boy? I assumed he was one of yours.
Imogen: No.
... 3
Imogen: You might see him before I do. That's my number. My own one.
Imogen: The other one just plays you music.
~ sound("a-card-coming-through-the-hatch")
* What do I say if I do?
  Imogen: Say it's the cab. I'll be up.
* How will I know him?
  Imogen: You knew me.
* ...
  Imogen: Or ring, and don't say anything. I'll know it's you.
- ~ gets_out("imogen")
... 2
Venetia: She'll have seen to you, I expect.
~ tip(-12, "each of them thought the other one had")
~ gets_out("venetia")
... 3
Venetia: I've got "heartless" on slide four. There isn't time to change it. #outside
Imogen: Leave it in. I'll stand next to it. #outside
-> END

// ---- When the drive butts in. Venetia is out in the rain for some of it.

=== on_hard_brake ===
{ aboard("venetia"):
  { once:
    - Venetia: You see? Nobody needed a traffic light for that.
    - Imogen: That was a good stop, actually.
  }
}
-> DONE

=== on_bump ===
{ the_noise and aboard("venetia") and not those_two:
  { once:
    - Venetia: That's put me back to slide one.
  }
}
-> DONE

=== on_crash ===
{ aboard("venetia"):
  { once:
    - Imogen: Is anybody hurt?
      Venetia: That's going in. Forty-eight.
  }
}
-> DONE

=== on_red_light ===
{ once:
  - Imogen: That was red. #whisper
}
-> DONE

=== on_speeding ===
{ once:
  - Imogen: It's a twenty. Sorry. It's just that it's a twenty.
}
-> DONE

=== on_savoy ===
{ aboard("venetia") and not those_two:
  { once:
    - Venetia: I was pointing at something.
  }
}
-> DONE

=== on_stuck ===
{ the_noise and aboard("venetia") and not those_two: Venetia: Good. Nobody can leave. }
-> DONE

=== on_late ===
{ aboard("venetia"): Venetia: I'm the first item, driver. After me it's dog mess. }
-> DONE

=== on_lost ===
Imogen: Is this a short cut? I'm only interested.
-> DONE

=== resume ===
{ aboard("venetia") and not those_two:
  { once:
    - Venetia: Don't look at the road, look at the slide.
  }
}
-> DONE

=== lull ===
{ aboard("venetia") and not those_two:
  { once:
    - Imogen: Is this with the animations on?
    - Venetia: That one's upside down. It's just as damning.
    - Venetia: That sticker's for the Astoria. That's how well I do.
    - Venetia: I've a spare copy, if you'd like to follow at the lights.
  }
}
-> DONE

=== gives_up ===
{ aboard("venetia"):
  Venetia: Let us out. I shall do it on the pavement.
- else:
  Imogen: We'll walk from here. I'll tell her on the way.
}
{ thirty_one and not those_two:
  ~ sound("a-card-coming-through-the-hatch")
  Imogen: If you ever see him, the man in the hat. That's my number. My own one.
}
-> DONE
