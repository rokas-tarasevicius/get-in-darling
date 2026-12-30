# title: The other case
# about: Mags opened the wrong case in front of a judge, and got through forty minutes on what was in it.
# passengers: mags
# from: station, hotel
# to: street, hotel
# when: feb, night
# once: yes
# keeps: mags_doves

// The night half of the-wrong-case. It is a separate file because a street fare has one set of passengers.
// "In front of a judge" has to sound like a courtroom until she says otherwise.

VAR mags_doves = false     // true once she has told you about the judge and the doves

~ sound("a-dove-cooing-in-a-suitcase")
... 2
Mags: Don't mind the case. It does that.
* Have you got a pigeon in there?
  Mags: Doves. There's two. One of them's shy.
* Shall I put it up front?
  Mags: It's been up my sleeve once tonight. It can stop where it is.
* ...
  Mags: Good. You take instruction.
- ... 15% 15
Mags: I picked up the wrong one at the station. I opened it in front of a judge.
* What, in court?
  Mags: In Pimlico. He was blindfolded.
* What did he say?
  Mags: Nothing. He wasn't allowed.
* ...
  Mags: He was quiet and all. He'd been told.
- Mags: I'd packed a paddle. This had forty silk hankies, a top hat and two doves.
... 2
Mags: He could hear wings.
... 45% 40
Mags: I'm a dominatrix. It's mostly invoicing.
-> the_flags

=== the_flags ===
* So what did you do?
  Mags: Rolled my sleeves up. More hankies.
* Couldn't you send him home?
  Mags: He was home. He'd paid up front.
* ...
  Mags: He'd paid up front. I've got my name to think of.
- Mags: Blindfold off. Forty minutes on his knees, watching me pull the flags of all nations out of a hat.
Mags: I made him name them. He said Chad. It was Romania.
-> kerb

=== kerb ===
Mags: I'm doing his bill. What do I put for the doves?
* Livestock.
  Mags: Livestock, two. Is there VAT on that?
* Extras.
  Mags: He'd only ask what else there is.
* ...
  Mags: No. You're right. Sundries.
- ... 2
Mags: He said it was the most humiliating experience of his life.
~ sound("a-dove-cooing-in-a-suitcase")
... 3
~ mags_doves = true
~ tip(5, "a straight face")
~ leaves("forty silk handkerchiefs, all tied together")
Mags: He's rebooked.
-> END

=== on_hard_brake ===
Mags: Stay! ...Not you. The dove.
-> DONE

=== on_bump ===
~ sound("a-dove-cooing-in-a-suitcase")
-> DONE

=== lull ===
{ the_flags:
  { once:
    - Mags: There's a conjuror somewhere with my case. I do hope it's not a children's party.
    - Mags: You can claim for a cane. You can't claim for a cape. I've had it out with them.
  }
}
-> DONE

=== on_stuck ===
{ once:
  - Mags: Did I say stop? ...Sorry. That's work.
  - Mags: I charge for this. Waiting, per quarter of an hour.
}
-> DONE
