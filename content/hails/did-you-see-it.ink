# title: Did you see it?
# about: Mo has been going to Fulham for twenty-nine years and has never seen a goal.
# passengers: mo
# to: pub, station
# when: night, fog
# weight: 2

VAR mo_custard = false      // from global-pressures: true once he has told you about the custard

Mo: This is a taxi, is it? The last one was a family.
* It says so on the roof.
  Mo: Has it got a roof?
* Been anywhere nice?
  Mo: Football. They'd have called it off, only nobody could find the referee.
* ...
  Mo: I'll take that as a yes. What I can see of it.
- ... 15%
Mo: Twenty-nine years I've been going to Fulham. Never seen a goal.
* They must have scored once.
  Mo: So I'm told.
* Not even on the telly?
  Mo: On the telly I'm watching the stewards.
* ...
  Mo: I can see you working it out.
- Mo: I'm a steward. You stand with your back to it and watch faces.
... 3
{ shuffle:
  - Mo: Offside's all in the eyebrows.
  - Mo: There's a woman in row F bites her hat. That's a penalty.
}
... 58%
Mo: Tonight was my last. They gave me a seat, facing the front.
* And you saw a goal?
  Mo: I saw fog.
* Good seat?
  Mo: Halfway line. I couldn't see the halfway line.
* ...
  Mo: And then this came down.
- -> kerb

=== kerb ===
Mo: Eighty-eighth minute, I gave up and turned round. Habit.
Mo: And it came along the stand towards me. Face after face after face.
* What did?
  Mo: The goal.
* Who scored?
  Mo: Couldn't tell you. Row F got it first.
* ...
  Mo: The goal! It went past me like a bus. #happy
- ... 2
Mo: Thirty thousand of us, and I'm the only one facing the right way.
-> END

=== on_hard_brake ===
Mo: There. That's the face. That's hit the post.
-> DONE

=== lull ===
{ mo_custard:
  Mo: The custard's back on, by the way. You can relax.
}
-> DONE

=== on_stuck ===
{ once:
  - Mo: Have we stopped, or has the fog got faster?
  - Mo: You want a man walking in front with a flag. I've got a bib.
}
-> DONE
