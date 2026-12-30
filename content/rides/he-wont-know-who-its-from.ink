# title: He Won't Know Who It's From
# about: Mr Beckford is buying his husband a Valentine, and finding out what sort of driver you are.
# month: 2
# shift: day
# order: 2
# time: 14:00
# passengers: laurie
# pickup: grays-inn-road
# via: marchmont-street
# dropoff: hunter-street
# weather: fog
# minutes: 7
# goal: scenic marchmont-street By way of Marchmont Street
# goal: avoid street-russell-square Not by Russell Square
# satnav: By Russell Square.

// His husband is Mr Prewitt, who has not known who he is since last September and goes out every night, and gets into cabs.
// So he means every word of the interview, and none of it may sound like that. Play it as an old man flirting with his own marriage.
// "He" slips out twice before we have been told there is anybody. Nobody picks it up.
// Hunter Street is a lie, and an old one. He is going to the shop. The drop-off moves there once we have been past it.
// He never raises his voice. The laugh is another matter, and this is the first time we hear it.
// "He won't know who it's from." "Is that the idea?" "It is now." Everybody hears "It is now", whatever they say.
// The ink on his thumb is for June.

VAR said_square = false     // this ride only: he has asked you not to go by Russell Square
VAR drove_on = false        // this ride only: you went past the shop, and you did not stop

Laurie: Good afternoon. Hunter Street, by way of Marchmont Street.
Laurie: There's a shop on the way, and I'll tell you when not to stop.
* What's in Hunter Street?
  Laurie: Nothing. It comes after the shop.
* What sort of shop?
  Laurie: Books. You know the one. Everybody says they don't.
* ...
  Laurie: Not a flicker. I was watching.
- ... 3
Laurie: They open at one, Sundays. I've been ready since nine.
... 10
-> the_interview

=== the_interview ===
Laurie: Do you do nights?
* My other half does.
  Laurie: So does mine.
* No. I like my bed.
  Laurie: I remember bed.
* ...
  Laurie: That was the easy one.
- ... 10
Laurie: Do you shout?
* Only at cyclists.
  Laurie: And if one got in?
* Is this an interview?
  Laurie: You're doing ever so well.
* ...
  Laurie: That's the best answer anybody's given me.
- ... 12
Laurie: If a gentleman told you left, and it was wrong, would you go left?
* I'd tell him it was wrong.
  Laurie: I've tried that.
* If he's paying.
  Laurie: He won't have any money on him.
* ...
  Laurie: He sounds ever so sure, you see.
- ... 14
Laurie: Have you ever put anybody out in the rain?
* Once. He'd earned it.
  ... 2
  Laurie: Did he know where he was?
* Never.
  Laurie: And if he couldn't tell you where he lived?
* ...
  Laurie: I'll put "once".
  ... 2
  Laurie: Did he get home?
- ... 5
Laurie: Beckford. How do you do.
... 12
Laurie: You've a button gone. Left cuff.
* It went at Christmas.
  Laurie: October. The thread's gone grey.
* Where?
  Laurie: Don't look now. You're driving.
* ...
  Laurie: You've had it tucked under since Gray's Inn Road.
- ... 10
-> the_shop

=== the_shop ===
... near marchmont-street 240
... last 520 60
{
- near("marchmont-street"):
  ~ drove_on = true
  Laurie: Here it comes, with its lights on. Don't stop. #whisper
  ... 4
  { stopped():
    ~ drove_on = false
    Laurie: You've stopped. #whisper
    ... 1
  }
  Laurie: Drive on, driver. Drive on. #whisper
  ... 5
  { stopped():
    ~ drove_on = false
    Laurie: You're still stopped. I can see the till. #whisper
    ... 3
  }
- been_past("marchmont-street"):
  Laurie: That was it. I had my eyes shut.
  ... 3
- else:
  Laurie: You've missed it. That's not the same as not stopping.
  -> how_many
}
Laurie: Left at the bottom. Not the Square. I've a thing about it.
~ said_square = true
... 4
Laurie: Did anybody look?
* Nobody.
  Laurie: No. They don't, now. It's quite insulting.
* A dog did.
  Laurie: That'll be the scarf.
* ...
  Laurie: You'd say.
- ... 5
-> how_many

=== how_many ===
{ been_past("marchmont-street") or near("marchmont-street"):
  Laurie: Well. That's one. My husband did seven.
- else:
  Laurie: So that's none. My husband did seven.
}
* You want to go round seven times?
  Laurie: At your prices?
* What was he waiting for?
  Laurie: Rain. He'd brought the umbrella.
* ...
  Laurie: You want to know seven what.
- Laurie: Seven times he walked past it, before he went in. So did I.
... 1
Laurie: Different weeks. We compared notes. His had the times on.
-> hunter_street

=== hunter_street ===
... near hunter-street 90
Laurie: You had to be on your way somewhere, you see. I was always going to Hunter Street.
... 3
{ near("hunter-street"):
  Laurie: This is it. I've never found out what it's for.
- else:
  Laurie: I've still never found out what it's for.
}
... 2
Laurie: Round again, please. I'll go in, this time.
~ reroute("marchmont-street")
... 8
-> what_does_one_put

=== what_does_one_put ===
Laurie: It's a Valentine I'm after. They'll be down to the dregs.
* How long have you been together?
  Laurie: Forty-seven years. The scarf's older.
* What's he like?
  Laurie: Punctual.
* ...
  Laurie: I've left it late. There was a time I'd have been told.
- ... 6
Laurie: The first one he ever gave me said "To My Wife".
... 2
Laurie: He'd corrected it. In red.
... 10
Laurie: What does one put?
* "Love"?
  Laurie: Is that what you'd put?
* "From an admirer"?
  Laurie: He'd have it fingerprinted.
* ...
  Laurie: That's as far as I've got.
- ... 5
Laurie: I put "love" at Christmas. He gave it me back.
... 3
Laurie: He was very nice about it.
... 12
{ time_for(25): -> casual }
-> arriving

=== casual ===
Laurie: I'm going to go in casual. Tell me when you see it.
* There.
  Laurie: I haven't started.
* Lovely.
  Laurie: That's terror.
* ...
  Laurie: I'm doing it now.
- ... 6
-> arriving

=== arriving ===
Laurie: Now you may stop. Quickly, before I notice.
-> kerb

=== kerb ===
{ gives_up: -> by_the_firelighters }
Laurie: How's my face?
* It'll do.
  Laurie: It'll have to.
* Bit green.
  Laurie: That's your lighting.
* ...
  Laurie: As bad as that.
- ~ gets_out("laurie")
~ sound("a-shop-bell")
... 9
~ sound("a-shop-bell")
... 1
Laurie: Wind your window down. I want a second opinion. #outside
... 2
Laurie: That's a heart. #outside
... 2
Laurie: This one I'll hold below the window. #outside
... 3
Laurie: And this one's got a badger on. What does a badger say to you? #outside
* Digging?
  ... 3
  Laurie: Forty-seven years. #outside
  ... 2
  Laurie: Digging's about right. #outside #hold
* Out all night. Comes home filthy.
  ... 3
  Laurie: You've met him. #outside #hold
* ...
  Laurie: Nothing at all. That's him to the life. #outside #hold
- ... 1 #hold
~ sound("a-laugh-like-a-tray-going-down-a-staircase")
... 4
Laurie: I do beg your pardon. They used to put me out in the street for the quiet bits. #outside
... 2
~ sound("a-shop-bell")
... 3
~ gets_in("laurie")
Laurie: Lend me your light. Ink runs, in fog.
~ sound("pen-on-paper")
... 3
Laurie: That's all over my thumb.
... 2
-> the_idea

=== the_idea ===
Laurie: He won't know who it's from.
* Is that the idea?
  ... 2
  Laurie: It is now.
* You could sign it.
  Laurie: You don't, with a Valentine. That's the whole idea.
  ... 2
  Laurie: It is now.
* ... #10s
  { gives_up: Laurie: That was always the idea. | Laurie: The girl in there said, "Isn't that the idea?" }
  ... 2
  Laurie: It is now.
- { gives_up: -> without_a_card }
... 3
~ sound("a-bit-more-pen-on-paper")
... 3
~ tip(6, "you got the job")
{ drove_on:
  ~ tip(2, "you didn't stop")
}
~ leaves("a card, marked To the driver. Inside, a badger and one button. From someone who noticed")
~ gets_out("laurie")
... 2
Laurie: There's no post on a Sunday. I've to put it through our own letterbox and run. #outside
... 3
Laurie: And then get my face right. #outside
... 1
Laurie: Jealous, I thought. #outside #happy
-> END

=== by_the_firelighters ===             // you never found the shop
Laurie: There'll be a garage. They generally have a few left, by the firelighters.
... 3
-> the_idea

=== without_a_card ===
... 2
~ gets_out("laurie")
Laurie: I'd better do my face on the way. #outside
... 3
Laurie: Jealous, I should think. #outside #happy
-> END

// ---- When the drive butts in. He was in the theatre for sixty years, and he does not say so.

=== on_hard_brake ===
Laurie: I'll tell you when.
-> DONE

=== on_hard_corner ===
Laurie: I used to be paid for that.
-> DONE

=== on_bump ===
Laurie: Mind the knee. It's retired.
-> DONE

=== on_crash ===
Laurie: That's my face gone.
-> DONE

=== on_red_light ===
Laurie: Oh, my husband would have had your badge for that. #happy
-> DONE

=== on_speeding ===
Laurie: I'll put "brisk".
-> DONE

=== on_stuck ===
Laurie: Good. I'm not ready.
-> DONE

=== on_lost ===
Laurie: I asked for the long way. I didn't ask for the tour.
-> DONE

=== on_savoy ===
Laurie: Round the block, I meant.
-> DONE

=== on_smooth ===
Laurie: You could thread a needle in here.
-> DONE

=== on_street_russell_square ===
{ said_square:
  Laurie: I did ask you. Not the Square. #sad
- else:
  Laurie: Any way but this. I'll look at my hands. #sad
}
-> DONE

=== resume ===
Laurie: Now. Where had we got to?
-> DONE

=== lull ===
{ once:
  - Laurie: Is that your own sandwich, or did it come with the cab?
  - Laurie: This is good fog. We used to have to pay for it.
  - Laurie: See that man? That's not his coat.
}
-> DONE

=== gives_up ===
Laurie: I'll walk past it myself. I've had the practice.
-> DONE
