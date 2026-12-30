# title: A good turnout
# about: Liam has been to a stranger's funeral, for money, and it has got out of hand.
# passengers: liam
# to: station, pub, street
# when: day
# keeps: liam_lesson

VAR liam_lesson = "none yet"    // ends as "fish" or "trumpet": what he decided the dead man had taught him
VAR liam_clapped = false        // from row-c: he got a bus queue to applaud you
VAR who_booked = false          // this ride only: you asked, so the coffin has already answered

Liam: You haven't got a tissue, have you? I've been at a funeral. #cry
* Were you close?
  Liam: Never met him.
* There's a box by your feet.
  Liam: Ta. They're normally provided.
* ...
  Liam: It's all right. I were working.
- ... 3
Liam: I'm with an agency. Audiences, mostly. Funerals, if it's looking thin.
-> nephew

=== nephew ===
... 25%
{ shuffle:
  - ~ liam_lesson = "fish"
    Liam: I were down as "nephew". So I decided he'd taught me to fish.
  - ~ liam_lesson = "trumpet"
    Liam: I were down as "nephew". So I decided he'd taught me the trumpet.
}
... 1
Liam: By the second hymn I really missed him. #cry
... 65%
Liam: Eleven turned up. I thought, well, that's something. He had people.
... 2
Liam: Then I got talking to the widow. She's with a different agency.
-> the_widow

=== the_widow ===
* What, all of them?
  Liam: Not the vicar. The vicar were real.
* So who booked you?
  ~ who_booked = true
  Liam: That's what I said. She looked at the coffin.
* ...
  Liam: All eleven. The vicar were real.
- -> kerb

=== kerb ===
{ who_booked: Liam: He took the cheap slot, so he could afford eleven. | Liam: He'd booked us himself. Took the cheap slot, so he could afford eleven. }
Liam: On the form he'd put, "Nothing too sad."
... 3
~ leaves("an order of service, with NEPHEW on it in pencil")
{ liam_lesson == "fish": Liam: I've bought a rod. | Liam: I've bought a trumpet. }
* { liam_lesson == "fish" } You don't fish.
* { liam_lesson == "trumpet" } You got neighbours?
* ...
  Liam: I know.
- Liam: It's what he would have wanted.
~ tip(3, "it's what he would have wanted")
-> END

=== on_hard_brake ===
{ nephew: Liam: Steady! We can't do another one till Thursday. #shocked }
-> DONE

=== lull ===
{ nephew and not the_widow:
  { once:
    - { liam_clapped: Liam: Do you still get recognised? Off the back of that bus queue? | Liam: I've a wedding Saturday. I've known her since she were four. }
  }
}
-> DONE

=== on_stuck ===
{ nephew:
  { once:
    - Liam: A fella stopped like this for the hearse. Took his hat off. He weren't even one of ours.
  }
- else:
  { once:
    - Liam: No, you're all right. Give us a minute. #cry
  }
}
-> DONE
