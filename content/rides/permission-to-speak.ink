# title: Permission to Speak
# about: An old lady has told a guardsman everything for fourteen months, because he isn't allowed to answer. She has stopped coming, and he has the answers ready.
# month: 9
# shift: day
# order: 2
# time: 12:30
# passengers: peake
# pickup: friary-court
# via: westminster-bridge
# dropoff: st-thomas-windows
# vague: She shouts. She's got a hip. She comes in a black cab, Sundays.
# minutes: 7
# props: bearskin
# goal: arrive-by 40 He's off till four, and he's on a charge if anyone sees him
# goal: smooth 0.6 Brake hard and he has to go back to March

// Fast. He has not spoken on duty for fourteen months and he cannot find the tap. A row that ends in a dash runs straight on into the next.
// The dates are on parade voice, at a shout. The answers after them are soft, and meant.
// He is from Stoke, so everybody is "duck", the driver as well. It is a loaded gun: it goes off once, at the kerb.
// Mrs Adler's half is in the-usual-bench, and it matches: she bit the dentist on the ninth of February and apologised; the nephew, the small cake and the tape measure; the curtains; the flat, and he blinked. Twice.
// After the bridge he has said the worst thing he can think of, and he goes back to work. Nobody interrupts him in between.
// The hat comes down over his eyes when he stands up. He has never seen her face, and he keeps his phone in it.
// She has two slippers. The first one misses.
// At the end you hear her half and not his, and he has practised on you, so you know what he is saying. Nobody mentions it.

VAR adler_met = false          // from the-usual-bench: true if she has told you about the bench
VAR lost_place = false         // this ride only: you braked, and he had to go back to March

Peake: Can you strap him in? He can't touch the floor. Is it you brings the old lady? Sundays—
Peake: —only she's not been for three weeks, so I've come out by the bins—
Peake: —and I've not said a word since ten o'clock, so it's all coming at once, sorry, duck.
* Breathe.
  Peake: We're not meant to. It moves the hat.
* Where are we going?
  Peake: That way. She always goes that way. I can hear the cab.
* ...
  Peake: Oh, you're good at that. You're better than me.
- Peake: I'm the one in the yard, at St James's. I'm not allowed to talk.
Peake: Fourteen months, she's come up to the fence and told me everything.
Peake: She's got to shout it. The whole street knows about her hip.
-> what_does_she_look_like

=== what_does_she_look_like ===
* { adler_met } Green hat? Second bench from the pelicans?
  Peake: I don't know, duck! I've never seen her!
* What does she look like?
  Peake: I don't know.
* What's her name?
  Peake: She's never said. She's said everything else.
* ...
  Peake: I can't even tell you what she looks like.
- Peake: It comes down to here. I've only ever seen her shoes. #sad
... 2
Peake: Brown lace-ups. Size four. The left one drags.
-> ring_round

=== ring_round ===
~ sound("ringing-out")
... 2
Terry: Little shoes, loud voice? That's Mrs Adler. Everybody's had Mrs Adler. I'm in bed. #phone #tired
~ sound("phone-hangs-up")
... 1
Peake: She's got a name. #whisper
~ sound("ringing-out")
... 2
Reet: She's gone over on a cushion. She's up at Tommy's. Ask Kofi. And don't you be late for three o'clock. #phone
~ sound("phone-hangs-up")
~ sound("ringing-out")
... 3
Kofi: Mrs Adler. Yes. First floor, at the front. She is in the bed by the— #phone #asleep
... 3 #hold
Peake: By the what?
~ sound("one-man-snoring")
... 2
Peake: By the WHAT? #scared
... 3
Peake: It's all right. I know her shoes.
... 3
Peake: I thought it was me. I sneezed, the last Sunday. It's the only thing I've ever said to her.
-> by_date

=== by_date ===
... 4
Peake: I've got it all ready. It goes by date. Can I do it at you?
* Go on, then.
  Peake: Look straight ahead. That's it. That's what I do.
* What if I answer back?
  Peake: You can't. That's how it works.
* ...
  Peake: Perfect. That's me, that is.
- Peake: July! #shout
... 1
Peake: Yes, ma'am. I am hot in this.
... 3
Peake: It was the first thing she ever asked me.
... 3
Peake: Ninth of February! #shout
Peake: No, ma'am. You should not have apologised to the dentist.
* { adler_met } She asked me about that and all.
  Peake: What did you say? #shocked
  ... 2
  Peake: No. Don't tell me. I've only just got it straight.
* What did she do to him?
  Peake: She bit him. He'd got his whole thumb in there!
* I'd have apologised.
  Peake: Would you? #shocked
  ... 2
  Peake: No. He'd got his whole thumb in there.
* ...
  Peake: I've been awake over that dentist. He'd got his whole thumb in there.
- ... 2
-> the_nephew

=== the_nephew ===
Peake: April! Re the curtains, ma'am! #shout
Peake: Your sister was wrong.
... 3
Peake: Re the nephew, ma'am. It was a small cake. He did not need a tape measure.
... 3
Peake: He's after her flat. She told me what he said it's worth, and I blinked.
* Did they catch you?
  Peake: I got extra drill. Twice. I blinked twice.
* What's it worth?
  Peake: I'm not allowed to say. I'm not even allowed to blink.
* ...
  Peake: Twice. I got extra drill. #whisper
- -> the_sergeant

=== the_sergeant ===
{ progress() > 90: -> the_bridge }
... stopped 15
Peake: Oh, no. That's Sergeant Major Rudge. Don't look. #whisper #scared
* Get down!
  Peake: In this? #whisper
* He's looking right at us.
  Peake: He's looking at the hat. #whisper
* ...
  ... 1
- Peake: ... exactly 7 #hold
~ sound("a-phone-camera-and-somebody-giggling")
Peake: ... exactly 4 #hold
~ sound("two-more-phone-cameras")
Peake: ... exactly 3 #hold
Peake: Has he gone? #whisper
* He's gone. That was a hen party.
  Peake: They're all right. They get bored.
* He walked straight past you.
  Peake: Everybody does.
* ...
  Peake: I can do this all day. #whisper
- ... exactly 3
-> the_bridge

=== the_bridge ===
... near westminster-bridge 45     // nothing he says needs the bridge. In a queue on Whitehall he should not sit on it for a minute and a half
... exactly 2 #hold
-> only_because

=== only_because ===
Peake: What if she only liked it because I couldn't? #hold
* She'll want to know about that dentist.
  Peake: She will. She's been waiting since February. #happy
* You could go and just stand there.
  Peake: I've done that. I'm sick of it. #angry
* ... #12s
  ... 4 #hold
  Peake: Is this what it's like? On that side? #shocked
  ... 3 #hold
  Peake: It's horrible! I've been doing this to her for fourteen months!
- ... exactly 5
-> the_soup

=== the_soup ===
{ time_for(8):
  Peake: May! #shout
  ... 2
  Peake: Barley, ma'am. With the lid on.
  ... 3
  Peake: And the Sunday after.
  ... 5
}
Peake: June! Yes, ma'am! That was a pelican! #shout
... 2 #hold
Peake: It was stood on my foot.
... 78% 40
Peake: I can only see the floor in this, stood up. That's all right, duck. It's the floor I want.
Peake: What's your number? My phone's in the hat.
-> arriving

=== arriving ===
Peake: All them windows. She'll be asleep. She'll be out. Go round again.
-> kerb

=== kerb ===
{ gives_up: -> ran_it }
{
- smooth() and not lost_place:
  Peake: I've got the lot. I've not dropped a day.
  ~ tip(3, "he never dropped a day")
- else:
  Peake: I've lost most of May. It was mainly soup.
}
~ props("")
~ gets_out("peake")
~ sound("very-big-boots-going-up-some-stairs")
... 3
~ sound("phone-buzzing-beside-you")
... 2
Peake: I'm in. I'm on the floor. A nurse has stepped over me. #phone #whisper
... 2
Peake: Slippers. Slippers. That's a commode. #phone #whisper
* Next bed along.
  Peake: Ta, duck. #phone #whisper
* I can see your hat from here.
  Peake: Everyone can see my hat, duck. #phone #whisper
* ... #6s
  Peake: Say something. No. I know. I know. #phone #whisper
- ... 1
Peake: Brown lace-ups! That's a four! #phone #whisper
~ sound("two-boots-coming-together-on-a-hospital-floor")
Peake: Permission to speak, ma'am! #phone #shout
... 2 #hold
Phone: Ooh. Yes, please.
Peake: July! Yes, ma'am! I am hot in this! #phone #shout #hold
~ sound("a-slipper-hitting-a-bedpan")
Adler: Not her! That is Audrey! She says yes to everybody! #phone #shout
* Duck!
  Peake: What, duck? #phone
* She's got another one!
  Peake: Another what? #phone
* ... #6s
  Peake: Who's throwing things? #phone
- ~ sound("a-slipper-hitting-a-bearskin")
... 3 #hold
Peake: It's a left. #phone #whisper
... 2 #hold
Peake: It's worn right down one side. #phone #whisper #hold
... 4 #hold
~ sound("phone-hangs-up")
... 4
Adler: So! It speaks! #outside #shout
... 4
Adler: You are? I knew it! I said to my sister, that boy is hot! #outside #shout
... 4
Adler: No! I should not! He had his whole thumb in there! #outside #shout
... 4
~ sound("a-first-floor-window-going-up")
~ tip(8, "it's on her card")
Adler: Driver! Put it on my card! If they ask, I was in it! #outside #shout
Adler: And don't wait! We are only in February! #outside #shout
~ mess(1)
~ leaves("half a Twix, out of a hat")
-> END

=== ran_it ===                     // only if he has had enough of you, wherever that is
~ props("")
~ gets_out("peake")
~ sound("very-big-boots-running-away")
... 12
~ sound("phone-buzzing-beside-you")
... 2
Peake: Eleven minutes! In the hat! #phone
~ sound("a-slipper-hitting-a-bearskin")
... 3 #hold
Adler: Driver? It speaks. #phone
... 4
Adler: Don't wait. We are only in February. #phone
~ leaves("half a Twix, out of a hat")
-> END

// ---- When the drive butts in. Between the nephew and the bridge, a hard brake sends him back to March.
// From his question on the bridge until he starts again, nobody makes small talk.

=== on_hard_brake ===
{ aboard("peake"):
  {
  - only_because:
    { once:
      - Peake: Steady! That was nearly the soup.
    }
  - the_nephew:
    ~ lost_place = true
    { once:
      - Peake: I've lost my place! I'll have to go from March! Happy birthday, ma'am! #scared #shout
      - Peake: March! Happy birthday, ma'am! #shout
        Peake: She'd told the whole street. A coach party sang.
      - Peake: March! That's three times I've wished her happy birthday!
    }
  - else:
    { once:
      - Peake: Mind his head!
    }
  }
}
-> DONE

=== on_bump ===
{ aboard("peake"):
  { once:
    - Peake: He's all right. He's only a bear.
    - Peake: He's moulting. That's you, that is.
  }
}
-> DONE

=== on_crash ===
{ aboard("peake"):
  { once:
    - Peake: Is he all right? Is he dented? They cost more than me! #scared
  }
}
-> DONE

=== on_red_light ===
{ aboard("peake"):
  { once:
    - Peake: I know red, duck. I stand in it.
  }
}
-> DONE

=== on_savoy ===
{ aboard("peake"):
  { once:
    - Peake: About turn! #shout
      Peake: Sorry, duck.
  }
}
-> DONE

=== on_stuck ===
{ aboard("peake"):
  { once:
    - Peake: If they come up for a photo, don't smile. They stay longer.
  }
}
-> DONE

=== on_late ===
{ aboard("peake"):
  { once:
    - Peake: If I'm late, it's a charge. If I'm seen, it's a charge. If I drop him, I emigrate.
  }
}
-> DONE

=== on_lost ===
{ aboard("peake"):
  { once:
    - Peake: Is this right? I've been in London two years, and I've seen one yard.
  }
}
-> DONE

=== on_smooth ===
{ aboard("peake") and not only_because:
  { once:
    - Peake: You're dead smooth, duck. I've stopped holding him.
  }
}
-> DONE

=== on_near_big_ben ===
{ aboard("peake") and not only_because:
  { once:
    - Peake: When that goes, I'm allowed to walk up and down. She waits for me to come back.
  }
}
-> DONE

=== resume ===
{ aboard("peake"):
  { once:
    - Peake: Right. Sorry. Where was she?
  }
}
-> DONE

=== lull ===
{ aboard("peake"):
  {
  - the_soup:
    { once:
      - Peake: She'll be in slippers! I never thought of slippers! #scared
      - Peake: I'd have tea with that nephew. In the hat. See what he measures then.
    }
  - only_because:
  - by_date:
    { once:
      - Peake: I've missed August! That was Dean. I was on leave. She told him to stand up straight.
      - Peake: There's half a Twix in there, if you want it. He won't mind.
      - Peake: She asked me was I courting. The whole street waited. #scared
      - Peake: A tourist touched my buttons once. She got him with the flask.
    }
  }
}
-> DONE

=== gives_up ===
{ aboard("peake"): Peake: I'll run it, duck. I can do it in twelve minutes. Eleven without the hat. }
-> DONE
