# title: Eleven to one
# about: Pearl is on a jury and is not allowed to look anything up. So she is looking out of a window.
# passengers: pearl
# to: station
# when: day, rush

VAR pearl_young_man = false     // from glass-of-water: you drove her to vouch for him. He got the job
VAR missed_it = false           // this ride only: too slow. Nobody could have caught that train

// He says he could not have made the train, with a cello. How fast you drive decides whether she believes him.
// Both ways end on the cabbie nobody ever found. Slow, and it cannot have been you. Quick, and look what is down the back of the seat.

Pearl: Drive as if there's a cello in the back that isn't yours.
* { pearl_young_man } Is this your young man again?
  Pearl: Certainly not. He's never late for work. He lets himself in.
* Is it a big cello?
  Pearl: They're all big. That's what I keep telling them.
* What've I done?
  Pearl: I'm not allowed to say.
* ...
  Pearl: Very good. That's just how he'd have been.
- Pearl: I'm on a jury. Eleven to one. I'm the one.
Pearl: We mustn't look anything up. So I'm looking out of a window.
... 30%
-> the_hymn

=== the_hymn ===
Pearl: They say he got a cab and made his train. With a cello.
Pearl: I'm timing it by "For All the Saints". Eleven verses, slow bishop.
~ sound("humming-a-hymn")
... 3
* He'd never make it.
  Pearl: I wish you'd tell the gentleman from Pinner.
* I'd have made it.
  Pearl: I wouldn't go round saying that.
* ...
  ~ sound("humming-verse-two")
  ... 4
- ... 65%
~ sound("still-humming")
-> kerb

=== kerb ===
~ missed_it = late()
{ missed_it: -> he_never | -> he_could }

=== he_never ===
Pearl: I've run out of saints. He'd be stood there now, with a cello.
~ tip(5, "reasonable doubt")
* Sorry. Traffic.
  Pearl: Don't be. You've just saved a man five years.
* So he didn't do it?
  Pearl: ... 3 #smug
* ...
  Pearl: Eleven people. I do hope they had a big lunch. #smug
- -> the_cabbie

=== he_could ===
Pearl: Six verses. Oh, Lord. #shocked
~ tip(2, "expert evidence")
* Sorry.
  Pearl: Don't tell me, love. Tell him.
* I know the short cuts.
  Pearl: So did his, it turns out.
* ...
  Pearl: ... 3 #shocked
- -> the_cabbie

=== the_cabbie ===
Pearl: They never did find the cabbie.
... 3
{ missed_it:
  Pearl: Well. I think we can rule you out.
- else:
  Pearl: It wasn't you, was it?
  ~ leaves("a cello bow, right down the back of the seat")
}
-> END

=== on_hard_brake ===
Pearl: Mind the cello! #shocked
-> DONE

=== on_red_light ===
Pearl: Yes. He'd have done that.
-> DONE

=== on_stuck ===
{ the_hymn: Pearl: Oh, this is very good news for somebody. }
-> DONE

