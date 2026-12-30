# title: Medical advice
# about: Del has spent the day putting back together people who went down a slope on a tray. All twenty-six of them.
# passengers: del
# to: park
# when: snow
# weight: 2
# keeps: del_tray

VAR del_tray = false        // true once he has gone down the slope himself

Del: Wrists. Twenty-six wrists we've had in today. #tired
* People slipping over?
  Del: Sledging. Grown adults, on tea trays.
* It's the snow.
  Del: The snow's just lying there. It's the tea trays.
* ...
  Del: Tea trays. Since you don't ask.
- ... 20%
{ shuffle:
  - Del: A groom, a best man and a vicar. One tray.
  - Del: I said count back from ten. He said, "Three, two, one, wheee."
  - Del: One fella, arm like a question mark. "Is the tray all right?"
}
... 2
Del: I put the mask on, and they all say it. "It was brilliant."
* They never learn.
  Del: There's nothing to learn. It's a tray.
* Somebody should put a sign up.
  Del: There was a sign. Four of them came down on it.
* ...
  Del: It's not professional to ask how far they got.
- ... 60%
Del: 1987. All of Peckham was out on trays. My mum let me wave.
... 82%
Del: Wood sticks, apparently. You want plastic.
-> kerb

=== kerb ===                // they will have guessed the tray. They will not have guessed whose idea it was
Del: This is it. Going by the wrists, it's the best slope in London.
~ sound("a-canteen-tray-coming-out-of-a-coat")
... 3
* You're not.
  Del: Twenty-six people told me it was brilliant.
* Is that a tray?
  Del: It's got to be back for breakfasts.
* ...
  ~ tip(5, "patient confidentiality")
  Del: If you hear a scream, St Mary's. They know me at St Thomas'. #whisper
- ~ del_tray = true
... 2
Del: Wrist twenty-six was my mum. She's seventy-four.
... 2
Del: She says it's my go. #happy
-> END

=== on_hard_corner ===
~ sound("a-clonk-from-inside-a-coat")
... 1
Del: That's nothing. That's X-rays.
-> DONE

=== on_savoy ===
Del: Wheee. I mean, careful.
-> DONE

=== on_stuck ===
{ once:
  - Del: Don't get out to look. That's how I get them.
  - Del: It's settling on the bonnet. That's a good inch, is that. #happy
}
-> DONE
