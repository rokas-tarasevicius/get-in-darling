# title: In the dry
# about: Half of London is leaking, and Rosa is on her way to one washer.
# passengers: rosa
# to: street
# when: rain

VAR rosa_plumber = false    // from good-with-his-hands: true once she has met the man with the spanner

~ sound("phone-buzzing")
Rosa: Fourteen floods waiting, and I'm off to see a man about a drip.
* Shouldn't you get that?
  Rosa: That's Belgravia. They've got towels.
* Fourteen?
  ~ sound("phone-buzzing")
  ... 2
  Rosa: Fifteen.
* ...
  Rosa: That's Pimlico. They can swim.
- ... 20%
Rosa: He only rings when it's pissing down. There's never anything wrong. #clean He only rings when it's chucking it down. There's never anything wrong.
* He's lonely, love.
  Rosa: He's got two girlfriends and a choir.
* What do you charge him?
  Rosa: Eleven pence. It's a washer. He takes it out himself.
* ...
  Rosa: He takes the washer out himself. Leaves it on a saucer for me.
-
{ rosa_plumber:
  ... 10
  Rosa: That plumber did my sink. I got up at three and redid it. #happy
}
... 45%
{ shuffle:
  - Rosa: Last time there was a note in the U-bend. Laminated. It said, "Warmer."
  - Rosa: Last time he'd run the hot into the toilet. Like sitting on soup.
}
Rosa: Two hours, that took me. He timed it.
... 65%
Rosa: He trained me. I was sixteen. Nobody else would have a girl.
Rosa: He says anyone can do it in the dry.
-> kerb

=== kerb ===
{ not late():
  ~ tip(3, "beating the stopwatch")
}
{ shuffle:                  // so it is not the same puzzle every wet night
  - -> the_letterbox
  - -> the_window
}

=== the_letterbox ===
~ sound("water-splashing-down-some-steps")
... 2
Rosa: There's water coming out of that letterbox. #shocked
* It's only the rain.
  Rosa: Rain doesn't steam.
* ...
  Rosa: There's bubbles in it. He's showing off.
- ... 2
Rosa: How the fuck's he done that? He's on the third floor. #shocked #clean How's he done that? He's on the third floor.
-> against_the_clock

=== the_window ===
Rosa: A duck's just gone past his window. #shocked
* Nice weather for it.
  Rosa: It was yellow.
* ...
  Rosa: It was going up.
- ... 2
Rosa: It was on the inside. He'll have his snorkel on.
-> against_the_clock

=== against_the_clock ===
... 2
Rosa: Time me. #happy
-> END

=== on_bump ===
Rosa: That's not a pothole. That's a drain giving up.
-> DONE

=== on_stuck ===
{ once:
  - Rosa: You'd be quicker by sewer. I've done it. You come up behind Harrods.
  - Rosa: He'll be sat there with his stopwatch.
}
-> DONE
