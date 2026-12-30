# title: First One's Free
# about: The first fare is free, by tradition. Dougie is a careful man and wants to know what the catch is. He is moving house, and his nan thinks it is a holiday.
# month: 1
# shift: day
# order: 1
# time: 08:40
# passengers: dougie
# pickup: great-peter-street
# via: page-street
# dropoff: brook-drive
# minutes: 8

// Eileen gets in at Page Street, so she is not on the passenger row. The smooth goal comes with the mattress, for the same reason.
// Dougie checks a free cab for a catch. He gave Julian two months up front for a hug. Nobody points this out, and he never sees it.
// "He brought flowers" comes back in December, word for word. The flowers are in the budgie's cage, on her lap, from Page Street. By December they are in her tooth glass.
// The postcard is not a postcard. He is writing down what he owes you, on his hand. You find out at the kerb. In December he pays it.
// He told her it is self-catering, to explain the bed. That is what the last line is made of, so nobody may cut it.
// Eileen never finds out, not in this ride. She sits on the tip-up seat facing backwards, so she reads every sign after we have gone past it.

VAR sat_nan = false        // this ride only: they are both in, and the bed is on the roof
VAR told_her = "nothing"   // this ride only: what you said the place is like. "lovely", "no hotel", "never stopped" or "nothing"
VAR walked = false         // this ride only: they gave up on you, so this is not Brook Drive

~ no_charge("your first booking. First one's free")
Dougie: Elephant, please, mate. Brook Drive.
* You're my first booking. It's free.
  Dougie: Do you know where it is?
* First one's free. It's tradition.
  Dougie: Whose?
* ... #5s
  Dougie: Your meter says "free".
- ... 2
Dougie: What, all of it?
... 2
Dougie: What's the catch?
* There isn't one.
  Dougie: There's always one. I just like to know where it is.
* You have to talk to me.
  Dougie: How much is it if I don't?
* ... #6s
  Dougie: See, that's what a catch sounds like.
- Dougie: No offence. I'm careful. People see you coming.
... 3
Dougie: Could you pull in on Page Street first? I've just got a bag.
... 4
Dougie: Is there a time limit?
* Till you get out.
  Dougie: What if I got out and got back in?
* No, no time limit.
  Dougie: And that's including stopping?
* ... #6s
  Dougie: It's all right if there is.
- ... 4
Dougie: Does it have to be just me?
* How many of you is there?
  Dougie: Two. It's not the people.
* Bring who you like.
  Dougie: And what I like?
* ...
  Dougie: You can say no.
- ... at page-street
-> the_bag

=== the_bag ===
~ gets_out("dougie")
~ sound("cab-door")
... 3
Eileen: Are you the transfer? #outside #happy
* I'm the transfer.
  Eileen: I told Dougie. I said, they'll send a transfer. #outside
* It's a taxi.
  Eileen: They've sent a taxi! #outside
* ...
  Eileen: Don't get up. #outside
- ~ gets_in("eileen")
Eileen: He told me we were going on the bus! #happy
~ props("mattress, lamp")
~ sound("something-enormous-landing-on-the-roof")
... 3
Eileen: That'll be the bed. It's self-catering.
~ sound("something-with-drawers-going-in-sideways")
... 2
~ sound("something-wet-landing-on-the-seat")
... 2
~ gets_in("dougie")
~ sat_nan = true
~ sound("cab-door-shuts")
... 3
Dougie: It's still the one fare though, isn't it?
* It's still the one fare.
  Dougie: Only there's a cage.
* Is that duvet wet?
  Dougie: It's had its go. There was a queue.
* ...
  Dougie: Breathe in, Nan.
- ~ goal("smooth 0.55 Mattress on the roof, nan on the tip-up seat")
-> away

=== away ===
... 5
Eileen: I'm going backwards! I've not been backwards since Clacton. #happy
... 1
Eileen: I've brought my costume, Dougie. Has it got a pool? #hold
Dougie: They're doing it up, Nan. #hold
... 2 #hold
Eileen: I'll wait.
... 4
Eileen: I've put Julian's flowers in the cage, so they can see out.
Eileen: The budgie went in November.
... near horseferry-road 90
{ near("horseferry-road"):
  ... 3
  Eileen: "Coroner's Court." We had your Uncle Len in there, Dougie.
  ... 2
  Eileen: Lovely biscuits.
}
... 6
-> ten_o_clock

=== ten_o_clock ===
Dougie: She doesn't know. #whisper
* Doesn't know what?
  Dougie: Any of it. #whisper
* She can hear you.
  Dougie: No, that's her bad side. #whisper
* ...
  Dougie: I was going to say. It never came up. #whisper
- Dougie: The bailiffs are due at ten. #whisper #hold
Eileen: What's at ten? #hold
Dougie: Checkout, Nan. #hold
... 2 #hold
Eileen: That's early. They'll be wanting the room. #hold
... 5
Dougie: I'd made it eleven trips on the C10. We'd have got as far as the toaster. #whisper
... 4
Dougie: Brook Drive's only where the council puts you, for the time being. #whisper
Dougie: It could be six weeks. #whisper #hold
Eileen: Six weeks! #happy #hold
... 3 #hold
Eileen: We only ever had the one. #hold
... near lambeth-bridge 240
-> the_postcard

=== the_postcard ===
Dougie: What would it be by now, the meter? If it was on.
* About twelve quid.
  Dougie: We'd be walking by now, then. With a bed.
* You don't want to know.
  Dougie: No. I do, though. Twelve, I make it.
* ...
  Dougie: No, don't. I'm enjoying it. Twelve, I make it.
- ~ sound("a-biro-clicking")
... 2
Eileen: What are you writing, Dougie? #hold
Dougie: Postcard, Nan. #hold
... 2 #hold
Eileen: Put the weather's lovely.
-> the_palace

=== the_palace ===
... near lambeth-road 240
{ near("lambeth-road"):
  ... moving 20
  ... exactly 9                    // she is facing the other way: it has to be behind us
}
{ near("lambeth-road") or been_past("lambeth-road"):
  Eileen: "Lambeth Palace." Driver, you've gone past it! #hold
  Dougie: That's the Archbishop of Canterbury, Nan. #hold
  ... 2 #hold
  Eileen: Well, we don't mind sharing.
}
... 8
-> flowers

=== flowers ===
Dougie: Landlord's been lovely about it, to be fair. Julian. He brought flowers. #whisper #hold
Eileen: Ooh, Julian! He cried. I had to tell him, it's only a mini-break.
... 3
Dougie: It's not his flat, it turns out. He was as surprised as anybody. #whisper
... 3
Dougie: Two months up front, I'd paid. I did ask for a receipt. "You're so right to ask," he said. #whisper #hold
... 2 #hold
Dougie: He gave me a hug. #whisper
* He saw you coming.
  Dougie: He did. He waved. #whisper
* You want to get that money back.
  Dougie: He tried to send it, there and then. He couldn't see his phone for crying. #whisper
* ...
  Dougie: I know. I was worried about him as well. #whisper
- ... 14
-> what_is_it_like

=== what_is_it_like ===
Eileen: You'll know the place, driver. What's it like? #hold
Dougie: ... 2 #scared #hold
* Lovely, I've heard.
  ~ told_her = "lovely"
  Eileen: Lovely, Dougie! The driver's heard. #happy
* It's not a hotel.
  ~ told_her = "no hotel"
  Eileen: No, he said. It's more of a guest house.
* I've never stopped there.
  ~ told_her = "never stopped"
  Eileen: Can't get a room, Dougie. That's how good it is. #happy
* ... #10s
  Eileen: Not a word! It's a surprise, Dougie. #happy
- ... 9
Eileen: It's him I'm pleased for, driver. He never gets away. #hold
Dougie: ... 5 #sad #hold
-> humps

=== humps ===
... near brook-drive 240
{ progress() < 96:
  Dougie: Hold on to the lamp, Nan. There's four humps in this road. I came and walked it.
- else:
  Dougie: That was four humps, that road. I'd come and walked it.
}
Eileen: He thinks of everything.
-> arriving

=== arriving ===
Dougie: Just there, mate. By the other mattresses.
-> kerb

=== kerb ===
~ gets_out("dougie")
~ sound("a-mattress-coming-off-a-roof")
~ props("lamp")
... 2
{ smooth():
  Eileen: I never felt a thing. You'd think we'd never left.
- else:
  Eileen: Well! I'm awake now. #happy
}
... 2
{ walked: -> the_grounds }
{
- told_her == "lovely":
  Eileen: I shall tell them you recommended it.
- told_her == "no hotel":
  Eileen: You said it wasn't a hotel. Look at the size of it! #happy
- told_her == "never stopped":
  Eileen: You want to get your name down, driver.
- else:
  Eileen: And you never let on! It's got balconies! #happy
}
-> the_light

=== the_light ===
... 3
Eileen: Will it be you that takes us home?
* If you like.
  Eileen: I'll look out for the light.
* You have a lovely time.
  Eileen: I'm having it.
* ... #12s
  Eileen: No, you'll have other people.
- ~ gets_out("eileen")
... 3
Dougie: I'd wrote down what I owe you. On my hand. #outside
... 2
Dougie: It's come off on the duvet. #outside
... 3
Dougie: That lamp won't go through the door. Could you hang on to it? Just for the time being. #outside
~ leaves("a standard lamp, with a fringe")
... 3
Eileen: "No cooking in rooms." #outside
... 4 #hold
Eileen: Is it half board? #outside #happy
-> END

=== the_grounds ===
Eileen: Is this it?
Dougie: It's through the grounds, Nan. #outside
~ gets_out("eileen")
... 3
Dougie: I can't do the lamp as well. Could you hang on to it? Just for the time being. #outside
~ leaves("a standard lamp, with a fringe")
... 3
Eileen: Grounds! #outside #happy
-> END

// ---- When the drive butts in. Before Page Street there is only Dougie, and no bed.

=== on_hard_corner ===
{ sat_nan:
  { once:
    - Eileen: Lean, Dougie!
    - Dougie: The bed went the other way.
  }
}
-> DONE

=== on_hard_brake ===
{ sat_nan:
  { once:
    - Eileen: I've still got the lamp!
    - Dougie: That's only the cabinet. It's stopped now.
  }
}
-> DONE

=== on_bump ===
{ sat_nan:
  { once:
    - Dougie: It's only on with the one bungee.
    - Eileen: I'm not strapped to anything, Dougie.
  }
}
-> DONE

=== on_crash ===
{
- sat_nan:
  { once:
    - Eileen: Are we there?
  }
- aboard("dougie"):
  { once:
    - Dougie: Is that the catch? #shocked
  }
}
-> DONE

=== on_savoy ===
{ sat_nan:
  { once:
    - Eileen: They had one of these at Clacton. You had to queue. #happy
  }
}
-> DONE

=== on_red_light ===
{ sat_nan:
  { once:
    - Eileen: Straight through! They must be expecting us. #happy
  }
}
-> DONE

=== on_stuck ===
{ aboard("dougie"): Dougie: I've never enjoyed traffic before. }
-> DONE

=== on_speeding ===
{ aboard("dougie"): Dougie: There's no rush. It's free. }
-> DONE

=== on_late ===
{ sat_nan: Dougie: We're all right. It's not going anywhere. }
-> DONE

=== on_lost ===
{ sat_nan: Eileen: They're showing us the sights, Dougie. }
-> DONE

=== on_street_kennington_road ===
{ sat_nan: Eileen: They've got cannons! #happy }
-> DONE

=== resume ===
{ sat_nan:
  { once:
    - Dougie: Sorry. You were driving.
    - Eileen: Where were we, Dougie?
  }
}
-> DONE

=== lull ===
{ sat_nan:
  { once:
    - Dougie: When does it run out, your first? Only my mate Gaz is moving Thursday.
    - Eileen: They never give you a proper lamp, hotels. You're sat there in the dark with a Bible.
    - Dougie: What does it do when there's nobody in? Is it free then as well?
    - Eileen: I've put my name in my flannel. You don't know who's stopping there.
  }
}
-> DONE

=== gives_up ===
{
- sat_nan:
  ~ walked = true
  Dougie: Here's fine, mate. We'll do it in eleven trips.
- aboard("dougie"):
  Dougie: I'll walk it, mate. It's not the money.
}
-> DONE
