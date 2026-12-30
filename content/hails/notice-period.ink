# title: Notice period
# about: Malcolm has finally got out of one gym and is off to join another. He still has the biscuits.
# passengers: malcolm
# to: street, station
# when: jan, day
# weight: 3
# keeps: malcolm_gym

// He has come for Kyle. He never says so, and nobody should say it for him.

VAR malcolm_gym = false        // true once he has found Kyle again. In December Kyle finds him a job

Malcolm: I'm joining a gym.
* New year, new you?
  Malcolm: No. I've got used to this one.
* You sound thrilled.
  Malcolm: I've read the terms and conditions. I'm the one who does.
* ...
  Malcolm: That's what Mother said.
- Malcolm: The last one, you can only cancel in January, at Moorgate, with Kyle. #hold
-> with_kyle

=== with_kyle ===
... 25% 40
Malcolm: Nine years I went in with a letter and came out Platinum.
Malcolm: One year I took a solicitor. He joined.
* He knew you'd be back.
  Malcolm: He did. He'd have the kettle on.
* Did you ever use it?
  Malcolm: The gym? #shocked
* ...
  Malcolm: He always asks after Mother's hip. He knows which one.
- ... 60% 75
Malcolm: This year there was a young lady. She pressed a button. Eight seconds.
... 2
Malcolm: I'd brought biscuits. #sad
* So why join another one?
  Malcolm: I've still got the biscuits.
* Did she have one?
  Malcolm: She doesn't eat wheat. Kyle eats wheat.
* ...
  Malcolm: Shortbread. He can't have nuts.
- -> kerb

=== kerb ===
{ shuffle:
  - Kyle: No joining fee, no excuses, no— Malcolm? #outside #shocked
  - Kyle: Free trial, free towel, free— Malcolm? #outside #shocked
}
Malcolm: Hello, Kyle. I've come to cancel.
Kyle: You've got to join first, mate. It's twelve months minimum. #outside #laugh
... 3
Malcolm: Have you got anything longer?
~ malcolm_gym = true
~ leaves("a letter beginning, Dear Kyle, it is with regret")
-> END

=== on_hard_brake ===
Malcolm: I'm used to thirty days' notice.
-> DONE

=== on_savoy ===
{ with_kyle: Malcolm: That's Kyle all over. You go in facing one way. }
-> DONE

=== lull ===
{ with_kyle: Malcolm: He drew me a heart once. It was about cardio. }
-> DONE

=== on_stuck ===
{ once:
  - Malcolm: I think you're meant to put it in writing, if you want to stop.
  - Malcolm: I could do my stretches. There was a leaflet.
}
-> DONE
