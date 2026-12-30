# title: Three Hundred and Twenty-One
# about: Mr Prewitt fails you, calls a run that is not in the Book, and then gets in again as if for the first time.
# month: 1
# shift: day
# order: 3
# time: 15:20
# passengers: prewitt
# pickup: gosh-hoarding
# via: sutton-row-east
# dropoff: st-giles-in-the-fields
# vague: He has not said.
# minutes: 8
# nav: off
# goal: scenic the-hole He calls it, you drive it
# satnav: "You have arrived."
# keeps: arthur_minute, noakes_sandwich
# off: noakes_sandwich = "there"

// He watches the road, never the driver, and he answers what a candidate is about to say.
// When he loses the thread he stops dead. He does not trail off, and nobody helps him.
// He never shortens a word, until the last two things he says about the man he left. Nor does he in Go Round.
// The second time, at the window, he says the same words and means them as much. Do not play it as an echo. The cab is held till he gets in.
// The four long rows are the left-hand side of the wall, in his order. Do not change a word: the hut, March, May, October and the last night all use them.
// There is no line on the map in this ride. His voice is the map, so every turn is called before the cab gets to it. Keep it that way if you move anything.
// The second time in, he takes you once round the church and past Sutton Row again, and marks you on the way. Nobody stops at the church: a second stop made people think they had gone wrong.
// The drop-off is the church only until we get there. If it were the theatre from the start, a cab that pulled up a bit short of the bollards would already have arrived.
// The map's own way from the old front door goes round by Harpur Street and past Holborn police station. If you turn in the road at the hole instead, a police car finds him.
// On the floor he goes on examining. He is as frightened as he has ever been, and he cannot leave a sandwich alone.
// The man with the timetable is Laurie. He is a noise here and nothing else.

VAR arthur_minute = false      // you told Imogen who the man in the hat is, and what he needs
VAR noakes_sandwich = "there"  // Terry's half a sausage sandwich, in the driver's door: "there", "eaten" or "sat on"
VAR hiding = false             // this ride only: he is on the floor, and is not here
VAR nick = false               // this ride only: he went down on the floor outside the police station itself

Prewitt: This is a rank, driver.
Prewitt: Left, Queen Square.
Prewitt: You are the sixth since lunch. You have failed.
* { stopped() } I haven't moved, sir.
  Prewitt: I know. I was watching.
* { not stopped() } I've only just pulled away, sir.
  Prewitt: I know. I was watching.
* It's a hoarding with bears on it, sir.
  Prewitt: The bears are recent.
* ... #5s
  Prewitt: You took that well. It will not help you.
- ~ sound("the-sat-nav-saying-turn-right")
... 2 #hold
Prewitt: Who is that woman?
... 1
~ sound("the-sat-nav-being-switched-off")
... 2
Prewitt: Forward, Boswell Street. Left, Theobalds Road. And turn round.
... 2
Prewitt: Run three hundred and twenty-one.
* There's only three hundred and twenty, sir.
  Prewitt: Evidently not.
* From where to where, sir?
  Prewitt: The Book stops at three hundred and twenty. This is the next one.
* ... #6s
  Prewitt: You are thinking that there are three hundred and twenty. So does the Book.
- Prewitt: From the telephone box.
-> the_works

=== the_works ===
... near the-hole 80
{ near("the-hole") or been_past("the-hole"): -> sorry }
Prewitt: You are thinking of Harpur Street, driver. One does not go by Harpur Street.
-> the_station

=== sorry ===
* There's a hole in it, sir.
* It says "sorry", sir.
  Prewitt: Then it has apologised.
* ... #6s
  Prewitt: You are looking at a hole.
- Prewitt: Road works of under twenty-six weeks are disregarded, driver.
Prewitt: And one does not go round by Harpur Street.
* Why not, sir?
  Prewitt: Drive on. I am composing an answer.
* It's that or the hole, sir.
  Prewitt: The hole has a better reputation.
* ... #6s
  Prewitt: Good. I should not ask, either.
- -> the_station

=== the_station ===
... near lambs-conduit-street 90
{ near("lambs-conduit-street") and not near("the-hole"):
  ~ nick = true
  Prewitt: Right, Lamb's Conduit Street. Right, Theobalds Road.
  ~ sound("a-police-radio-through-an-open-door")
- else:
  Prewitt: Left, Drake Street. Right, High Holborn.
  ~ sound("a-police-car-going-the-other-way")
}
Prewitt: There is only one thing wrong with Harpur Street, driver, and that is— #hold
~ sound("a-police-siren-two-streets-away")
... 1 #hold
~ sound("somebody-getting-down-on-the-floor-of-your-cab")
~ looks("prewitt", "hide")
~ hiding = true
... 3 #hold
* What are you doing, sir?
* It's only the police, sir.
  Prewitt: I know exactly who it is. #whisper #hold
* ...
  Prewitt: If anybody asks. #whisper #hold
- Prewitt: I am not here, driver. #whisper #hold
... exactly 6 #hold
{ nick:
  Prewitt: Left, Drake Street. #whisper #hold
  ... exactly 3 #hold
}
Prewitt: There is a sandwich in this vehicle. #whisper #hold
... exactly 4 #hold
Prewitt: Are we past? #whisper #hold
... exactly 3 #hold
~ looks("prewitt", "neutral")
~ hiding = false
~ sound("a-waistcoat-being-pulled-straight")
... 1 #hold
Prewitt: —the one-way system. #hold
... 2 #hold
{ nick:
  Prewitt: Right, High Holborn. Forward, St Giles High Street.
- else:
  Prewitt: Forward, St Giles High Street.
}
... 3
Prewitt: Is the sandwich part of the vehicle? #hold
* It's Terry's, sir. Terry Noakes.
  Prewitt: Mr Noakes. I put him back on fifty-sixes in March 1984. He was eating then.
* It can be, sir.
  Prewitt: Then it has failed as well.
* ...
  Prewitt: Take your time. The sandwich has.
- -> to_where

=== to_where ===
... 8
* From the telephone box to where, sir?
* You've got crumbs on your knees, sir.
  Prewitt: They are your crumbs. And you have not asked me where it goes.
* ...
  Prewitt: You have not asked me where it goes.
- Prewitt: ... 2
Prewitt: What follows is not an instruction, driver. #hold
Prewitt: Leave on left the telephone box. Right Marchmont Street. Left Bernard Street. Forward Lamb's Conduit Street. #hold
Prewitt: Left Queen Square. Left Theobalds Road, and turn round. Right High Holborn. Right Arthur Street. #hold
Prewitt: Left Charing Cross Road. Right Sutton Row. Forward Greek Street. Forward St Martin's Lane. Left at the nurse. #hold
Prewitt: Left York Buildings. Left Lower Robert Street. Left Savoy Place. Left Embankment. Left— #hold
Prewitt: ... exactly 9 #scared #hold
~ sound("a-mint-being-unwrapped")
... 2
~ sound("a-wrapper-being-folded-very-small")
... 2
* Is the mint part of the vehicle, sir?
  Prewitt: The mint is a passenger.
* Somebody leaves those on a ledge, sir.
  Prewitt: Then somebody should be spoken to.
* ...
  Prewitt: I would offer you one. You are working.
- ... 5
Prewitt: They have given the proper way to the buses. Left, Denmark Street. Right, Charing Cross Road.
{ time_for(45): -> the_chair }
-> that_light

=== the_chair ===
... 6
Prewitt: The candidate's chair had one short leg.
* On purpose, sir?
  Prewitt: It took me an hour.
* That's cruel, sir.
  Prewitt: It was carpentry.
* ...
  Prewitt: It wobbled.
- Prewitt: Those who complained were put back. Those who did not had failed to notice.
-> that_light

=== that_light ===
{ time_for(28):
  ... stopped 20
  { stopped():
    ~ sound("a-stopwatch-being-clicked")
    ... 1
    Prewitt: That light is thirty-eight seconds. It was thirty-six.
  }
}
-> left_hand_side

=== left_hand_side ===
... 8
Prewitt: I shall look at the left-hand side, driver. You look at the right.
{ time_for(16):
  ... 9
  Prewitt: Slow down. There.
  ... 5
  Prewitt: No. That is a bollard. Go on.
}
-> bollards

=== bollards ===
... at sutton-row-east 300
{ not near("sutton-row-east"): -> no_sutton_row }
Prewitt: Sutton Row. Through to Soho Square.
* It's four bollards, sir. It doesn't go through.
* That's a theatre, sir.
  Prewitt: I can see that it is a theatre. I can see through it.
* ...
  Prewitt: You have stopped, driver.
- Prewitt: It went through last night. #hold
Prewitt: ... 6 #scared #hold
Prewitt: D.
-> round_the_cab

=== no_sutton_row ===
// Slow or lost, with no line on the map. He asks the same thing, and it is just as good a question.
Prewitt: Pull up, driver.
... pull over 40
Prewitt: Where is Sutton Row?
* I'm lost, sir.
  Prewitt: That is the first thing you have got right.
* It's not there any more, sir.
  Prewitt: I went down it last night.
* ...
  Prewitt: You do not know either. #whisper
- Prewitt: ... 6 #scared #hold
Prewitt: D.
-> round_the_cab

=== round_the_cab ===
Prewitt: Stay where you are, driver. I examine the vehicle separately.
~ gets_out("prewitt")
~ sound("cab-door")
... 3
~ sound("polished-shoes-going-all-the-way-round-the-cab")
* [Eat the sandwich, before he sees it.]
  ~ noakes_sandwich = "eaten"
  ~ sound("you-eating-half-a-sausage-sandwich-in-one-go")
* [Sit on the sandwich, before he sees it.]
  ~ noakes_sandwich = "sat on"
  ~ sound("you-sitting-on-half-a-sausage-sandwich")
* ... #12s
- ... 3
Prewitt: This is a rank, driver. #outside
* It was, sir.
  Prewitt: ... 2 #shocked
  Prewitt: Somebody has taught you. #outside
* Yes, sir.
  Prewitt: They usually argue. #outside
* ...
  Prewitt: You did not argue. I notice that sort of thing. #outside
- Prewitt: You are the first since lunch. #outside
... 3
{
- noakes_sandwich == "eaten":
  Prewitt: You have something on your chin. #outside
- noakes_sandwich == "sat on":
  Prewitt: You sit very upright. I approve of that. #outside
- else:
  -> same_sandwich
}
-> second_time

=== same_sandwich ===
Prewitt: Is the sandwich part of the vehicle? #outside
* No, sir.
  Prewitt: Correct. #outside
* Would you like it, sir?
  Prewitt: What sort is it? #outside
* ...
  Prewitt: You are thinking about it. Good. #outside
- -> second_time

=== second_time ===
... 2
Prewitt: Run three hundred and twenty-one. #outside
* From the telephone box, sir.
  Prewitt: ... 3 #happy
  Prewitt: Carry on. #outside
* That's the next one, sir. After three hundred and twenty.
  Prewitt: ... 2 #happy
  Prewitt: So it is. #outside
* ...
  Prewitt: You have not told me how many there are. I am obliged to you. #outside
- ~ gets_in("prewitt")
~ sound("cab-door-shuts")
{ no_sutton_row:
  Prewitt: Drive on. I shall say when.
- else:
  Prewitt: Right, New Oxford Street. Once round the church.
  ... 6
  Prewitt: Right, Shaftesbury Avenue. Right, St Giles High Street. Left, Denmark Street.
}
... 8
Prewitt: You have done this before.
* Once, sir.
  Prewitt: It shows.
* Not with you, sir.
  Prewitt: No. I should have remembered.
* ...
  Prewitt: One can always tell.
- { time_for(14):
  ... 10
  ~ sound("mr-prewitt-humming-something-you-could-dance-to")
  ... 6
  Prewitt: Your vehicle is humming, driver.
}
-> the_church

=== the_church ===
{ no_sutton_row:
  ... 12
  Prewitt: When.
  ... pull over 40
- else:
  ... near st-giles-in-the-fields 180
}
~ reroute("glass-theatre")
Prewitt: C.
* What did I lose it on, sir?
  Prewitt: The mat.
* Thank you, sir.
  Prewitt: Do not thank me. It is a C.
* ...
  Prewitt: Do not smile, driver. It is a C.
- { no_sutton_row:
  Prewitt: Now, Sutton Row. It will be open by now.
- else:
  Prewitt: Once more past Sutton Row. It will be open by now.
}
-> arriving

=== arriving ===
Prewitt: Slowly.
-> kerb

=== kerb ===
Prewitt: ... 6 #sad
Prewitt: This isn't where I left him.
... 4
Prewitt: I'd only turned round for a minute. #hold
... 5
* Left who, sir?
  Prewitt: ... 2
  Prewitt: D.
  ~ tip(-1, "you asked")
* Take your time, sir.
  Prewitt: I believe I have.
* ... #12s
- ~ gets_out("prewitt")
~ sound("cab-door-shuts")
~ leaves("a mint wrapper, folded into a perfect square")
... 2
Prewitt: You were going to say "be lucky". One is not lucky, driver. One is prepared. #outside
... 3
~ sound("a-bus-timetable-being-folded-up")
... 3
~ sound("another-pair-of-shoes-thirty-yards-behind-his")
... 3
* [Ring the number on the card.]
  -> the_card
* [Watch them to the corner.]
  ... 5
  ~ sound("a-flask-being-opened-a-long-way-off")
  ... 2
* ... #12s
- -> END

=== the_card ===
~ sound("ringing-out")
... 3
Imogen: If this is about Duke of York Street, we've sent somebody. #phone #tired
* It's the cab. I think I know who your man in the hat is.
* It's about slide thirty-one.
* ...
  Imogen: It's you, isn't it? #phone
- Imogen: Is somebody with him? #phone
* There's a gentleman. Thirty yards back, with a flask.
  Imogen: Good. That's good. #phone
* Not so he'd notice.
  Imogen: The little one. With the flask. Good. #phone
* ...
  Imogen: You're nodding, aren't you? I can't see nodding. Good, though. #phone
- ... 2
Imogen: What does he need? #phone
* He needs a minute.
  Imogen: A minute. #phone
* He's looking for somebody. Give him a minute.
  Imogen: Who's he— No. Right. A minute. #phone
* ... #12s
  Imogen: That was about a minute. I'll put that. #phone
- ~ arthur_minute = true
~ sound("typing-down-the-phone")
... 3
Imogen: "Give him a minute." There. He's on the map. #phone
... 3
Imogen: It wants it in seconds. #phone
-> END

// ---- When the drive butts in. He is out of the cab for some of it, so these ask.

=== on_hard_brake ===
{
- hiding:
  { once:
    - Prewitt: That was not me. #whisper
  }
- aboard("prewitt"):
  { once:
    - Prewitt: I did not fall over. That is no thanks to you.
    - Prewitt: The watch felt that.
  }
}
-> DONE

=== on_bump ===
{
- hiding:
  { once:
    - Prewitt: I did not feel that. #whisper
  }
- aboard("prewitt"):
  { once:
    - Prewitt: That was not on the run, driver.
  }
}
-> DONE

=== on_crash ===
{ aboard("prewitt") and not hiding:
  { once:
    - Prewitt: I saw that. I was hoping you had.
  }
}
-> DONE

=== on_savoy ===
{ aboard("prewitt"):
  { once:
    - { on_road("Theobalds Road"): Prewitt: That is how it goes. | Prewitt: Very neat. Wrong street. }
  }
}
-> DONE

=== on_red_light ===
{ aboard("prewitt"): Prewitt: Red. I mention it for completeness. }
-> DONE

=== on_wrong_way ===
{ aboard("prewitt"): Prewitt: This street is one way. You have found the other. }
-> DONE

=== on_speeding ===
{ aboard("prewitt"): Prewitt: The streets will still be there, driver. Most of them. }
-> DONE

=== on_near_denmark_street ===
{ to_where and not round_the_cab:
  { once:
    - Prewitt: Left here, driver. Then right.
  }
}
-> DONE

=== on_street_harpur_street ===
{ the_station and not to_where:
  { once:
    - Prewitt: This is Harpur Street.
  }
}
-> DONE

=== on_smooth ===
{ aboard("prewitt") and to_where:
  { once:
    - Prewitt: I have nothing to write down. It is very annoying.
  }
}
-> DONE

=== on_near_miss ===
{ aboard("prewitt") and not hiding:
  { once:
    - Prewitt: He was in the right, driver. He would have been buried in it.
  }
}
-> DONE

=== on_hard_corner ===
{ aboard("prewitt") and not hiding:
  { once:
    - Prewitt: The hat has moved.
  }
}
-> DONE

=== on_stuck ===
{ aboard("prewitt"): Prewitt: I have stopped the watch. This is not the candidate's fault. }
-> DONE

=== on_lost ===
{ aboard("prewitt"): Prewitt: That is not the run. I am curious where it goes. }
-> DONE

=== resume ===
{ aboard("prewitt"):
  { once:
    - Prewitt: To resume.
    - Prewitt: As I was saying.
  }
}
-> DONE

=== lull ===
{ aboard("prewitt"):
  { once:
    - Prewitt: There was a dairy on that corner. I still accept the dairy.
    - Prewitt: A man once called me the run to his own house. He went the long way.
    - Prewitt: They were sick in the corridor. I had a bucket put out. Nobody asked what for.
  }
}
-> DONE

=== gives_up ===
{ aboard("prewitt"): Prewitt: That will do. I shall walk. It is how one learns. }
-> DONE
