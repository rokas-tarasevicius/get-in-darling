# title: Three in the back
# about: Beryl is taking her husband home so that she can find him there. Glenda, who had him Thursdays, has got the other side of him.
# month: 4
# shift: night
# order: 1
# time: 19:30
# passengers: glenda, barrie, beryl
# cast: Steward = marathon-steward
# pickup: great-titchfield-street
# via: marylebone-road
# dropoff: bell-street
# minutes: 7
# goal: smooth 0.55 Every bend, he leans on one of them

// Glenda is behind you on the left, Beryl on the right, Barrie in the middle. On a left-hand bend he goes to Beryl, on a right to Glenda.
// He died at twenty to six, at Glenda's. "Next door" is the wrong reason, and Beryl believes it when she says it.
// They are being polite. It never slips. Do not play a row.
// The fish shop is ours, and it is under the flat. By the end the whole queue has seen him come home.

VAR glasses = "hers"          // this ride only: "on" (you told her to swap them), "kept" (she hung on to them) or "hers" (she left him as Beryl had done him)
VAR gone_left = false         // this ride only: they have had the first left-hand bend
VAR gone_right = false        // this ride only: and the first right
VAR held = false              // this ride only: they have each got a hand

Beryl: Bell Street, please. And take the corners steady.
* Is he all right?
  Beryl: He's fine.
  Glenda: He's dead.
* Somebody's had a good night.
  Beryl: He has, yes. Thank you.
  Glenda: He's dead.
* ...
  Glenda: He's dead. #scared
  Beryl: Nobody asked, Glenda.
  Glenda: Sorry.
- ... 2
Beryl: He's my husband. I'm taking him home so I can find him.
Beryl: I'm not telling next door he went in Fitzrovia.
... 2
Beryl: This is Glenda. We met at ten past six.
* Shouldn't you ring a doctor?
  Beryl: What for? He's not poorly.
* Is this allowed?
  Beryl: He's got his Freedom Pass.
* ...
  Beryl: The last cab asked was he going to be sick. I said, not any more.
- -> stairs

=== stairs ===
... 6
Glenda: I am sorry about the stairs, Beryl.
Beryl: They were lovely stairs.
Glenda: I'd have hoovered.
Beryl: You weren't to know.
... 8
Beryl: What was he doing? When he went.
Glenda: We had the snooker on. It was twenty to six.
Glenda: He'd just said, "He'll never get out of that." #hold
... exactly 4 #hold
Beryl: Your cardigan's inside out.
Glenda: Is it? Sorry.
Beryl: So was his. I've seen to it.
... 5
Beryl: He told me it was bowls. #hold
-> bowls

=== bowls ===
... 3
Glenda: Thursdays. And every other Sunday.
Beryl: Twenty-six years I've washed his whites. They were never dirty.
Glenda: I did say to him. I said, rub some grass on them. #hold
... exactly 3 #hold
Beryl: I thought he was good.
* I'm sorry for your loss.
  Beryl: Thank you.
  Glenda: Thank you.
  ... 2
  Glenda: Sorry.
  Beryl: There's enough to go round.
* You never wondered?
  Beryl: He came home tired. I put it down to the bending.
* ...
  Glenda: We've upset the driver.
  Beryl: Well, don't look at me. I was at home.
- -> the_call

=== the_call ===
... 8
Glenda: We've spoken before. You rang once, about a boiler.
Beryl: That was the bowls club. #hold
... exactly 3 #hold
Glenda: I panicked. #hold
Beryl: You said he was in the semi-final! #shocked #hold
Glenda: He'd gone for milk. #hold
Beryl: I bought him a blazer for that. #hold
Glenda: It's on the back of my door. It's a lovely blazer. #hold
Beryl: It was always big on him.
-> tea

=== tea ===
... 10
Beryl: What did you give him for his dinner?
Glenda: Haddock.
Beryl: He can't eat fish. #hold
... exactly 2 #hold
Glenda: He had seconds. #whisper #hold
Beryl: We live over a fish shop, Glenda. He told me fish would kill him. #hold
... exactly 3 #hold
Glenda: It wasn't the haddock, Beryl.
{ time_for(30):
  ... 8
  Beryl: Did he get his nap?
  Glenda: Two o'clock.
  Beryl: It's three at ours.
}
-> the_lights

=== the_lights ===
... near baker-street 90
Steward: Window! Pull in a sec! #outside #shout
... pull over 25
{ not stopped(): Steward: Keep it slow, then! I'll jog! #outside #shout }
Steward: Last one, this. Then I can go home. You have it, bab, you look perished. #outside #hold
~ props("foil-blanket")
~ sound("a-foil-blanket-being-tucked-in")
... exactly 3 #hold
Steward: He's stone cold! Get something sweet in him. #outside #hold
Beryl: We will. #hold
Steward: Well done, mate. Did he finish? #outside #hold
... exactly 4 #hold
Beryl: Yes. #hold
{ stopped():
  Steward: What was his time? #outside #hold
- else:
  Steward: His time, bab! What was his time? #outside #shout #hold
}
... exactly 3 #hold
Glenda: Twenty to six. #hold
... exactly 1 #hold
Steward: Good lad. He'll feel that tomorrow. #outside #hold
... 8 #hold
-> the_front

=== the_front ===
Glenda: I won't come. To the funeral.
... 2
Glenda: The eighteen goes past Kensal Green. You can see over the wall, upstairs.
* You could stand at the back.
  Beryl: She will not.
* I'd go past slowly for you.
  Beryl: You'll do no such thing.
* ...
  Beryl: You're not going on the bus.
- ... exactly 4 #hold
Beryl: If he dies at yours, I've got to hate you. #hold
... exactly 3 #hold
Beryl: If he dies at mine, you can sit at the front. #hold
... exactly 5 #hold
Glenda: What will I say I am? #hold
Beryl: Bowls. #hold
... exactly 4 #hold
Beryl: You can wear the blazer. #hold
... exactly 3 #hold
Glenda: I don't know anything about bowls, Beryl. #hold
Beryl: Nor did he.
{ time_for(12):
  ... 10
  Beryl: What'll you do, Thursdays?
  Glenda: I don't know. What do you do? #hold
  ... exactly 2 #hold
  Beryl: His whites.
}
-> arriving

=== arriving ===
~ sound("a-fish-shop-with-the-door-open")
Beryl: That's us, over the fish shop. I've held my breath on that step since we were married.
Beryl: Just past the queue. There's a light on the landing.
-> kerb

=== kerb ===
{
- smooth():
  Beryl: Look at that. Not a hair out of place.
  ~ tip(4, "not a hair out of place")
- else:
  Beryl: Look at the state of him. And I'd just done his parting.
}
{ gives_up: -> short_of_home }
Beryl: I'll put the door on the latch. Don't let him slide.
~ gets_out("beryl")
~ sound("cab-door")
... 4
Glenda: She's put him in his distance glasses. He has his others for the snooker. #whisper
Glenda: They're in my bag. #whisper
* Quick. Swap them over.
  ~ glasses = "on"
  ~ sound("a-handbag-clasp")
  Glenda: There. The final's not till the bank holiday. #whisper
* You hang on to them.
  ~ glasses = "kept"
  ~ sound("a-handbag-clasp")
  Glenda: I'll put them back in his drawer. #whisper
* ... #12s
  Glenda: No. She's done him nicely. #whisper
- ... 3
Beryl: Next door's in the queue. One each side, Glenda. Keep his head up. #outside
-> pavement

=== short_of_home ===
~ gets_out("beryl")
~ sound("cab-door")
Beryl: One each side, Glenda. Keep his head up. #outside
-> pavement

=== pavement ===
~ gets_out("barrie")
~ gets_out("glenda")
~ props("")
~ sound("two-pairs-of-shoes-and-one-slipper")
... 3
Glenda: He's lost a slipper. #outside
Beryl: He's run twenty-six miles. #outside
... 1
~ sound("people-starting-to-clap")
... 2
Glenda: They're clapping him, Beryl. #outside #shocked #hold
Beryl: Well, lift his arm up. #outside #hold
~ sound("a-great-deal-more-cheering")
... exactly 5 #hold
{ gives_up: -> haddock | -> upstairs }

=== upstairs ===
Beryl: Right. Stairs. I've got his shoulders. Glenda, middle. Driver, feet. #outside
* [Take his feet.]
  Beryl: Bend your knees. You're not lifting a bag. #outside
* I'm not insured for this.
  Beryl: Nor's he, now. Feet. #outside
* ...
  Beryl: You're a worse colour than he is. Feet. #outside
- ~ sound("six-feet-on-a-staircase")
... 5
Glenda: Which chair? #outside
Beryl: You'll know it. It's got his shape. #outside
... 6
~ sound("a-chair-creaking-upstairs")
... 3
{ glasses == "on":
  Beryl: Those are the ones he lost at bowls. #outside
  Glenda: They turned up. #outside
  ... 2
}
~ tip(8, "his feet")
-> haddock

=== haddock ===
{ clock() < 1220:
  Beryl: I'll find him at half past eight. I'm having a bit of haddock first. #outside
- else:
  Beryl: I'll find him in half an hour. I'm having a bit of haddock first. #outside
}
Glenda: Two haddock, then. #outside
Beryl: Three. #outside #hold
... exactly 3 #hold
Beryl: He always said it'd kill him. #outside
~ leaves("one slipper, nearly new")
-> END

// ---- When the drive butts in. Until "He's dead" has been said, nobody gives it away. After the_front, nobody scores a point.

=== on_left ===
{
- not stairs:
  { once:
    - Beryl: Sit up, Barrie.
  }
- the_front:
  ~ sound("a-cardigan-creaking")
  { once:
    - Beryl: Come here, then. #whisper
  }
- not gone_left:
  ~ gone_left = true
  ~ sound("a-cardigan-creaking")
  Glenda: He's leaning your way.
  Beryl: It's a left-hand bend, Glenda.
- the_call:
  ~ sound("a-cardigan-creaking")
  { once:
    - Glenda: He's gone over to you.
      Beryl: It's not my Sunday.
    - Beryl: I've got him.
      Glenda: I know you have.
  }
- else:
  ~ sound("a-cardigan-creaking")
  { once:
    - Beryl: Get off, Barrie. I'm talking.
  }
}
-> DONE

=== on_right ===
{ stairs:
  {
  - the_front:
    { once:
      - Beryl: You have him for a bit.
    }
  - not gone_right:
    ~ gone_right = true
    Glenda: Sorry. He's come over to me.
    Beryl: He's not come over, he's fallen over.
  - the_call:
    { once:
      - Beryl: That'll be Thursday.
      - Glenda: Sorry, Beryl.
        Beryl: You have him. I had him on the last one.
    }
  }
}
-> DONE

=== on_smooth ===
{ the_call:
  { once:
    - Beryl: Lovely and steady, this. He'd have dropped right off.
      ... 2
      Glenda: That's what I thought he'd done.
  }
}
-> DONE

=== on_hard_corner ===
{ stairs:
  { once:
    - Beryl: He's in my handbag! #shout
    - Glenda: I've got his collar! #shocked
  }
}
-> DONE

=== on_hard_brake ===
{ stairs:
  { once:
    - Beryl: Catch him! #shout
      Glenda: I've got a sleeve! #shocked
    - Beryl: He was never in this much of a hurry to get home.
    - Glenda: His glasses! #shocked
  }
}
-> DONE

=== on_bump ===
{ stairs:
  { once:
    - Glenda: He nodded! #shocked
      Beryl: That's the road.
    - Glenda: He's done it again! #shocked
      Beryl: He's being polite.
  }
}
-> DONE

=== on_crash ===
{ stairs:
  { once:
    - Beryl: Is everybody all right? #shocked
      Glenda: Nearly everybody.
    - Beryl: Driver. We've already had one today.
  }
}
-> DONE

=== on_airborne ===
{ stairs:
  { once:
    - Glenda: He went up! #shocked
      Beryl: He's come down again.
  }
}
-> DONE

=== on_red_light ===
{ stairs:
  { once:
    - Beryl: Don't get us stopped, driver. He's got no answer for them.
  }
}
-> DONE

=== on_speeding ===
{ stairs:
  { once:
    - Beryl: You can't save him, driver.
  }
}
-> DONE

=== on_stuck ===
{ stairs:
  { once:
    - Beryl: Take your time, driver. He is.
  }
}
-> DONE

=== on_lost ===
{ stairs:
  { once:
    - Beryl: This isn't the way.
      Glenda: It's nice, though. Being out.
  }
}
-> DONE

=== on_near_harley_street ===
{ stairs:
  { once:
    - Glenda: I had his knee done, along there.
      Beryl: I thought that was the Epsom salts.
  }
}
-> DONE

=== resume ===
{ stairs:
  { once:
    - Beryl: Sit up straight, Barrie.
    - Glenda: Sorry. Where were we?
    - Beryl: There. As you were.
  }
}
-> DONE

=== lull ===
{
- the_front and not held:
  ~ held = true
  Glenda: Shall I hold his hand?
  ... 2
  Beryl: You take that one.
- stairs:
  { once:
    - Glenda: They say they can still hear you.
      Beryl: That's comas, Glenda.
    - Glenda: He's got a bit of colour back.
      Beryl: That's the brake lights.
    - Glenda: Has he got a middle name?
      Beryl: You've had him twenty-six years.
      Glenda: It never came up.
  }
}
-> DONE

=== gives_up ===
Beryl: Pull in anywhere, driver. We'll walk him home. There's hundreds like it tonight.
-> DONE
