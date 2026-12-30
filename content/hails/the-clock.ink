# title: The clock
# about: Win looks after the big clock. She has never held it up for anybody, and she would like you to know that.
# passengers: win
# from: street
# to: big-ben
# when: mar, oct
# weight: 3
# keeps: win_minute

// Meant for the night the clocks go forward and the day after they go back, and true on the other two shifts as well.
// She keeps a watch on each wrist. One is right. The other is where she puts what people save her.
// On New Year's Eve somebody rings her up and asks for a minute. This is why they have the number.
// March and October share their questions, so each line asks which month it is.

VAR win_minute = false     // true if you got her there in good time in March: she has a minute of yours

{
- month() == 10 and day_shift():
  Win: Big Ben. I've left me flask at the top. Three hundred and thirty-four steps. #tired
- month() == 10:
  Win: Big Ben, quick as you like. I've to put the clock back.
- day_shift():
  Win: Big Ben, quick as you like. I've to wind it up.
- clock() >= 120 and clock() < 720:
  Win: Big Ben, quick! It's gone two, and that thing's telling everybody it's one.
- else:
  Win: Big Ben, quick as you like. I've to put the clock forward.
}
* { month() == 10 and win_minute } Have you still got my minute?
  Win: I have. It's on me other watch. I've not touched it.
* { month() == 10 and day_shift() } Can't it wait till tomorrow?
  Win: There's soup in it.
* { month() == 10 } How d'you put a clock back?
  Win: You stop it, and you stand there for an hour. Somebody brings a cake.
* { month() != 10 and day_shift() } What, by hand?
  Win: Mondays, Wednesdays and Fridays. What did you think the arm was from?
* { month() != 10 and not day_shift() } Which clock?
  Win: The clock.
* { month() != 10 or not day_shift() } Doesn't it do itself?
  Win: It weighs five tons. It's never done owt itself.
* ...
  { month() == 10:
    Win: You're right. Save your breath. It's all stairs.
  - else:
    Win: You thought it were batteries.
  }
- -> nine_minutes

=== nine_minutes ===
... 25%
Win: It's only ever been late for New Year the once. 1962. Snow on the hands.
Win: Nine minutes. Whole country stood there with its arms crossed, waiting to sing.
* What did they do?
  Win: Talked to each other. It were terrible.
* Can't you just hold it a minute, if you're stuck?
  Win: I've never held it for anybody. I've been asked by bishops.
* ...
  Win: Don't look at me. I weren't born.
- ... 50% 60
{ month() == 10:
  Win: There's a fella rings every March about his hour. "I was using that," he says.
- else:
  Win: I've two watches. One's right. The other one's me savings.
}
{ month() == 10 or not day_shift(): -> your_hour | -> kerb }

=== your_hour ===
... 75% 60
{
- month() == 10 and day_shift():
  Win: I've just given everybody their hour back. What've you done with yours?
- month() == 10:
  Win: I'm giving everybody their hour back. What'll you do with yours?
- else:
  Win: I'm having an hour off everybody tonight. What were you going to do with yours?
}
* Sleep.
  { month() == 10:
    Win: Waste.
  - else:
    Win: You'd not have been there anyway.
  }
* Work.
  { month() == 10:
    Win: On a Sunday? Waste.
  - else:
    Win: Then I've done you a favour.
  }
* ...
  { month() == 10:
    Win: You've not even thought. Waste.
  - else:
    Win: See? You'll not miss it.
  }
- -> kerb

=== kerb ===
{
- month() == 10:
  ~ sound("pen-on-paper")
  Win: Here's me number. If you ever need a minute, ring.
  ~ leaves("a phone number, with an oily thumb on it")
  ... 2
  Win: I'll say no. But ring.
  -> END
- late():
  Win: That's a minute you've cost me. I'll have it off you in October.
- else:
  ~ win_minute = true
  ~ tip(4, "one minute, saved")
  ~ sound("a-watch-being-wound")
  Win: That's a minute you've saved me. I'll put it on the other watch.
}
... 2
{
- day_shift():
  Win: If it goes quiet, I've sat down.
- clock() >= 120 and clock() < 720:
  Win: If anybody asks, it's still one o'clock.
- else:
  Win: Look up there. What's it say?
  ... 3
  Win: Not for long. #smug
}
-> END

=== on_stuck ===
Win: I could stop it from here. One phone call. ...I won't.
-> DONE

=== on_hard_brake ===
Win: That's how you break an hour hand.
-> DONE

=== lull ===
{ once:
  - Win: It runs on old pennies. One on the pendulum's worth two-fifths of a second a day.
  - { win_minute: Win: That other watch is a minute fast. That's you, that is. }
}
-> DONE
