# title: Code Five
# about: The biggest night of Crystal's year. She opens your door, and her dad is already sat in it.
# month: 6
# shift: night
# order: 1
# time: 19:45
# passengers: crystal, crystal-dad, iggy
# cast: Dad = crystal-dad
# pickup: lower-marsh
# via: westminster-bridge
# dropoff: heaven
# minutes: 7
# goal: smooth 0.6 Iggy's playing whatever you drive
# goal: arrive-by 40 She's on at half past eight

// Dad has known since she opened the door. Every single thing he says is said to her. Do not let on: no winks.
// Until "Code five" Crystal is being a lady in insurance called Denise: the voice is up in her nose and it keeps slipping.
// From "By the river, driver" she is herself again. Neither of them mentions it.
// "What do I call you?" is a real question. He asks it again without asking it, and at the kerb he has got the answer. Nobody points at it.
// She is cross with him once, for one line, and she means it.
// Iggy has not spoken since 2011. He plays what you drive. He stops twice: once for the gutter, once for the sandwich.
// Clues other rides lean on: New Year's Eve, 'seventy-nine; Sutton Row went through; a cab with its light on that would not stop;
// two in the back; the yellow scarf; cheese and pickle; every ship on the river at midnight.

VAR crystal_goodnight = "nobody said"   // from pocket-dial: "told", "kettle" or "nobody said"
VAR crystal_glazing = false             // from pocket-dial: she tried to sell him double glazing
VAR hands_off = false                   // this ride only: Iggy has stopped playing

Dad: Shift over, Duchess. There's a lady wants to get in.
Crystal: Charing Cross, darling, the arches, and I'm on at half past— #happy
... 3 #shocked #hold
~ sound("one-wrong-note-on-a-very-small-keyboard")
* You two know each other?
  Crystal: No.
  Dad: No.
* Evening, madam.
  Crystal: Good evening. #scared
  Dad: Lovely manners, this driver.
* ...
  Crystal: We've never met. #scared
  Dad: Nobody said you had.
- Dad: You get in. I'm only out for the air.
-> insurance

=== insurance ===
... 3
Dad: What line are you in, love?
Crystal: Insurance. #scared
Dad: Is it busy?
Crystal: It's mostly evenings.
... 2
Dad: And what's he for?
Crystal: That's Mr Bell. He's my accompanist.
Dad: In insurance?
Crystal: It's a big firm.
{ rough():
  ~ sound("iggy-playing-chase-music")
- else:
  ~ sound("iggy-playing-a-waltz")
}
... 2
Dad: What's that one?
Crystal: That's the driving.
... 1
Dad: He doesn't say a lot.
Crystal: Not since 2011.
Dad: Why, what happened?
Crystal: He won't say.
... 4
Dad: What do I call you?
Crystal: Denise.
Dad: I've got a sister Denise.
Crystal: Have you?
Dad: She's in insurance.
... 2 #hold
Crystal: There's a lot of us. #scared
-> my_lad

=== my_lad ===
~ sound("a-small-dog-climbing-on-to-some-sequins")
... 3
Dad: She doesn't go to people, as a rule.
Crystal: It'll be the fur.
... 4
Dad: I'm looking for my lad. I've got the name of a pub, on an envelope.
Crystal: Which pub?
Dad: The one we've just left.
... 2 #hold
Dad: He's about your height. #hold
Crystal: Is he. #hold
Dad: Bit shorter.
~ sound("iggy-playing-the-boy-i-love-is-up-in-the-gallery")
... 3
~ sound("a-size-eleven-heel-on-a-small-foot")
... 2
Dad: You get about, driver. Ever had him in here?
* What's he look like?
  Dad: Like his mum. With my legs.
  ~ sound("a-very-long-pair-of-legs-being-tucked-under-a-seat")
* He does his eyes in here.
  ~ sound("a-size-eleven-heel-in-the-back-of-your-seat")
  Dad: What, on the move? He wants to be careful.
* Never seen him in my life.
  Dad: No. That makes two of us, lately.
* ...
  Dad: Don't tell you, do they? Quite right.
- -> the_gutter

=== the_gutter ===
... 5
Dad: He was carrying slates for me at fourteen. Two bundles, up a ladder, singing.
Crystal: Could he sing?
Dad: I told him to keep it down.
... 6
Dad: Here's one for you, Denise. Valley gutter. What lead would you want in that?
~ hands_off = true
Crystal: Code five. #hold
... 5 #shocked #hold
Dad: That's right. #hold
... 2 #hold
Dad: That is. #hold
... 9 #hold
Crystal: By the river, driver. Whitehall's shut. It's dancing.
... 5
Dad: I'd know them calves anywhere. That's ladders.
~ hands_off = false
-> the_phone

=== the_phone ===
... 10
Crystal: I was doing Auntie Denise.
Dad: You had her to a tee.
... 6
Dad: I don't sit on it, you know.
Crystal: On what?
Dad: The phone.
... 3 #hold
Crystal: But that's in the act! "He's sat on it again. His arse keeps in touch!" #shocked #clean But that's in the act! "He's sat on it again. His backside keeps in touch!"
Dad: I know. It went very well.
... 2 #hold
Crystal: When did it?
Dad: February. It was a bit tinny.
Crystal: You were in the bread bin. #shocked
Dad: I thought it was the acoustics.
{ crystal_glazing:
  ... 2
  Dad: We've not got double glazing, either.
  Crystal: You said you had! #shocked
  Dad: I panicked.
}
... 3
Dad: Duchess goes out in the garden for the ballad.
~ sound("iggy-playing-two-bars-of-a-ballad-rather-hurt")
... 5
-> who_to_ask_for

=== who_to_ask_for ===
Crystal: Nine years I've sat there listening to a kettle. You could have said hello! #angry #hold
... 3 #hold
Dad: I ring up, and then I don't know who to ask for. #hold
... 5 #hold
Dad: So I put the kettle on. #hold
... 4 #hold
Crystal: I've been Denise since Waterloo, Dad. I'll answer to anything. #hold
... 3 #hold
Dad: I always say goodnight. #hold
{
- crystal_goodnight == "told": -> the_dog
- crystal_goodnight == "kettle": -> the_kettle
- else: -> the_quiet_one
}

=== the_dog ===
Crystal: You said it to the dog. #hold
Dad: The dog's called Duchess.
-> has_he_done

=== the_kettle ===
Crystal: Driver? You said it was only the kettle.
* I should have told you.
  Crystal: Yeah. You should. #hold
  ... 2 #hold
  Dad: It is a loud kettle.
* It was a very loud kettle.
  Dad: It is loud. It's got a whistle.
* ... #10s
  Dad: Leave the driver be. It was private.
- -> has_he_done

=== the_quiet_one ===
Crystal: I've never heard you. #hold
Dad: I say it quiet.
-> has_he_done

=== has_he_done ===
... 4
{ time_for(25): -> primer }
-> the_astoria

=== primer ===
Dad: Is that primer, on your face?
Crystal: It's foundation, Dad.
... 2 #hold
Dad: You want primer under that.
Crystal: There is primer under it.
Dad: How many coats?
Crystal: Three.
Dad: That'll see you through the winter.
-> the_astoria

=== the_astoria ===
... 58% 45
Dad: We did the Astoria. The roof. Winter of 'seventy-nine.
Crystal: They've knocked it down.
Dad: With my lead still on it.
... 4
Dad: New Year's Eve, we're in the pub till eleven.
Dad: Then we've gone back up with half a bottle. For the ships.
Crystal: What ships?
Dad: You could hear every ship on the river, from up there. Midnight. They all used to go.
... 2
Dad: There's a do on, underneath us. All fellas. The queue's right round into Sutton Row. #hold
Dad: And there's a cab coming through it.
Crystal: It doesn't go through, Dad.
Dad: It did then. Light on, creeping. I whistled. It wouldn't stop.
* With its light on?
  Dad: With its light on! And it's got people in it.
* I'd have stopped.
  Dad: You'd have been all right, then.
* ...
  Dad: I know. I'd have had his badge number.
- ~ hands_off = true
Dad: Two fellas, in the back. Sat there like they were at the dentist's.
Dad: One of them had a yellow scarf on. You could've seen it from Penge. #hold
... 2
Dad: The lads were all shouting. #hold
... 3 #hold
Dad: I threw me sandwich. #hold
... 2 #hold
Crystal: You what?
-> the_sandwich

=== the_sandwich ===
Dad: Cheese and pickle. Got it right on the roof.
~ sound("iggy-taking-his-hands-off-the-keys")
... 6 #hold
Crystal: And then you had me.
Dad: Not straight after.
... 14 #hold
Dad: I've thought about that sandwich. #hold
... 5 #hold
Crystal: What was it on?
Dad: Mother's Pride.
... 3 #hold
Crystal: Course it fucking was. #laugh #clean Course it was.
Dad: Medium sliced.
~ hands_off = false
~ sound("iggy-starting-again-from-the-top")
... 4
-> arriving

=== arriving ===
Crystal: Just along here. That's the queue. It's right round into Craven Street. #happy
-> kerb

=== kerb ===
{ gives_up: -> the_card }
Dad: "Crystal Pallas." In lights.
... 2
Dad: They've spelt it wrong.
Crystal: I know, Dad.
... 2
Dad: Who's doing your lead?
Crystal: It's a railway.
Dad: Rain doesn't know that.
... 3
-> the_card

=== the_card ===
Crystal: Give this to the girl on the door.
... 2
Dad: "Reserved. Ron."
... 2 #hold
Dad: You've had it laminated.
Crystal: It was getting tatty. #hold
... 5 #hold
Dad: Are they all right with dogs?
Crystal: There's a Duchess on at nine. They can fight it out.
~ gets_out("crystal-dad")
~ gets_out("iggy")
~ sound("cab-door")
... 4
{ gives_up:
  Dad: Come on, son. We're with Crystal. #outside #hold
- else:
  Dad: Evening, love. I'm with Crystal. #outside #hold
}
... 3 #hold
~ sound("daddy-wouldnt-buy-me-a-bow-wow-going-off-down-an-alley")
... 6 #hold
{ smooth():
  ~ tip(8, "a waltz, all the way")
  Crystal: Not so much as a wobble. I've got nobody to blame for this eye. #cry
- else:
  ~ tip(4, "taking the blame for an eye")
  Crystal: If anybody asks about this eye, that's the driving. #cry
}
~ sound("a-make-up-bag-being-emptied-out")
... 5
~ sound("somebody-blowing-on-an-eyelash")
... 7
~ sound("phone-buzzing")
... 2
Crystal: "Dad Do Not Answer."
* He's only just gone in.
  Crystal: He'll be lost. There's stairs.
* Answer it.
  Crystal: I've got a show to do. I can't be doing goodnight.
* ... #10s
  Crystal: On his phone. In the front row. I've had people thrown out for that.
- ~ sound("a-very-big-crowd-down-the-phone")
... 3
Dad: No, this one's took, love. Look. It's laminated. #phone #hold
... 3 #hold
Crystal: He's sat on it. #laugh
~ leaves("an envelope with the name of a pub on it")
-> END

// ---- When the drive butts in. Iggy plays it, whatever it is, unless he has taken his hands off.

=== on_hard_corner ===
{ hands_off: -> DONE }
~ sound("iggy-playing-chase-music")
{ who_to_ask_for:
  { once:
    - Dad: Is that us?
  }
}
-> DONE

=== on_hard_brake ===
{ hands_off: -> DONE }
~ sound("iggy-landing-on-every-key-at-once")
{
- the_phone:
  { once:
    - Crystal: Mind my fucking bread bin! #shout #clean Mind my bread bin!
    - Crystal: That's my eyelash. It's on the dog.
      Dad: Suits her.
  }
- else:
  { once:
    - Crystal: Gracious. #shocked
  }
}
-> DONE

=== on_bump ===
{ hands_off: -> DONE }
{ once:
  - ~ sound("iggy-playing-pop-goes-the-weasel")
  - ~ sound("iggy-playing-just-the-pop")
  - ~ sound("iggy-playing-just-the-pop")
}
-> DONE

=== on_smooth ===
{ hands_off: -> DONE }
~ sound("iggy-playing-a-waltz")
-> DONE

=== on_savoy ===
{ hands_off: -> DONE }
~ sound("iggy-playing-a-merry-go-round")
-> DONE

=== on_crash ===
{ hands_off: -> DONE }
~ sound("iggy-playing-the-first-bar-of-a-funeral-march")
{ once:
  - Dad: Has he got one for everything?
}
-> DONE

=== on_stuck ===
{ hands_off: -> DONE }
~ sound("iggy-playing-one-note-over-and-over")
-> DONE

=== on_late ===
{ hands_off: -> DONE }
{
- the_phone:
  { once:
    - Crystal: I'm on at half past, and I'm in the wrong shoes.
  }
- insurance:
  { once:
    - Crystal: I've got a policy at half past eight. #scared
  }
}
-> DONE

=== on_near_big_ben ===
{ hands_off: -> DONE }
{ once:
  - Dad: Everybody thinks that's lead, up there. It's cast iron.
}
-> DONE

=== on_street_parliament_street ===
{ the_phone and not hands_off:
  { once:
    - Crystal: It was shut a minute ago. They must have stopped for chips.
  }
}
-> DONE

=== resume ===
{
- the_phone:
  { once:
    - Dad: It's gone. It'll come to me when I've put the kettle on.
  }
- insurance:
  { once:
    - Crystal: So. Yes. Premiums. #scared
  }
}
-> DONE

=== lull ===
{
- the_sandwich:
  { once:
    - Dad: Does he take sugar?
      ~ sound("iggy-playing-tea-for-two")
    - Dad: You'd never get up a ladder in them shoes.
      Crystal: I have. Blackpool.
    - ~ sound("a-small-dog-snoring-like-a-big-one")
      Dad: She doesn't sleep on just anybody.
  }
- the_astoria:
  { once:
    - Dad: Denise does wigs, you know. Under contents.
    - ~ sound("iggy-playing-four-notes-that-sound-like-swearing")
      Dad: What's he saying now?
      Crystal: He's saying it's a nice evening.
  }
}
-> DONE

=== gives_up ===
Crystal: Here'll do. I've walked it in worse. Mind the kerb, Dad.
-> DONE
