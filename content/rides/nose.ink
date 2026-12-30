# title: Nose
# about: Peregrine has three wines left to write up by midnight, and on the hottest night of the year he has got into your cab to do it.
# month: 7
# shift: night
# order: 2
# time: 23:10
# passengers: peregrine
# pickup: garlick-hill
# via: finsbury-circus
# dropoff: artillery-lane
# minutes: 7
# weather: heat

// He cannot smell anything, and nobody says so. He reviews what he can see, and he lets the driver tell him the rest, and then agrees.
// After he smells it he has no phrases left at all. Then he is frightened it will stop: he counts, and Lisbon explains the counting later. Do not point at it.
// The smell is Clifford's flower, from May (nine-years). It comes in three goes: cabbage, drains, and one nobody has a word for.
// The phone is a machine in a pocket. It says what it hears, flat, and it is still listening. He tasted a hundred and forty. There is no hundred and forty-one.
// "That April" is all anybody ever calls it. His wife knows he gets her scent wrong. She does not know why until the doorstep.
// He is right about the rain. It breaks at one, and the next fare is in it. Nobody mentions it.

VAR janet = false          // this ride only: he knows her name
VAR heated = false         // this ride only: the heating was on for him. That is fifty pounds
VAR note = "shy"           // this ride only: the word the driver gave him for number one hundred and thirty-nine. "tobacco", "egg" or "shy"

~ sound("somebody-kissing-a-doorman-on-both-cheeks")
... 2
Peregrine: I've never met that man before. Artillery Lane, if you'd be so kind.
Peregrine: A hundred and forty reds tonight. One's supposed to spit. It seemed rude.
* Any good?
  Peregrine: I gave them all eighty-nine.
* You're not going to be sick, are you?
  Peregrine: I shouldn't think so. Eighty-nine per cent.
* ...
  Peregrine: You're quite right. One should have spat.
- Peregrine: Eighty-nine points. Nobody's ever argued with an eighty-nine.
... 3
Peregrine: They want a word about every one of them, for the book, by midnight. I've three to go.
-> three_to_go

=== three_to_go ===
~ sound("a-phone-that-has-started-listening")
Phone: Number one hundred and thirty-eight.
Peregrine: Old leather. Diesel. ...No smoking.
Phone: Did you mean, "smoky"?
Peregrine: Yes. Thank you.
* That was my No Smoking sign.
  Peregrine: It had a very long finish.
* It's electric, this cab.
  Peregrine: The memory of diesel.
* ...
  Peregrine: Your eyebrows went up. Was it the leather?
- ... 4
Peregrine: A hundred and thirty-nine. Cedar. And something else in here. What would you say?
* Tobacco.
  ~ note = "tobacco"
  Peregrine: Tobacco! I was just about to say tobacco.
  Phone: Number one hundred and thirty-nine. Tobacco. Eighty-nine points. Saved.
* Egg.
  ~ note = "egg"
  Peregrine: Egg. Precisely. Right at the finish.
  Phone: Number one hundred and thirty-nine. Egg. Eighty-nine points. Saved.
* ...
  Peregrine: No. Quite right. It's shy.
  Phone: Number one hundred and thirty-nine. Shy. Eighty-nine points. Saved.
- ... 5
Peregrine: And the last. Warm stone. A little tar. And rain. Not here. Surrey, perhaps.
Phone: Number one hundred and forty. Saved. Listening.
~ sound("a-phone-going-into-a-velvet-pocket")
... 28% 40
-> what_is_that

=== what_is_that ===
Peregrine: I always say, of July, that what one gets on the nose is— #hold
Peregrine: ... exactly 4 #shocked #hold
Peregrine: What is that? #hold
* I'm ever so sorry. It was a plant.
  Peregrine: What was a plant?
* I can't smell anything.
  Peregrine: You can! Your eyebrows went up! #shocked
* ...
  Peregrine: Say something. Please. #scared
- Peregrine: Is it there? Or is it me? #scared
* It's there. It's been there since May.
  Peregrine: Since May? ...You lucky thing. #whisper
* That's Janet.
  ~ janet = true
  Peregrine: How do you do? #whisper
* ...
  Peregrine: You nodded. Nod again. #whisper
- ... exactly 3 #hold
Peregrine: I can smell that. #whisper #hold
... exactly 2 #hold
Peregrine: I can smell that! It's rotting! It's revolting! Don't open the window! #shout #happy
... exactly 2 #hold
Peregrine: Shh. Nine. Ten. Eleven. #whisper #hold
... exactly 3 #hold
Peregrine: Twelve. #whisper #hold
... exactly 2 #hold
Peregrine: I've only ever had eleven. #whisper
-> the_heater

=== the_heater ===
{ gives_up: -> arriving }
... 2
{ did("heat-on"):
  ~ heated = true
  Peregrine: Is that the heating? Already? Who are you? #shocked
  -> going_in
}
Peregrine: It's the heat that's done it. It wants to be hotter. Put the heating on!
* It's thirty degrees.
  Peregrine: Then we're nearly there!
* It'll get worse.
  Peregrine: Will it? #happy
* ...
  Peregrine: I'll give you fifty pounds. #scared
- ~ goal("do heat-on 1 Windows shut, heating on")
... heat-on 14
{ did("heat-on"):
  ~ heated = true
  Peregrine: Oh, my God. It's opening up. #happy
- else:
  Peregrine: No? Then I'm going in. #happy
}
-> going_in

=== going_in ===
~ sound("a-master-of-wine-going-under-your-seat")
... 4
Peregrine: Badger. #whisper
... 2
Peregrine: It's a badger! It's a badger in a nappy! #shout #happy
Phone: Did you mean, "Napa"?
... 3
{ not been_past("finsbury-circus"):
  ~ goal("scenic finsbury-circus Once round the gardens. It wants swirling")
  Peregrine: It wants swirling. Could we go round the gardens? #happy
}
-> seven_years

=== seven_years ===
{ gives_up: -> arriving }
... 5
* Have you had a cold?
  Peregrine: For seven years.
* Isn't this what you do for a living?
  Peregrine: I'm considered rather good. #sad
* ...
  Peregrine: I'm so sorry. It's been seven years.
- Peregrine: I'd had the letters after my name five weeks. And then it was that April.
... 5
Peregrine: I've done two hundred lunches since. I just watch their eyebrows.
... 2
Peregrine: They're all watching mine.
* So what does it taste of?
  Peregrine: Wine? Sharp. Or not sharp. After that I read the label.
* Nobody's ever noticed?
  Peregrine: I gave a gold medal to a bottle that was off. He wept. He'd nearly thrown it away.
* ...
  Peregrine: You mustn't tell anybody. There's a man in Beaune with one of my eighty-nines on his gate.
- ... 6
Peregrine: Cabbage. #whisper
... 1
Peregrine: That's cabbage! I know cabbage! #cry #happy
-> lisbon

=== lisbon ===
{ gives_up: -> arriving }
... 12
Peregrine: Drains, now. #happy
... 3
Peregrine: It came back before, you know. In Lisbon. It was a drain. I had eleven seconds.
* And then what?
* Was it a nice drain?
  Peregrine: It was a wonderful drain.
* ...
  Peregrine: You had to be there.
- Peregrine: I went back every morning for a week. I told my wife it was a conference.
-> the_third_one

=== the_third_one ===
{ gives_up: -> arriving }
... 6
{ progress() > 72 and not been_past("finsbury-circus"):
  Peregrine: No gardens? Then brake. Brake hard. #happy
  ... 4
}
Peregrine: There's a third one. #whisper
... 3
Peregrine: Under the drains. It's enormous.
* What is it?
* It smells like a dead body.
  Peregrine: No. I've got that one already. This one's behind it.
* ...
  Peregrine: Don't tell me. Don't tell me.
- Peregrine: I don't know! I've no idea what it is! #happy
... 2
Peregrine: I've never said that at work. #laugh
... 4
{
- note == "tobacco":
  Peregrine: And there's no tobacco in here at all! You said tobacco! I've put it in the book! #shocked
- note == "egg":
  Peregrine: And there is egg! I thought you were just being rude! #happy
- else:
  Peregrine: And somebody's had an egg back here. Recently. #happy
}
* So what does it get?
* Eighty-nine?
  Peregrine: Don't you dare. #angry
* ...
  Peregrine: Shh. I'm marking.
- ... exactly 3 #hold
Peregrine: Disgusting. #hold
... exactly 3 #hold
Peregrine: Ninety-six points. #smug #hold
... exactly 2 #hold
Phone: Number one hundred and forty-one. Saved.
-> one_too_many

=== one_too_many ===
... exactly 3 #hold
Peregrine: There isn't a hundred and forty-one. #scared
Phone: "Rotting. Revolting. Don't open the window. A badger, in a Napa. Ninety-six points." #hold
Phone: Send all?
* Send.
  Phone: Sent.
  Peregrine: That was you! #shocked
* Delete it.
  Peregrine: Delete it? That's the only one I'd send— #shocked
  Phone: Sent.
* ...
  Peregrine: Well, one can't possibly send—
  Phone: Sent.
- ... 3
Peregrine: That's gone to four hundred restaurants. #whisper
... 80% 45
-> the_window

=== the_window ===
{ gives_up: -> arriving }
Peregrine: It might only be in here. #scared
{ did("heat-on"):
  Peregrine: You can turn that off. And could I have a window? Just an inch.
- else:
  Peregrine: Could I have a window? Just an inch.
}
~ sound("a-cab-window-going-down")
... exactly 6 #hold
Peregrine: It's going to rain. #whisper
* You said that before. In Surrey.
  Peregrine: I got that one out of a book.
* There isn't a cloud.
  Peregrine: It's in the tar. It's right on top of us.
* ...
  Peregrine: It's coming up out of the road. #cry
- ... 2
Peregrine: About one o'clock.
-> arriving

=== arriving ===
Peregrine: It's the door with the light on. She's waited up.
-> kerb

=== kerb ===
{ heated:
  ~ tip(50, "putting the heater on. In that")
- else:
  ~ tip(20, "keeping the windows shut")
}
{ one_too_many: -> where_from }
-> the_lapel

=== where_from ===
~ sound("a-phone-buzzing-in-a-velvet-pocket")
... 2
Phone: New message. "Perry! A hundred and forty-one! Where on earth is it from?"
* Penge.
  Peregrine: "Penge." They're doing marvellous things in Penge. #smug
* Tell him it's all gone.
  Peregrine: "All gone." Oh, that's cruel. He'll want two. #happy
* ...
  Peregrine: I'll put, "A very small producer".
- ... 4
-> the_lapel

=== the_lapel ===
Peregrine: My wife puts a drop of hers just here, every morning. On the lapel.
~ sound("somebody-sniffing-a-velvet-jacket")
... 4 #hold
Peregrine: No.
... 3 #hold
Peregrine: Would you? What's it like? I've never been able to ask.
* Oranges.
  Peregrine: Oranges. #whisper
  ... 3 #hold
* { janet } I can only smell Janet.
  Peregrine: Yes. She does rather lean on one.
* { not janet } I can only smell the cab.
  Peregrine: Yes. It's a very generous cab.
* ... #12s
  Peregrine: You smiled. It's nice, then. #whisper
- ... 2 #hold
Peregrine: I've been telling her jasmine.
... 2 #hold
Peregrine: She always says, "Close."
... 3
Peregrine: Never mind. It's a start.
~ gets_out("peregrine")
{ gives_up: -> walking_home }
~ sound("a-front-door-opening-and-somebody-sniffing")
... 2
Connie: Perry, what have you trodden in? #outside
Peregrine: You can smell it! #outside #happy
Connie: Everybody can smell it, Perry. #outside
Peregrine: So can I! #outside #happy #shout
... 3 #hold
Connie: What do you mean, so can you? #outside
~ leaves("a silk handkerchief with a map of Burgundy on it")
-> END

=== walking_home ===
// He gave up on us half way, so she is not on the doorstep. She still finds out from him.
~ sound("phone-ringing-at-the-other-end")
... 3
Peregrine: Con? I'm walking home. It's chips here. And next door it's drains! #outside #happy
... 3 #hold
Connie: What do you mean, it's drains? #phone
~ leaves("a silk handkerchief with a map of Burgundy on it")
-> END

// ---- When the drive butts in. Before the smell he reviews it. After it, everything the cab does is good for the smell.

=== on_near_finsbury_circus ===
{ going_in and not one_too_many:
  { once:
    - Peregrine: That's it. Round. And round. #happy
  }
}
-> DONE

=== on_bump ===
{
- one_too_many: -> DONE
- the_heater:
  { once:
    - Peregrine: That's stirred it up! #happy
    - Peregrine: There's more at the bottom! #happy
  }
- not what_is_that:
  { once:
    - Peregrine: Gently. There's a hundred and forty reds in here.
  }
}
-> DONE

=== on_hard_brake ===
{
- one_too_many: -> DONE
- the_heater:
  { once:
    - Peregrine: It's come forward! Do that again! #happy
  }
- not what_is_that:
  { once:
    - Peregrine: A little abrupt. It'll soften.
  }
}
-> DONE

=== on_hard_corner ===
{ the_heater and not one_too_many:
  { once:
    - Peregrine: It's gone over to the left! Follow it! #happy
  }
}
-> DONE

=== on_crash ===
{
- one_too_many: -> DONE
- the_heater:
  { once:
    - Peregrine: Don't get out! You'll let it out! #scared
  }
- not what_is_that:
  { once:
    - Peregrine: Eighty-eight. #shocked
  }
}
-> DONE

=== on_savoy ===
{
- the_heater and not one_too_many:
  { once:
    - Peregrine: You're swirling it! Of course! Swirl it! #happy
  }
- not what_is_that:
  { once:
    - Peregrine: One does that with the glass.
  }
}
-> DONE

=== on_smooth ===
{ not what_is_that:
  { once:
    - Peregrine: Smooth. Rounded. Very approachable. I say that about everybody.
  }
}
-> DONE

=== on_stuck ===
{
- the_heater and not one_too_many:
  { once:
    - Peregrine: Don't rush. It's breathing. #happy
  }
- not what_is_that:
  { once:
    - Peregrine: No hurry. I've been paid to sit in worse, for longer, and call it elegant.
  }
}
-> DONE

=== on_street_wormwood_street ===
{ the_window:
  { once:
    - Peregrine: Wormwood Street. It's bins! Wormwood Street is bins! #happy
  }
}
-> DONE

=== on_street_bishopsgate ===
{ the_window:
  { once:
    - Peregrine: Somebody's frying onions. Up there. They've no idea.
  }
}
-> DONE

=== resume ===
{
- the_heater and not one_too_many:
  { once:
    - Peregrine: Shh. I'm working.
  }
- not what_is_that:
  { once:
    - Peregrine: The finish. One was on the finish.
  }
}
-> DONE

=== lull ===
{
- the_window:
  { once:
    - Peregrine: That's toast. Who's having toast? #happy
    - Peregrine: That man's just had a bath. There. He's gone.
    - Peregrine: What's that? ...That's me. #shocked
  }
- the_heater and not one_too_many:
  { once:
    - Peregrine: Are you hot? You look hot. You're being marvellous.
    - Peregrine: I walk home by the signs. Garlick Hill. Bread Street. One has to take their word for it.
    - Peregrine: Don't mind me down here. #whisper
  }
- not what_is_that:
  { once:
    - Peregrine: I described a pink one to forty Germans on Monday. I got to "pink" quite early on.
    - Peregrine: My wife says I do this in my sleep. It's mostly the Rhône.
  }
}
-> DONE

=== gives_up ===
{ the_heater: Peregrine: I'll walk from here. I'm going to follow my nose. | Peregrine: I'll walk from here. I go by the signs. }
-> DONE
