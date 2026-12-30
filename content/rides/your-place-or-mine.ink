# title: Your place or mine
# about: Dani and Cal cannot keep their hands off each other until somebody mentions the rent.
# month: 2
# shift: night
# order: 1
# time: 19:45
# passengers: dani, cal
# pickup: old-street
# via: golden-lane, goswell-baths
# dropoff: exmouth-market
# minutes: 7
# weather: fog
# goal: wait 40 See if anybody's in
# satnav: Please select one destination.
# keeps: flat_warned, cal_bag
# off: flat_warned = true
# off: cal_bag = true

// They met over the eggs at one o'clock and they really do like each other. Each of them tells the driver so,
// sideways, while the other one is out of the cab. Nobody tells them. The flat does not exist.
// Cal says sorry to things. Dani writes what things say.
// It goes yours, mine, ours. What stops them is not each other, it is getting what they want: by the end there is a lease in the way.
// "Nobody overnight" is what is wrong with the baths, and Graham's lilo is how you know when it starts. In November she is down on a form as one.

VAR flat_warned = true         // you told them to go and see it first. false if you said anything else, or nothing
VAR cal_bag = false            // true once he has been sick in the tote bag. It is still in the cab for the next fare

Dani: Yours or mine? Yours or—
Cal: Whichever's nearest.
Dani: Driver, whose is nearest?
* Where do you both live?
  Dani: No idea. We only met at one.
* Whose is tidiest?
  Cal: Hers.
  Dani: You've never seen mine.
  Cal: You've not seen mine.
* ...
  Dani: Correct. You can't hear us. You're in the front.
- Dani: Mine, then. Golden Lane. And I'm not being funny, but quickly.
~ sound("kissing-and-a-seat-belt-not-going-in")
-> the_eggs

=== the_eggs ===
... 6
Dani: We met over the eggs, driver. Bottomless brunch. They put the chairs up round us.
... 4
Cal: Dani? Can I borrow your bag?
Dani: 'Course. What for?
~ sound("somebody-being-sick-in-a-tote-bag")
~ cal_bag = true
... 3 #hold
Cal: Sorry. #sick #hold
Dani: It's fine. #hold
Cal: No, I was talking to the bag. #hold
... 2
Dani: It was free with a podcast.
Cal: Is it any good?
Dani: It's about boundaries.
* It's sixty quid if that leaks.
  Dani: It's organic cotton. #scared
  Cal: Is that good?
  Dani: It's breathable.
* [Pass back a carrier bag.]
  Cal: Oh, thank you. #sick
  Dani: Which of them are you talking to?
  Cal: Both of them.
* ...
  Dani: Is the driver all right?
  Cal: The driver's not breathing in.
- -> yoghurts

=== yoghurts ===
... 10
Cal: What is it you do again? Is it the backs of something?
Dani: Yoghurts. "Eat me soon, I'm not getting any younger." That's me.
Cal: I've had that one! I said sorry to it. #shocked #hold
... 2 #hold
Dani: You said sorry to my yoghurt? #whisper
Cal: I'd been at my mum's all week.
... 3 #hold
Dani: Driver, does this go any faster?
... at golden-lane
-> golden

=== golden ===
Dani: That's me, with the lights on. Wait there. I'll see who's in.
~ gets_out("dani")
~ sound("cab-door")
... 5
Cal: I'd only gone in to get out of the fog. It was packed. She budged her eggs up.
... 5
Dani: They're all in! In a circle! With a fucking whiteboard! #outside #whisper #clean They're all in! In a circle! With a whiteboard!
... 2
Dani: It's the house meeting. It was meant to be Thursday. #outside #whisper
... 3
Dani: "One, bins. Two, cheese. Three, cheese, matters arising." #outside
... 2
Dani: "Four, Dani." #outside #shocked
... 2
Dani: I've only ever been Any Other Business. #outside
Cal: What did you do?
Dani: There's forty-eight yoghurts on Tabitha's shelf. She's seen me. Drive! #outside
~ gets_in("dani")
~ sound("cab-door-shuts")
-> the_deep_end

=== the_deep_end ===
... 3
Dani: We can't go in there. I'm item four.
Cal: Mine, then. It's only Goswell Road. The old baths.
... 3
Cal: I'm a guardian. It's got to be kept empty, so I live in it.
Dani: You've got a pool? #happy #hold
Cal: There's no water in. I'm in the deep end. It's more private. #hold
... 3 #hold
Dani: Who's in the shallow end?
Cal: Graham. He's got the steps.
... 15
Dani: What do you do of a morning? #hold
Cal: Climb out.
... 20
Cal: There's a few rules. No candles. Nobody overnight.
Dani: When does it start, overnight?
Cal: When Graham's blown his lilo up.
... 2
Dani: Driver, how long have we got?
* It's early yet.
  Dani: That's loads. #happy
* Ask Graham.
  Cal: He does it by mouth. He's got asthma.
  Dani: I like Graham.
* ...
  Cal: It squeaks. When it stops squeaking, that's overnight.
- ... at goswell-baths
-> the_baths

=== the_baths ===
Cal: That's me, behind the chain. It's one of these keys.
~ gets_out("cal")
~ sound("a-very-big-bunch-of-keys")
... 4
Dani: He's saying sorry to the padlock, look. #happy
... 3
Dani: If you had to put something on the back of him, what would you put?
* May contain egg.
  Dani: Not any more.
* Store upright.
  Dani: "And away from brunch." You could do this.
* ...
  Dani: It's hard, isn't it? You only get the one line.
- ... 2
Dani: I'd put "Nothing added." #whisper
... 2
~ sound("a-big-iron-gate")
Cal: It's open! Mind the footbath! #outside #happy
... 5 #hold
Dani: How much d'you pay for that?
Cal: What, a month? Five-eighty. #outside
... 2
Dani: All in? #whisper
Cal: All in. #outside #whisper
... 3 #hold
Dani: Get back in the cab.
~ gets_in("cal")
~ sound("cab-door-shuts")
Dani: Exmouth Market, please. I need a table and a pen.
-> the_sum

=== the_sum ===
... 4
Cal: Was it the footbath?
Dani: I pay eleven-fifty. For a room. It's got a window. On to the bathroom.
... 2
Cal: Has it got a blind?
Dani: It's on their side.
... 4
Cal: That's seventeen-thirty. You and me. #hold
... 4 #hold
Dani: Don't say that if you don't mean it. #whisper
Cal: There's something on my phone. I've had it since Christmas. Some nights I just look at it.
... 3
Dani: Is that a hob? #whisper
Cal: Four rings. #whisper
... 2
Dani: "W2. One bed. Own front door. Seventeen hundred. Suit couple."
Cal: You'd have thirty quid over.
Dani: For what?
Cal: Candles.
... 3
Dani: I'll do the talking.
Cal: Sorry.
-> hello_you

=== hello_you ===
~ sound("phone-ringing-at-the-other-end")
... 3
Julian: Hello, you. #phone
Dani: Hiya. It's about the flat. We're a couple.
Julian: Of course you are. I can hear it. How long have you two had each other? #phone
Dani: Three years—
Cal: Since the eggs.
... 2 #hold
Julian: When you know, you know. And it's Valentine's tomorrow. #phone
Julian: It's only a twelve-month contract. Two months up front. #phone
Dani: That's not legal any more.
Julian: You're so right to ask. #phone
... 2
Dani: Thank you.
Julian: Have a little think. I'm Julian. I'm always here. #phone
~ sound("phone-hang-up")
... 2 #hold
-> custard

=== custard ===
Dani: That voice. I'd put that on a custard.
* I'd go and see it first, if I was you.
  ~ flat_warned = true
  Cal: There's photos.
  Dani: No. That's fair. "See inside for details."
* Don't hang about. It'll go.
  ~ flat_warned = false
  Cal: I can be packed in four minutes.
* ... #10s
  ~ flat_warned = false
  Dani: See? Nothing wrong with it. The driver would've said.
- ... 12
Dani: What colour's the front door?
Cal: They've not done a photo of that.
... 8
-> arriving

=== arriving ===
Cal: Just here's fine. By the caff.
-> kerb

=== kerb ===
... 2
Dani: We can't now, can we?
... 2
Cal: God, no. It's a twelve-month contract.
... 4 #hold
Cal: Shall we shake on it?
... 5 #hold
Dani: I'll need that back, Cal.
Cal: Sorry.
... 3
Cal: I'll see if they've got a pen.
{
- smooth():
  ~ tip(6, "not a drop spilled")
- bumps() > 3 or crashes() > 0:
  ~ mess(3)
}
~ gets_out("cal")
... 3
* He's holding the door for you.
  Dani: Don't. It's got its own front door.
* [Hold up the tote bag.]
  Dani: You keep it. It's very good on boundaries.
* ...
  Dani: Four rings, driver. Four.
- ... 2
Cal: Dani! They've got your yoghurt! #outside #happy
... 2
Dani: Don't touch it! It might be somebody's! #shout
~ gets_out("dani")
~ leaves("a tote bag from a podcast. It isn't empty")
-> END

// ---- When the drive butts in. Nobody mentions the bag, or says sorry to anything, until he has said sorry to the bag.
// From "Was it the footbath?" to the end of the call it is only them and the flat.

=== on_hard_brake ===
{
- not aboard("cal") or not aboard("dani"):
- not the_eggs:
  { once:
    - Dani: That was a tooth! #shocked
      Cal: It's all right. It was mine.
  }
- hello_you and not custard:
  { once:
    - Cal: Sorry! Not you. The door.      // to Julian, about the cab
  }
- the_sum and not custard:                // they are doing a sum. Leave them be
- yoghurts:
  { once:
    - Cal: It moved. The bag moved. #scared
    - Dani: Hold it level! #shout
  }
}
-> DONE

=== on_crash ===
{ yoghurts and aboard("cal"):
  { once:
    - Cal: Sorry, everybody! #shout
  }
}
-> DONE

=== on_bump ===
{ yoghurts and aboard("cal") and aboard("dani") and (custard or not the_sum):
  { once:
    - Dani: Is it still in there? Don't look. Is it?
    - Cal: Sorry, bag.
  }
}
-> DONE

=== on_smooth ===
{ yoghurts and aboard("cal") and aboard("dani") and not the_baths and crashes() == 0:
  { once:
    - Dani: You're actually really good at this, driver. It's not even sloshing.
  }
}
-> DONE

=== on_savoy ===
{ yoghurts and aboard("cal") and (custard or not the_sum):
  { once:
    - Cal: Please don't let it go round. #sick
  }
}
-> DONE

=== on_hard_corner ===
{ yoghurts and aboard("cal") and aboard("dani") and (custard or not the_sum):
  { once:
    - Dani: It's leaning! Lean the other way! #shout
      Cal: Sorry! Which?
  }
}
-> DONE

=== on_stuck ===
{
- not aboard("cal") or not aboard("dani"):
- the_sum and not custard:
- the_deep_end:
  { once:
    - Dani: That meter's on more an hour than I am.
  }
- yoghurts:
  { once:
    - Dani: Can we have a window? #sick
      Cal: I didn't like to ask.
    - Dani: We could walk it.
      Cal: I couldn't.
  }
}
-> DONE

=== on_lost ===
{ aboard("cal") and aboard("dani") and (custard or not the_sum):
  { once:
    - Dani: Is this near yours or mine?
      Cal: It's not near anybody's.
  }
}
-> DONE

=== resume ===
{ aboard("cal"):
  { once:
    - Cal: Sorry. Go on.
  }
}
-> DONE

=== lull ===
{
- not aboard("cal") or not aboard("dani"):
- custard:
  { once:
    - Dani: It's all in the full stops. "One bed. Own front door." He's let it breathe.
  }
- the_baths:                    // they are busy
- the_deep_end:
  { once:
    - Cal: Graham won't sleep out of his depth.
  }
- yoghurts:
  { once:
    - Cal: Do you do the lids?
      Dani: Lids is a different team.
    - Dani: I did a kefir last week. You can't promise anything on a kefir. Legal go mad.
  }
}
-> DONE

=== gives_up ===
{ not custard:
  ~ flat_warned = false         // you never got the chance to say it
}
{
- hello_you and not custard:
  Dani: Stop anywhere, driver. I'm on the phone. #whisper
- aboard("cal") and aboard("dani"):
  Dani: D'you know what, driver? We'll get out and ask somebody.
  Cal: Sorry.
- aboard("cal"):                // she is out on Golden Lane
  Cal: I'll hop out with her, driver. Sorry.
- else:                         // he is at the gate
  Dani: I'll get out here, driver. He's nearly got it open.
}
-> DONE
