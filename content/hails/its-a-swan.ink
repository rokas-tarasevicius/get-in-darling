# title: It's a swan
# about: Faisal is taking four feet of ice to a wedding on the hottest day of the year.
# passengers: faisal
# from: street
# to: hotel
# when: jul, day
# once: yes
# weight: 3
# goal: smooth 0.6 It has a neck
# goal: avoid heat-on Leave the heater alone

// He never admits a thing. Every announcement gets the same pride. The pauses are for looking at it.

VAR october = false     // this ride only: he has told you how long ducks last

Faisal: It's a swan. #smug
* It's dripping, mate.
  Faisal: They're water birds.
* That's beautiful.
  Faisal: Nineteen hours. Chainsaw, then toothbrush. Don't breathe on it.
* ...
  Faisal: You can look. Look quick, though.
- Faisal: It's for a wedding. She wanted a swan because they mate for life.
~ sound_on("something-dripping-in-the-back")
... 28% 35
-> goose

=== goose ===
Faisal: It's a goose.
* It was a swan a minute ago.
  Faisal: I've had another look at it. Goose.
* Do they mate for life?
  Faisal: Geese? Yeah. We're fine with a goose.
* ...
  Faisal: There's nothing wrong with a goose.
- ... 48% 35
{ shuffle:
  - Faisal: I did the Titanic for a cruise company. By the pudding it was the iceberg.
  - Faisal: I did a man's head for his sixtieth. By ten o'clock it was his mother.
  - Faisal: I did a big five-oh for a golden wedding. By the speeches it said thirty. She was thrilled.
}
... 72% 90
-> duck

=== duck ===
Faisal: It's a duck.
* Do ducks mate for life?
  ~ october = true
  Faisal: Till about October.
* That's not a duck, mate.
  Faisal: It's a duck from behind.
* ...
  Faisal: Or it's a swan. Further away.
- { not october:
  ... 3
  Faisal: Ducks are faithful too. Till about October.
}
-> kerb

=== kerb ===
~ sound_off("something-dripping-in-the-back")
{ smooth() and not late(): -> still_a_duck | -> not_a_duck }

=== still_a_duck ===
Faisal: It's still a duck. I've never got here with a duck. #happy
~ tip(8, "still a duck")
~ gets_out("faisal")
... 3
~ sound("a-duck-hitting-the-pavement")
... 3
Faisal: It's a concept. #outside
~ leaves("nine gallons of swan")
-> END

=== not_a_duck ===
* What is it now?
  Faisal: It's a concept.
* It's a wet seat.
  Faisal: It's a swan. It's gone under. They do that.
* ...
  Faisal: ... 3
  Faisal: It's a concept.
- ~ tip(2, "a concept")
~ gets_out("faisal")
... 2
Faisal: Congratulations. Hold your glass out. #outside
~ sound("one-ice-cube-going-into-a-drink")
... 3
Faisal: She says it's perfect. #outside
~ leaves("twelve gallons of swan")
-> END

=== on_hard_brake ===
Faisal: That was the beak.
-> DONE

=== on_bump ===
{ once:
  - Faisal: It doesn't need both wings.
  - Faisal: It doesn't need a wing.
}
-> DONE

=== on_hard_corner ===
Faisal: Neck. Neck. Neck.
-> DONE

=== on_stuck ===
{ once:
  - Faisal: Can we do this in the shade?
  - Faisal: It's fine. It's losing the weight for the wedding.
  - Faisal: Is it coming through to your side yet?
}
-> DONE

=== on_late ===
{ duck:
  { once:
    - Faisal: It's a wren.
  }
}
-> DONE

=== lull ===
{ once:
  - Faisal: The van's got a freezer. The freezer's what's wrong with the van.
  - Faisal: My brother does cakes. He sleeps at night.
  - Faisal: I did a snowman once, for a primary school. I had to tell them something.
}
-> DONE

=== gives_up ===
Faisal: There's a wedding over there, look. That'll do. They're all the same.
-> DONE
