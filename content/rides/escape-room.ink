# title: Escape room
# about: Three hens are chasing the bride's phone, which is in the groom's mother's handbag, which is in your cab.
# month: 5
# shift: night
# order: 1
# time: 20:15
# passengers: nicola, shaz, pat
# pickup: smithfield
# via: turnagain-lane
# dropoff: hopton-street
# minutes: 6
# goal: arrive-by 36 The naked butler is on the clock
# keeps: jess_phone

VAR jess_phone = "not here"    // ends as "yours" (you said you would drive it round all night), "seat" (you said nothing, she left it anyway), "pat" (you would not, so it went in with her)
VAR trousers_on = false        // we got there late

// The dot on Nicola's map is this cab. Jess, the bride, gave Pat her phone and went.
// Craig, the groom, is Pat's son. He rings whenever the dot stops moving.
// Until Turnagain Lane Pat keeps trying to own up and nobody lets her finish. After it, she lies.
// Where Jess went is left open on purpose, for whoever writes her: a veil, a hi-vis, no phone.

Nicola: Shaz, Pat, me. It's still three. #scared
Shaz: She's not going to be in the fucking cab, Nic. We've only just got in it. #clean She's not going to be in the flipping cab, Nic. We've only just got in it.
Nicola: Language. Hopton Street, please, driver. And have you seen a bride?
* Hen night? I had you down as roadworks.
  Nicola: The hi-vis was so nobody got lost. #sad
* I've only just come on, love.
  Nicola: Then you'd remember a bride.
* ...
  Shaz: I'll put that down as a no.
- Nicola: She was with us in the escape room—
Shaz: She escaped.
Nicola: In four minutes! We spent an hour looking for the key!
Pat: I did find the—
Nicola: Not now, Pat. You're groom's side.
... 3
Nicola: I take thirty infants on the Tube. I have never lost one. #sad
Shaz: You lost Alfie. That's how we met, driver. I'm in lost property.
... 3
Nicola: Alfie was fine. There's a naked butler on the clock. I'm ringing her again.
~ sound("handbag-buzzing")
... 2
Pat: That's my hip.
-> the_dot

=== the_dot ===
Nicola: Voicemail. Wait. I've still got her location from Magaluf! #happy
Pat: My Craig's got that as well. He's never off it.
Nicola: Aww.
Pat: Only, Nicola, love, that's not—
Nicola: She's on this road! Pull over where you can! #shout
... at turnagain-lane
~ sound("handbag-buzzing")
Pat: It's when we stop, my hip. It's fine when we're moving.
* That's Turnagain Lane, love. It's a dead end.
  Nicola: Dead end? Then I've got her. #happy
* Maybe she doesn't want finding.
  Nicola: She'd have put her hand up. #shocked
* ...
  Nicola: You two, hold hands till I get back.
- Pat: Nicola, love, wait, I've got—
-> nicola_out

=== nicola_out ===
~ gets_out("nicola")
~ sound("cab-door")
... 6
Pat: Turnagain Lane. Forty-two years in London. Nobody told me there was one.
... 6
-> the_chase

=== the_chase ===
~ sound("ringtone")
Nicola: She's moving! She's heading for the river! #phone #shout
Shaz: So are we.
... 10
Nicola: I think she's in a cab! #phone #tired
Shaz: What colour?
Nicola: Black! #phone #shout
... 4
Shaz: What's in the bag, Pat? #whisper
Pat: Mints.
... 2
Shaz: Are they fuck. #whisper #clean Are they heck.
Pat: Language.
Nicola: Driver! Can you see her? #phone #shout
* Keep running, love. You're gaining on her.
  Nicola: I knew it! #phone #happy
* She's closer than you think.
  Shaz: Driver says run, Nic. Run like the wind.
* ...
  Shaz: Keep running, Nic. You're gaining on her.
- ~ sound("phone-hang-up")
-> the_river

=== the_river ===
... near blackfriars-bridge
{ near("blackfriars-bridge"):
  Pat: See them red pillars? They took the bridge away and nobody told them.
  ... 6
}
Shaz: We had a wedding dress come in off the Northern line. Number in the box, so I rang.
Shaz: She said, "What dress?"
... 2
Pat: What did you say?
Shaz: I said, "My mistake."
... 4
Pat: Mint?
... 10
-> arriving

=== arriving ===
{ late():
  ~ trousers_on = true
  Shaz: Just here, driver. Under the man putting his trousers on. #sad
- else:
  Shaz: Just here, driver. Under the naked man. #laugh
}
-> kerb

=== kerb ===
Shaz: I'll go and hold the butler. Take your time, Pat.
~ gets_out("shaz")
... 5
Pat: I did find the key, you know. It was in the teapot.
~ sound("handbag-buzzing")
... 3
Pat: That's my Craig. He rings when she stops.
Pat: His dad used to check the mileage on my car. With a torch.
... 3
Pat: That's how I got into cabs. #hold
... 1 #hold
Pat: They don't write it down. #hold
... 3
Pat: What time are you on till, love?
* Till six. What phone?
  ~ jess_phone = "yours"
  Pat: Take her somewhere nice. It's her hen night. #hold
  ~ tip(20, "Jess's fare")
* I don't get involved, love.
  ~ jess_phone = "pat"
  ~ sound("handbag-snapping-shut")
  Pat: No. Nobody did. #hold
  ~ tip(1, "not getting involved")
* ... #12s
  ~ jess_phone = "seat"
  Pat: Thank you for letting me finish. #hold
  ~ tip(10, "never said a word")
- { jess_phone != "pat":
  { trousers_on:
    ~ tip(5, "taking your time")
  }
  ~ leaves("a phone with sixty-one missed calls")
  ~ gets_out("pat")
  ... 3                        // it is just you now, standing still
  ~ sound("phone-buzzing-on-the-back-seat")
}
-> END

// ---- When the drive butts in. Once Nicola is on foot, whatever the cab does, the dot does.

=== on_savoy ===
{ the_chase:
  { once:
    - { the_river:
        ~ sound("ringtone")    // Shaz had hung up on her
      }
      Nicola: She's turned round! She's coming back! #phone #shout
  }
}
-> DONE

=== on_hard_brake ===
{ the_chase and not the_river:
  { once:
    - Nicola: She's stopped dead! #phone #shocked
  }
}
{ not nicola_out:
  { once:
    - Nicola: Headcount! #shout
  }
}
-> DONE

=== on_stuck ===
~ sound("handbag-buzzing")     // nobody says a word about it
-> DONE

=== on_bump ===
{ the_dot:
  { once:
    - Pat: Now, that was my hip. #shocked
  }
}
-> DONE

=== resume ===
{ not nicola_out:
  { once:
    - Shaz: Still three.
  }
}
-> DONE

=== lull ===
{ not nicola_out:
  { once:
    - Nicola: I did a risk assessment. I had losing the bride down as unlikely. #sad
  }
}
-> DONE
