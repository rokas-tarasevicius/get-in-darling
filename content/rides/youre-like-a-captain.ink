# title: You're like a captain
# about: Two people who met two hours ago would like to see all of London and be married by you, in that order.
# month: 2
# shift: night
# order: 3
# time: 03:30
# passengers: jonty, bex
# pickup: charterhouse-street
# dropoff: waterloo-bridge
# minutes: 6
# weather: fog

// They are both off their faces. He is loud with it and she is flat with it, and that is the only difference.
// They have a whole marriage in the back: secrets, the old days, a row, making it up. The row lasts about ten seconds and she means it.
// A captain can only do it at sea. The nearest sea is under Waterloo Bridge.
// At the kerb she is not acting sober, she is frightened. Let her be quick. If you married them there it would count, and she knows it.
// What the driver is given to hold: the night the clocks change, half past one, the middle of Waterloo Bridge.
// He picked it. Why he picked it is a joke that belongs to March (half-past-one), so nobody says it here.
// First names only. Neither of them ever asks for the other's surname or number.

VAR view = "nothing said"      // this ride only: "fog" if you warned them, "promised" if you said they would see it all

Jonty: Your ears are so far apart. #shocked #high #hold
... 3 #hold
Jonty: They've never even MET. #cry
... 2
Bex: Feel the seat.
Jonty: Oh, the SEAT. #happy
* Where to?
  Bex: That's such a good question.
* It's wipe-clean.
  Jonty: So are WE.
* ...
  Bex: Shush. The driver's having a moment. #whisper
- ... 3
Bex: Waterloo Bridge, please. We want to see London.
Jonty: ALL of it.
* It's a bit foggy, you know.
  ~ view = "fog"
  Bex: That's only round the cab.
  Jonty: It's FOLLOWING us. #whisper
* You'll see all of it.
  ~ view = "promised"
  Jonty: That's a PROMISE. #cry
* ...
  Bex: You can, off there. That's where they keep it.
- -> the_heart

=== the_heart ===
... 8
~ sound_on("the-indicator-ticking")
... 4
Jonty: I can hear your HEART. #whisper
Bex: That's not me. That's the driver.
* That's the indicator.
  Jonty: It's so LOYAL. #cry
* [Turn the indicator off.]
  ~ sound_off("the-indicator-ticking")
  ... 2 #hold
  Jonty: It's STOPPED! #scared
  Bex: Bring it back! Quick! #shout
  ~ sound_on("the-indicator-ticking")
  ... 3 #hold
  Jonty: Oh, thank GOD. #cry
* ...
  Bex: It's dead calm, is that. You can tell it's a professional.
- ... 5
~ sound_off("the-indicator-ticking")
-> state_secrets

=== state_secrets ===
... 20%
Jonty: I've got to tell you something. #scared
... 3
Jonty: I'm from Gloucestershire. #whisper
... 4
Bex: It stays in this cab. #whisper
... 3
Jonty: Where are YOU from?
Bex: Hull. #whisper
Jonty: HULL.
... 8
Bex: What do you do?
Jonty: I'm in fencing.
Bex: What, with swords?
Jonty: With WOOD.
... 3
Bex: Wood. #happy
... 5
Jonty: What do YOU do?
Bex: I paint scenery. It's skies, mainly.
... 5
Jonty: Is this one of YOURS? #whisper
Bex: No. I'd have put something in it.
-> nine_hours

=== nine_hours ===
... 42%
Jonty: How long have we been in this cab?
Bex: Nine hours.
* You got in at the lights.
  Jonty: I remember the lights. We were so YOUNG.
* It's been ten minutes.
  Bex: What, each?
* ...
  Bex: Nine hours, and not one cross word.
- ... near st-clement-danes 50
{
- near("st-clement-danes"):
  Jonty: There's a CHURCH in the road. #hold
  Bex: Let it cross.
- been_past("st-clement-danes"):
  Jonty: That was a CHURCH. In the ROAD. #hold
  Bex: We should've let it cross.
}
-> captain

=== captain ===
... 4
Jonty: A ship's got a hull.
Bex: It has.
... 3
Jonty: You're from HULL.
... 3
Jonty: Driver. You're like a CAPTAIN. #shocked
... 2
Bex: They can marry people, captains.
... 4 #hold
Jonty: Do US.
* Go on, then. What's her name?
  Jonty: Oh, my God. I never ASKED. #shocked
* I'd have to see some paperwork.
  Jonty: I've got a cloakroom ticket.
  Bex: It's got a number on. It's not got a name on.
* ...
  Bex: Nobody's objected.
- Jonty: What's your NAME? #hold
-> the_row

=== the_row ===
... 2 #hold
Bex: Nine hours, and he's only just asked. #hold
... 5 #hold
Jonty: She's looking out of the WINDOW. #whisper #scared
* Say you're sorry.
  Jonty: I'm so SORRY. What did I DO? #cry
* There's nothing out there to look at.
  Jonty: That's how BAD it is. #whisper
* ... #6s
  Jonty: And the captain's not SPEAKING to me. #whisper
- ... 4 #hold
Bex: Bex. #hold
... 2 #hold
Jonty: BEX. #shocked #hold
... 3
Jonty: Was that a ROW? #whisper
Bex: I think it was.
Jonty: We got THROUGH it. #cry
... 2
Bex: What's yours?
Jonty: I want to say Jonty.
-> the_thing

=== the_thing ===
... 3 #hold
Jonty: Bex? Do you do the thing? #hold
... 5 #hold
Bex: Go on, then. #whisper #hold
Jonty: I do the thing. I do the whole THING. #cry #hold
... 2 #hold
* That's you married, then.
  Bex: Is that it? Our Kelly's took all day.
* [Give them one long one on the horn.]
  ~ sound("one-long-one-on-a-taxi-horn")
  ... 3
  Jonty: We're LAUNCHED. #cry
* ...
  Bex: Don't look. The captain's filled up. #whisper
- ... 3
Bex: It won't count, mind. It's got to be at sea.
Jonty: Is there any SEA? #scared
Bex: There's a bit, under the bridge.
-> hearts

=== hearts ===
... 80% 60
Jonty: Is this the SEA? #whisper
Bex: It's a bus lane. #whisper
... 88% 40
~ sound_on("the-indicator-ticking")
... 5
Bex: I can hear your heart. #whisper #hold
Jonty: That's not me. That's the DRIVER. #whisper #hold
... 7 #hold
~ sound_off("the-indicator-ticking")
-> arriving

=== arriving ===
Bex: Right in the middle, please. Where you get all of it.
-> kerb

=== kerb ===
~ gets_out("jonty")
~ gets_out("bex")
~ sound("cab-door")
... 3
Jonty: Where is it? #outside
... 2
{ view == "fog": Jonty: It FOLLOWED us. #outside #scared }
{ view == "promised": Jonty: The CAPTAIN said ALL of it. #outside }
... 3
Jonty: They've TAKEN it. #outside #cry
Bex: They've not taken it. That's the undercoat. #outside
... 3
Jonty: YOU stayed. #outside #cry
Bex: That's a lamp post. He'll be a minute. #outside
... 3
Bex: Right. Listen. Don't marry us. #outside
* { not gives_up } We're over water. It'd count.
  Bex: I know it would. Why d'you think I'm being quick? #outside #scared
* { gives_up } We're nowhere near the sea.
  Bex: Good. Keep it that way. #outside #scared
* I'd got a speech ready.
  Bex: Well, hang on to it. #outside
* ...
  Bex: I'm not saying never. I'd just like to be there. #outside
- ... 3
Bex: We'll have lost this by Tuesday. So he's picked a night. #outside
Bex: The night the clocks change. Half past one. Waterloo Bridge, in the middle. #outside
Bex: You've got to hold it for us. We haven't got the brains. #outside
* Why don't you just swap numbers?
  Bex: Because then one of us has to ring. #outside #scared
* You don't sound that far gone.
  Bex: I'm off my tits. I'm just from Hull. #outside #clean I'm off my face. I'm just from Hull.
* ... #10s
  Bex: I know. I could just give him my number. #outside #scared
- ... 3
Bex: He cried at your ears. #outside
... 4
Bex: Say it back. #outside
* The night the clocks change. Half past one. The bridge.
  Bex: And again. #outside
  * * The night the clocks change. Half past one. The bridge.
    Bex: Right. #outside
  * * ...
    Bex: You're doing it in your head. I can see you. #outside
  - -
* [Nod.]
  Bex: That counts, that. You can't un-nod. #outside
* ...
  Bex: No. You're right. Don't say it out loud. #outside #whisper
- ~ tip(10, "holding on to something")
... 2
Bex: We'll get the night bus. He'll want to marry that. #outside
... 2
Bex: Come on, you. Put it down. It's got work in the morning. #outside
... 6
Jonty: Say your name again. #outside
Bex: Bex. #outside #again
... 2
Jonty: BEX. #outside #happy #again
... 4
Bex: Say yours. #outside
... 2
Jonty: I want to say Jonty. #outside #again
~ leaves("a cloakroom ticket. Somebody's coat is still in there")
-> END

// ---- When the drive butts in. Until she has said her name it is a cab. After that it is a ship.

=== on_bump ===
{
- the_thing:
  { once:
    - Jonty: WAVES! #happy
  }
- the_row:
- else:
  { once:
    - Jonty: The road just said HELLO.
    - Bex: I felt that in my teeth. Do another.
  }
}
-> DONE

=== on_hard_brake ===
{ not the_row or the_thing:
  { once:
    - Bex: Everything's stopped. #whisper
      Jonty: EVERYTHING? #whisper
    - Jonty: We're so good at STOPPING.
  }
}
-> DONE

=== on_hard_corner ===
{
- the_thing:
  { once:
    - Jonty: Which way's PORT?
      Bex: It's whichever way you've just gone.
  }
- the_row:
- else:
  { once:
    - Jonty: We're LEANING.
      Bex: Lean with it.
  }
}
-> DONE

=== on_crash ===
{
- the_thing:
  { once:
    - Jonty: LAND! #happy
  }
- else:
  { once:
    - Jonty: We HUGGED something.
  }
}
-> DONE

=== on_airborne ===
{ not the_row or the_thing:
  { once:
    - Jonty: We went UP. #happy
      Bex: You've only to ask.
  }
}
-> DONE

=== on_red_light ===
{ not captain:
  { once:
    - Jonty: That was TELLING us something.
      Bex: It'll tell the next one.
  }
}
-> DONE

=== on_savoy ===
{ not the_row or the_thing:
  { once:
    - Jonty: Have we FINISHED London? #scared
      Bex: No. It's just showing us the other side.
  }
}
-> DONE

=== on_stuck ===
{ not the_row or the_thing:
  { once:
    - Jonty: They've all come to SEE us. #cry
  }
}
-> DONE

=== on_lost ===
{ not the_row or the_thing:
  { once:
    - Bex: I've no idea where we are. It's dead good.
  }
}
-> DONE

=== on_street_fleet_street ===
{ state_secrets and not captain:
  { once:
    - Jonty: It says FLEET Street.
      Bex: That'll be for the ships.
  }
}
-> DONE

=== resume ===
{ not the_row:
  { once:
    - Bex: What was I saying?
      Jonty: EVERYTHING.
  }
}
-> DONE

=== lull ===
{
- the_thing:
  { once:
    - Jonty: Are you still BEX? #whisper
      Bex: As far as I know. #whisper
  }
- captain:                      // he is getting married. Leave him be
- else:
  { once:
    - Jonty: Can we go up a bit? Only over the buses.
    - Jonty: The meter's going UP.
      Bex: Good for it.
    - Bex: I'm having this door handle at home.
  }
}
-> DONE

=== gives_up ===
Bex: This'll be it.
Jonty: I KNEW it was.
-> DONE
