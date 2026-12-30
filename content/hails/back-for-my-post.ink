# title: Only back for my post
# about: Jess left her own hen night in May. She is off the Hull train, with her hair cut off.
# passengers: bride
# cast: Jess = bride
# from: kings-cross
# to: street
# when: sep, night
# once: yes

// See escape-room: Craig, the groom, watched where her phone went. She gave it to his mother and walked out.
// Pat's sister in Hull has a chip shop. Shaz, at Lost Property, has been taking in her post and has not asked where she lives.
// She is hoarse because she shouts numbers for a living now. She never used to shout. Nobody points that out.

VAR jess_phone = "not here"   // from escape-room: "yours" (you drove it round all night), "seat" (she left it with you), "pat" (it stayed in the handbag)
VAR on_the_coat = false       // this ride only: she knows what it says on her back
VAR on_the_job = false        // this ride only: we know about the chip shop

{
- jess_phone == "yours": -> my_night_out
- jess_phone == "seat": -> left_on_the_seat
- jess_phone == "pat": -> big_asda
- else: -> not_here
}

=== my_night_out ===
Jess: Pat said look for the one with the smell. You had my phone, in May. Where did I go?
* Twice round the Palace, then Soho.
  Jess: Did I? I bet I was drunk. #happy
* All over. You didn't stop till six.
  Jess: Good. Did I have a nice time?
* ...
  Jess: You don't have to say. I just like to think of me out.
- -> hull

=== left_on_the_seat ===
Jess: Pat said look for the one with the smell. Did I leave a phone in here, in May?
* It rang sixty-one times.
  Jess: Is that all? He must have had an early start.
* I handed it in.
  Jess: I know. My friend charges it up for him. She says it gives him something to do.
* ...
  Jess: I don't want it back. I only wondered if it was still going.
- -> hull

=== big_asda ===
Jess: Pat's still got my phone, you know. She takes it round the big Asda.
* What for?
  Jess: So he can watch me shop. #laugh
* Who's Pat?
  Jess: My mother-in-law. Nearly. We got on ever so well, the last day.
* ...
  Jess: He thinks I've moved into the big Asda.
- -> hull

=== not_here ===
Jess: You haven't found a phone in here, have you? In May?
* What's it look like?
  Jess: It rings. That's mostly what it does.
* No. Sorry.
  Jess: Good. Don't look.
* ...
  Jess: That's all right. I ask all of you. I just like hearing no.
- -> hull

=== hull ===
... 22% 30
Jess: I'm only back for my post. I've got a job in a chip shop. I shout the numbers.
~ on_the_job = true
{ shuffle:
  - Jess: I went up in a veil and a hi-vis. The guard asked me what was wrong with the engine.
  - Jess: Nobody stops you, in a hi-vis. At Doncaster they asked me which platform.
}
* What did you say?
  Jess: I said, "Give it ten minutes." I got thanked.
* Who did your hair?
  Jess: Pat's sister. With the fish scissors.
* ...
  Jess: It's shorter at the back. That's not a style. The phone went.
- ... 60% 40
Jess: Nobody knows where I am. #happy
... 3
Jess: It's lovely.
* It's on the back of your coat.
  ~ on_the_coat = true
  Jess: What is?
  ... 2
  Jess: Oh, for fuck's sake. "Hull's Premier Haddock." #shocked #clean Oh, for God's sake. "Hull's Premier Haddock."
* I won't tell anyone.
  Jess: You can tell them I'm all right. Don't tell them I'm good at it.
* ...
  ~ on_the_coat = true
  Jess: You're reading my coat. What's it say?
  ... 2
  Jess: Oh, bloody hell. It says Hull. #shocked
- -> kerb

=== kerb ===
{ on_the_coat:
  ~ sound("an-anorak-being-turned-inside-out")
  ... 3
}
Jess: That's Shaz, with the bag. She's had all my post sent to Lost Property.
Jess: She's got me down as an umbrella.
* Doesn't she ask where you live?
  Jess: She said, "I'll put 'awaiting collection'."
* She's looking the wrong way.
  Jess: She's looking for hair.
* ...
  Jess: She's not seen me. She's looking for hair.
- ... 2
~ gets_out("bride")
~ tip(3, "in fifty-pences, with a bit of batter")
Jess: Number seventy-two! #outside #shout
... 3
Shaz: That's me! #outside #happy
-> END

=== on_hard_brake ===
{ on_the_job: Jess: Two cod, one— Sorry. I do that now, when I'm frightened. #shout }
-> DONE

=== lull ===
{ on_the_job:
  { once:
    - Jess: I'd never shouted before. I'm the best they've had. There's a man comes in from Goole.
    - Jess: Nobody's asked me anything since May. Only salt and vinegar.
  }
}
-> DONE

=== on_stuck ===
{ on_the_job:
  { once:
    - Jess: We'd have a queue out the door by now. I'd be on ninety-four.
  }
- else:
  { once:
    - Jess: I don't mind. He never could stand me sitting still. I'm getting quite good at it.
  }
}
-> DONE
