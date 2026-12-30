# title: Long service
# about: Nineteen years on the third floor, a carriage clock, and something Malcolm never got round to mentioning.
# passengers: malcolm
# to: station, street
# when: dec, night
# weight: 3

// He never worked there. Every word he says before the kerb is true.

VAR malcolm_gym = false        // from notice-period: true if you took him to find Kyle in January

Malcolm: They've given me a clock.
* Retiring?
  Malcolm: Redundant. There was a speech.
* That's a nice clock.
  Malcolm: It says "For everything." Nobody could be more specific.
* ...
  Malcolm: No. I didn't know what to say either.
- ... 25% 40
Malcolm: Nineteen years on London Wall, third floor. Twenty Christmas parties.
{ shuffle:
  - Malcolm: There was a cake with my face on. Nobody liked to cut it.
  - Malcolm: There was a slideshow. I'm always at the back, holding a plate.
}
Malcolm: Ruth in Payroll can't find my contract. She cried. She's doubled the money.
* What did you do there?
  Malcolm: I read the contracts. Everybody else's.
* You'll find something.
  { malcolm_gym:
    Malcolm: Kyle's offered me something. Cancellations. #happy
  - else:
    Malcolm: I wasn't looking for the last one.
  }
* ...
  Malcolm: I could have told her. It isn't lost.
- ... 60% 75
Malcolm: The chairman did the speech. He told them how well I interviewed.
... 3
Malcolm: They let me keep my pass. It says Linda. #hold
* Who's Linda?
  Malcolm: I never liked to ask.
* ...
  Malcolm: It's never come up.
- -> kerb

=== kerb ===
Malcolm: It was raining. 2007. The door was open, and there was a buffet.
... 3
Malcolm: I went back that Monday for my umbrella. Somebody gave me a desk.
* You never worked there?
  Malcolm: I never missed a day. #shocked
* Did nobody ever ask?
  Malcolm: They asked how I took my tea.
* ...
  ... 2
- ... 2
Malcolm: I kept meaning to say.
~ leaves("a long black umbrella")
-> END

=== on_hard_brake ===
~ sound("a-carriage-clock-chiming")
Malcolm: It does that when it's upset.
-> DONE

=== lull ===
Malcolm: I've signed a lot of cards. I always put "Well done."
-> DONE

=== on_stuck ===
{ once:
  - Malcolm: I never like to ask what the hold-up is. Somebody always seems to know.
  - Malcolm: Well. At least we've got a clock.
}
-> DONE
