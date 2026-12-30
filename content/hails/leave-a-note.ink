# title: Leave a note
# about: Owen decides what streets are called. He has had one sign made that nobody asked for.
# passengers: owen
# to: earnshaw-street
# when: apr, day
# once: yes
# weight: 3

// Earnshaw Street, St Giles, was Arthur Street until 1938. The new sign says so, underneath, in small letters:
// "Formerly Arthur Street". Elsie reads it that night, and Mr Prewitt on the last night of the year.
// Nothing here may hint at either of them. Owen really does think nobody will ever need it.

VAR sign_seen = false         // this ride only: he has told us what the sign is for

~ sound("one-bit-of-bubble-wrap-popping")
Owen: I've got Earnshaw Street with me. Could you take it to Earnshaw Street?
* What, the sign?
  Owen: Yes. Sorry. I do call them by their names.
* Have you nicked that?
  Owen: No, I'm from the council. I'm Street Naming and Numbering.
* ...
  Owen: I'm from the council. Street Naming and Numbering. There's me, and there's Numbering.
- ... 18% 25
Owen: I decide what streets are called. I've had death threats about a cul-de-sac.
* What was wrong with it?
  Owen: It was a Close. They felt they were a Mews.
* What did you call it?
  Owen: I can't say. They've got it in court.
* ...
  Owen: They were beautifully spelt. It was that sort of area.
- ... 40% 35
{ shuffle:
  - Owen: Developers always want a Quarter. I write back, "A quarter of what?"
  - Owen: A man asked for one after his wife. By the time it was built, it was a different wife.
}
~ sign_seen = true
... 58% 35
Owen: This one was Arthur Street, till 1938. The fire brigade kept turning up at the wrong Arthur.
... 3
Owen: So they went to bed in Arthur Street, and in the morning they lived in Earnshaw.
* So you're changing it back?
  Owen: Oh, no. I've had one line put on the bottom. Small.
* Did anybody mind?
  Owen: There's nothing in the file. It just says "abolished".
* ...
  Owen: I've got the file at home. I shouldn't have. I've had one line put on the bottom.
- ... 80% 35
Owen: If you dent a man's car, you leave a note. We had a whole street off them.
-> kerb

=== kerb ===
~ sound("one-bit-of-bubble-wrap-popping")
... 2
Owen: There. "Formerly Arthur Street." Is it too much?
* Who asked for that?
  Owen: Nobody.
* You can hardly read it.
  Owen: No. You'd have to be looking for it.
* ...
  Owen: You're squinting. That's about right, for size.
- ... 2
Owen: Nobody'll ever need it.
... 3
Owen: There's a box on the form. "Reason for new sign."
... 2
Owen: If anyone asks you, it was rust.
~ tip(3, "it was rust")
~ leaves("a sheet of bubble wrap, all popped")
-> END

=== on_hard_brake ===
~ sound("one-bit-of-bubble-wrap-popping")
Owen: Mind Earnshaw!
-> DONE

=== on_bump ===
~ sound("one-bit-of-bubble-wrap-popping")
{ once:
  - Owen: That wasn't the sign. That was my nerves.
}
-> DONE

=== on_lost ===
Owen: No rush. It's waited since 1938.
-> DONE

=== lull ===
{ once:
  - Owen: I went to see one of mine once. They'd put up a hanging basket. I had to sit down.
  - { sign_seen: Owen: I live on Orchard Rise. It's flat, and it's a petrol station. I try not to look up. }
}
-> DONE

=== on_stuck ===
{ once:
  - Owen: If this was a Crescent, we'd have had a letter by now.
  - Owen: Is this one of mine? ...It is. Don't say anything about the apostrophe. #whisper
}
-> DONE
