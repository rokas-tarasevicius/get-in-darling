# title: Pace notes
# about: Siân is a rally co-driver. She cannot sit in a car and say nothing.
# passengers: sian
# from: street, station
# to: street, station
# when: late
# keeps: sian_met

// Rapid, level, no expression at all, all the way to the last line and through it.
// Six is nearly straight, one is nearly back where you started. "Don't cut" is the corner. "Flat" is your foot.
// Nobody says why she is talking to the man on the pavement. You can hear his stick.

VAR sian_met = false     // you have driven her home before. The end is different after the first time

{ sian_met: Sian: You again. You braked for a pigeon. Belts. Doors. Go. | Sian: Belts. Doors. Three, two, one, go. }
* Go where?
  Sian: Straight, two hundred. Over drain.
* Is somebody after you?
  Sian: No. You're down four seconds, though.
* ...
  Sian: You're meant to be moving.
- Sian: I read the road out for a rally driver. I can't turn it off. Just drive.
... 22% 30
Sian: Straight, three hundred. Flat.
... 2
Sian: That's not flat. Flat, you coward.
... 45% 40
{ shuffle:
  - Sian: I did my nan's hearse. Left three, long, into crem. Vicar said it was a comfort.
  - Sian: I did it in bed once. He said he felt rushed.
  - Sian: I've been put off the 38. I was only telling them what it was doing.
  - Sian: I called a birth once, on the A483. Head, tightens, shoulders, long, baby.
}
* What happens if you stop talking?
  Sian: Trees.
* Does your driver listen?
  Sian: The last one didn't. I said, "Don't cut." He sells conservatories now.
* ...
  Sian: Good. The ones who chat hit sheep.
- -> kerb

=== kerb ===
{
- crashes() > 0:
  Sian: Finish. We've lost a bit of car. That's normal.
- late():
  Sian: Finish. Eleven minutes down. The marshals have gone home.
- not smooth():
  Sian: Finish. Fast, ugly. I've had worse off farmers.
- else:
  Sian: Finish. Clean stage. Bit careful.
}
~ sound("a-white-stick-tapping-along-the-pavement")
... 3
~ gets_out("sian")
{ shuffle:
  - Sian: Kerb, up one. Door right, thirty. #outside
  - Sian: Lamp post left, twenty. Two drunks, tightens. #outside
  - Sian: Scooter, flat out, asleep. Keep right, twenty. #outside
}
* Bin, left, ten!
  ~ tip(6, "bin, left, ten")
  Sian: Bin, left, ten. You're in the wrong seat. #outside
* Can he hear you from there?
  ~ tip(3, "bit careful")
  Sian: They can hear me in Wrexham. #outside
* ...
  ~ tip(3, "bit careful")
  Sian: Bin, left, ten. You saw that. You never said. #outside
- ... 2
Sian: Straight on. Into me. #outside #hold
... 3 #hold
{
- sian_met:
  { shuffle:
    - Sian: Overshot. Go again. #outside
    - Sian: Bit careful. Go again. #outside
  }
- else:
  ~ sian_met = true
  Sian: Flat, you coward. #outside #again
}
-> END

=== on_left ===
{ shuffle once:
  - Sian: Left four, tightens, don't cut. Bus.
  - Sian: Left three, opens. Man with kebab, holds his line.
  - Sian: Left five into zebra. Nobody on it. Somebody on it.
  - Sian: Left two, long, caution, bins.
}
-> DONE

=== on_right ===
{ shuffle once:
  - Sian: Right four over drain.
  - Sian: Right three, late, later. That was it.
  - Sian: Right two, keep in. Hen party, unsighted.
  - Sian: Right five, slippy. That's chips.
}
-> DONE

=== on_stop ===
{ shuffle once:
  - Sian: Stop. Why have we stopped?
  - Sian: Stopped for nothing. In Finland there'd be a moose.
  - Sian: Stopped. Still stopped. You're enjoying this.
}
-> DONE

=== on_smooth ===
Sian: That was tidy. Bus, right, close.
-> DONE

=== on_hard_brake ===
Sian: Brakes work.
-> DONE

=== on_bump ===
{ once:
  - Sian: Jump, maybe.
  - Sian: Drain. I said drain.
}
-> DONE

=== on_airborne ===
Sian: Jump.
-> DONE

=== on_savoy ===
Sian: Hairpin. That's more like it.
-> DONE

=== on_crash ===
Sian: Post, left. That was in the notes.
-> DONE

=== lull ===
{ once:
  - Sian: I did the M4 once. Straight. Straight. Straight. Reading.
  - Sian: I read my sister's wedding. Aisle, long, uphill. Groom, unsighted.
  - Sian: I failed my driving test. The examiner said he was meant to do the talking.
}
-> DONE

=== gives_up ===
Sian: Red flag. Stage cancelled. Out here. He'll come to me.
-> DONE

=== on_stuck ===
{ once:
  - Sian: Stationary. Long. Long. Long.
  - Sian: Is it the gearbox? It's the gearbox or it's a sheep.
}
-> DONE
