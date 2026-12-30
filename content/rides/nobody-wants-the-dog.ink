# title: Nobody Wants the Dog
# about: A ransom in the fog that only ever comes down, and Dave gets the dog.
# month: 2
# shift: day
# order: 1
# time: 07:00
# passengers: jules
# pickup: vincent-square
# via: lambeth-bridge
# dropoff: lambeth-walk
# weather: fog
# minutes: 6
# keeps: kez_door

// Jules has the whole two thousand on his knee and would like you to be late. He never says so. Everything he says before the bridge
// has to sound like grief the first time, and like guilt when you think back. Do not play it well rested. The yawns will do that.
// She was waiting at that door for Jules. Nobody says so. Dave works nights and so does she. Nobody says that is why.
// Kez gets in half way, so he is not in the header: he would be in the mirror from the start.
// The price comes out of the fog while you are still rolling. Jules gets out on the bridge, or the game lets the cab go half way through.
// He and Kez have to get back in together, or the game lets the cab go without Kez.
// Dave has told Kez that you are his wife. Kez believes it to the end.
// From here on Dave calls her the Asset, and so does everybody.

VAR kez_door = false     // true if you have seen what she did to the door on Lambeth Walk. Carl Dacres mends it at dinner time
VAR crawled = false      // this ride only: you were asked to come up slowly, while you still could
VAR crept = false        // this ride only: and you did
VAR in_place = false     // this ride only: you had already pulled up in the middle when the shouting started
VAR since = 0            // this ride only: when he began waiting for you to get there

Jules: Lambeth Bridge, please. The exact middle. I'm to come alone, but I shouldn't think you count.
* What's in the middle?
  Jules: Somebody with a holdall. It's a ransom.
* You're looking well, sir.
  Jules: Am I? #happy
  ... 1
  Jules: I've had a ransom note. #sad
* ...
  Jules: It's a ransom. One doesn't know what to wear.
- Jules: They've had her a fortnight. I'm in bits.
~ sound("an-enormous-yawn")
... 3
Jules: Excuse me. Devastated.
... 6
Jules: Two thousand pounds. The bank asked what it was for. I said a kitchen.
... 8
Jules: I did put posters up.
... 2
Jules: Quite high.
... 9
Jules: Is there a grace period, do you know? If one's late?
* Not with a ransom.
  Jules: No. One wouldn't want to keep them. #sad
* They'll wait for two grand.
  Jules: Will they? #sad
* ...
  Jules: I only ask.
- ... 10
-> no_names

=== no_names ===
~ sound("phone-buzzing-beside-you")
... 2
Dave: Butter. It's Dave. I've got the phone in a crisp packet. #phone #whisper
Dave: That's so they can't hear us. Can you hear me? #phone #whisper
... 2
Dave: Lad's got in with a holdall. It's barking. #phone #whisper
Dave: Lambeth Bridge, he says. I have waited my whole life for this. #phone #whisper
* I've got a man with an envelope.
  Dave: Course you have. Don't look at him. #phone #whisper
* I'm working, Dave.
  Dave: That's what you'd say if you had the money. #phone #whisper
* ...
  Dave: You can't talk. You've got the money. Cough for yes. #phone #whisper
  ~ sound("an-enormous-yawn")
  ... 3
  Dave: Was that a cough? #phone #whisper
- { time_for(20):
  Dave: We're at the far end, by the pineapples. #phone #whisper
  Jules: What pineapples?
  Dave: On top of the posts. Nobody ever looks up. That's what they rely on. #phone #whisper
}
... 3
Dave: Semi-skimmed. Yes, love. #phone
... 1
Dave: He looked at me. I've told him you're the wife. #phone #whisper
... 5
Dave: If she's wearing a wire, we abort. #phone #whisper
Jules: She's a dachshund.
Dave: That's who I'd send. #phone #whisper
... 8
-> walking_pace

=== walking_pace ===
... near lambeth-bridge 240
{
- near("lambeth-bridge") and not stopped():
  Dave: You'll have MI5 on the corner. Don't wave. They're not the friendly ones. #phone #whisper
  Dave: Now come up slow. Walking pace. #phone #whisper
  ... last 760 15
  ~ crawled = true
  ~ goal("slow 12 Walking pace. You can see forty feet")
- near("lambeth-bridge"):
  Dave: Is that you, in the middle? You're early. That's how they spot you. #phone #whisper
  ... 2
- else:                                  // a long way off. Nobody shouts till we get there
  ~ since = clock()
  ... at lambeth-bridge 420
  ~ in_place = true
}
{ since > 0 and clock() - since > 26: -> had_enough }
-> the_price

=== the_price ===
~ sound("one-bark-in-the-fog")
... 1
Jules: Oh, God. That's her. #sad
Dave: Confirm visual on the sausage. #phone #whisper
Kez: Fifteen hundred! #outside #shout
Jules: You said two thousand! #shout
Kez: That was before we'd had her! #outside #shout
... 2
Kez: A thousand, then! She's eaten a door! #outside #shout
Jules: Only the one? #shout
Kez: Five hundred! She bit my nan! #outside #shout
Jules: On the ankle? #shout
Kez: Yeah! #outside #shout
Jules: That's just hello! #shout
... 1
Kez: Two hundred! And I'll chuck in the bed! #outside #shout
{ not in_place:
  ~ since = clock()
  ... at lambeth-bridge 420
}
{ clock() - since > 26: -> had_enough }
-> the_exchange

=== the_exchange ===
{ crawled and winning("slow"):
  ~ crept = true
}
~ no_goal("slow")
~ gets_out("jules")
... 3
Jules: Tell him I need more time. To raise it. #outside #whisper
* He needs more time!
  ... 1
* He's got it on him!
  Jules: I have not! #outside #shocked
  Kez: I don't want it! #outside #shout
* ...
  Jules: Don't look at me like that. I had breakfast. Sitting down. #outside #whisper
- ... 1
Kez: Fuck it! It's free! #outside #shout #clean Forget it! It's free!
... 1
Kez: Sorry! #outside #shout
... 2
Kez: Please, though! It's five years for a dog! I've got college! #outside #shout
... 2
Kez: She won't come out with them lights on! #outside #shout
... lights-off 8
{ did("lights-off"):
  Dave: Beautiful. I've come over all dizzy. I love it. #phone #whisper
- else:
  Dave: Leave them on. Make her sweat. I've come over all dizzy. #phone #whisper
}
~ sound("tiny-claws-on-a-road")
... 2
Dave: Sausage is walking. #phone #whisper
... 2
Dave: I've lost her. Have you got her? #phone #whisper
Jules: She's four inches high! #outside #shout
... 3
Dave: She's on the white line. She's sat down. #phone #whisper
... 2
Dave: She's looking at your fella. #phone #whisper
Jules: Nobody say "walkies". #outside #whisper #scared
... 3
Dave: She's looking at the lad. #phone #whisper
Kez: Don't look at me! Look at him! #outside #shout
... 4
Dave: She's looking at me. #phone #whisper
... 3 #hold
~ sound("a-cab-door-in-the-fog")
... 2 #hold
Dave: Butter. She's got in. #phone #shocked
* Drive, Dave!
  Dave: Drive. Yes. Sausage secured. Moving. No lights. #phone
* She's yours, Dave.
  Dave: Is she? #phone #happy
  ... 2
  Dave: Sausage secured. Moving. No lights. #phone
* ...
  Dave: Say nothing. Quite right. Sausage secured. No lights. #phone #whisper
- ~ sound("a-cab-leaving-in-a-hurry")
... 3
Kez: That was my cab! #outside #shout
... 4
Jules: Do you want a lift? #outside #shout
... 2
~ gets_in("jules")
~ gets_in("kez")
~ sound("cab-door")
... 2
Kez: Sorry about your dog.
Jules: No, no. Sorry about my dog.
-> two_in_the_back

=== two_in_the_back ===
... 2
Kez: Lambeth Walk, please. I could walk it. I should walk it. #sad
{ did("lights-off"):
  Kez: Can we have the lights back on? I'm not good in the dark now. #scared
  ... lights-on 8
}
... 3
Kez: Does she do that noise with you? When you turn the light off?
Jules: I stopped turning it off.
... 5
Kez: Are you the wife?
* Semi-skimmed.
  Kez: Yeah, he was well worried about the milk.
* Do I look like his wife?
  Kez: I dunno. He's got a crisp packet on his ear.
* ...
  Kez: He talks about you all the time. In a whisper.
- ... 5
Kez: She ate my coursework. What do I tell them?
Jules: She did my sister's wedding.
Kez: What, all of it? #shocked
Jules: From the knees down.
{ time_for(30):
  ... 6
  Kez: That was a fire door, that door. They're meant to last thirty minutes.
  Jules: What did she do it in?
  Kez: Twenty.
}
... 6
Kez: What's her name? We just called her No. #hold
Jules: So did I.
... 9
Kez: She sat at that door, though. Every night. Nine o'clock.
... 3 #hold
Jules: That's when I get in. #hold
... 5 #hold
Kez: Then she ate it.
... 8
-> need_to_know

=== need_to_know ===
~ sound("phone-buzzing-beside-you")
... 2
Dave: She's gone spark out on me foot, Butter. Is she meant to? #phone #whisper
Kez: She don't sleep. She's up all night, that dog.
... 2
Dave: I'm generally off by now meself. #phone #whisper
... 4
Dave: What's she answer to? #phone #whisper
* No.
  Dave: Fair enough. Need to know. #phone #whisper
* She doesn't.
  Dave: Won't talk. Good girl. #phone #whisper
* ...
  Kez: No! #shout
  Dave: Fair enough. Need to know. #phone #whisper
- Dave: She's the Asset, then. Till I find out who she's working for. #phone #whisper
-> arriving

=== arriving ===
{ aboard("kez"):
  Kez: Just here. You don't have to stop properly.
- else:
  Jules: Anywhere. Anywhere at all. #happy
}
-> kerb

=== kerb ===
{ not aboard("kez"): -> a_bit_set_aside }
{ crept:
  ~ tip(4, "four inches high, and you never touched her")
}
... 1
{ not gives_up:                        // they got tired of you first: no door to look at
  Kez: That's us. With the hole in.
  ~ kez_door = true
  ... 2
  Jules: Gosh. You can see where her ears went. #sad
  ... 3
}
Kez: D'you want the bed? Most of it's in the bag.
Jules: God, no.
~ sound("a-fat-envelope-tearing")
... 2
Jules: That's forty. For the door.
Kez: How much is in there? #shocked
Jules: Nineteen hundred and sixty.
... 3
Jules: You did say it was free.
... 3
~ gets_out("kez")
~ sound("cab-door")
... 2
Kez: Your husband. Where's he park up? #outside
* Temple Place. The green hut.
  Kez: I'm only asking. #outside
* She bit your nan.
  Kez: I know she did. #outside
  ... 2
  Kez: Is it that green hut? #outside
* ...
  Kez: Is it that green hut? I'm only asking. #outside
- ... 2
Kez: Tell him ham. #outside
~ tip(10, "out of the ransom")
~ leaves("a dog bed, most of it")
... 1
~ sound("a-dog-bed-landing-on-the-back-seat")
... 3
Jules: Oh. He's left the bed.
... 4
Jules: I'd better walk. I shan't sleep a wink. #sad #hold
... 1 #hold
~ sound("an-enormous-yawn")
... 3
-> END

// ---- You took so long over it that Kez went home

=== had_enough ===
~ no_goal("slow")
~ sound("phone-buzzing-beside-you")
... 2
Dave: Abort, Butter. He's had enough. He's legged it. #phone #whisper
Jules: What, with her? #shocked
Dave: No. She's in the front. She's got me sandwich. #phone #whisper
... 3
Jules: Oh, what a shame. #happy
... 4
Jules: I'll hop out here, I think. I've so much energy. It's awful.
~ reroute("here")
-> arriving

=== a_bit_set_aside ===
Jules: That's for you. I'd set a bit aside.
~ tip(20, "out of the ransom")
~ leaves("thirty LOST posters, as good as new")
... 3
Jules: I'll never drop off. #sad #hold
... 1 #hold
~ sound("an-enormous-yawn")
... 3
-> END

// ---- When the drive butts in. Before the bridge he sounds worried. On the bridge neither of them is aboard.

=== on_speeding ===
{ aboard("jules") and not the_price: Jules: He did say seven. He didn't say early. }
-> DONE

=== on_lost ===
{
- aboard("kez"):
  Kez: This isn't Lambeth Walk. I'm not complaining.
- aboard("jules") and not the_price:
  Jules: This isn't the way. No, no. Carry on.
}
-> DONE

=== on_stuck ===
{ aboard("jules") and not the_price: Jules: He won't wait, will he? #sad }
-> DONE

=== on_savoy ===
{
- aboard("kez"):
  Kez: We're not going back for her? #scared
- aboard("jules"):
  Jules: Are we going home? #shocked
}
-> DONE

=== on_crash ===
{
- aboard("kez"):
  Kez: I deserved that.
- aboard("jules"):
  Jules: I think I've done my neck. I can't possibly go now. #sad
}
-> DONE

=== on_hard_brake ===
{
- aboard("kez"):
  Kez: That's just how she got my nan!
- aboard("jules"):
  Jules: What was that? Was it low?
}
-> DONE

=== on_bump ===
{
- aboard("kez"):
  Kez: I still look before I put my feet down. #sad
- aboard("jules") and not the_price:
  Jules: Shh! You'll wake the— Sorry. #whisper
}
-> DONE

=== on_street_old_paradise_street ===
{ aboard("kez"): Kez: This is Old Paradise Street. It's just the name. }
-> DONE

=== resume ===
{
- aboard("kez"):
  Kez: Sorry. I was talking. Sorry.
- aboard("jules") and not the_price:
  Jules: Where was I? In bits.
}
-> DONE

=== lull ===
{
- aboard("kez"):
  { once:
    - Kez: I only wanted my theory test. It's twenty-three quid. My mate said say two grand.
    - Kez: I told college I had a cough. It kept barking.
  }
- the_price and not the_exchange and not had_enough:   // you are taking your time, and so she is getting cheaper
  { once:
    - Kez: One-fifty! #outside #shout
    - Kez: A hundred! She's looking at me! #outside #shout
  }
- aboard("jules") and not had_enough:
  { once:
    - Jules: I read a book on Thursday. A whole one.
      ... 2
      Jules: Out of grief. #sad
    - { no_names: Dave: He wants to put her on the floor. I said, keep your hands where I can see them. #phone #whisper }
    - Jules: I've bought a rug. It's no comfort. #sad
  }
}
-> DONE

=== gives_up ===
{
- aboard("kez"):
  Kez: I'll walk from here. It's only fair.
- had_enough:
  Jules: You needn't even stop.
- aboard("jules"):
  Jules: We're never going to find it, are we? What a pity. #sad
  { no_names:
    ~ sound("phone-buzzing-beside-you")
    ... 2
    Dave: Nobody's turned up, Butter. She's got in the front with me. #phone #whisper
  }
}
-> DONE
