# title: Just drive
# about: She does not say where. There is a man on the pavement who stopped walking because she did.
# passengers: followed-woman
# cast: Woman = followed-woman
# from: street
# to: street
# when: late
# keeps: followed_home, followed_as

// Very quiet, very polite, breath held. Her ordinary voice comes back with "What do I owe you?", and by the end she can shout.
// The phone in her hand has been dead for half an hour. Never make him, on the pavement, funny. The skip is as far as it goes.

VAR followed_home = false      // true once you have got her in through her own front door
VAR followed_as = "nobody"     // "dad" or "mum", what you shouted that night. "nobody" if you only looked at him

{ followed_home: -> wrong_shoes | -> get_in }

=== get_in ===
~ sound("footsteps-stopping-dead-on-the-pavement")
Woman: I can see you, Dad. I'm getting in now.
Woman: Say something. Loud. So he thinks I know you. #whisper
* Get in, it's your dad!
  ~ followed_as = "dad"
  Woman: Sorry, Dad! I've got you on the phone as well! #shout
* Get in, it's your mum!
  ~ followed_as = "mum"
  Woman: Sorry, Mum! I've got Dad on the phone! #shout
* ...
  Woman: No, that's good. Keep looking at him like that. #whisper
- ~ sound("the-doors-locking")
Woman: Could you just drive? #whisper
... 25% 25
Woman: Every time I stopped, he looked in a shop window. One of them was a skip. #whisper
... 45% 40
Woman: This phone died at ten past. I've been telling my dad all about Callum, and there's nobody there.
* What did he say?
  Woman: He said come for Sunday lunch. So now I'll have to go.
* You had me fooled.
  Woman: I had me fooled. I asked him to hang on a sec.
* ...
  Woman: He was so nice about it. He never interrupted once.
- Woman: My real dad would've just said, "Have you got your key?"
... 75% 45
Woman: Is he still there? #whisper
* He's gone.
  ... 2
  Woman: Okay. ...Okay.
* There's only a bus.
  Woman: What number? ...No. Doesn't matter.
* ...
  Woman: You keep checking. Thanks for checking. #whisper
- -> kerb

=== wrong_shoes ===
Woman: It's you! It's all right, nobody's after me! I've just got the wrong shoes on! #happy
* Just drive?
  Woman: No! I've got an address and everything! #laugh
* Same place?
  Woman: Two doors up from it. You're allowed to know, now.
* ...
  Woman: You've still got the look. It's still really good.
- ... 30% 35
Woman: I'm on the phone to my dad. The actual one. It's about a hedge.
* Evening, Dad!
  { followed_as == "mum":
    Woman: He says, who's that? I said, "It's Mum." He's gone ever so quiet. #laugh
  - else:
    Woman: He says, who's that? I said, "It's Dad." He's gone ever so quiet. #laugh
  }
* Did you tell him about Callum?
  Woman: On the Sunday. He put his fork down. He said, "Has he still got your key?"
* ...
  Woman: I told him about you. He wants to know do you do airports.
- ... 65% 45
Woman: He rings whenever I'm out, now. Middle of the night. It's always about the hedge.
-> kerb

=== kerb ===
{ wrong_shoes: -> is_it_on | -> what_do_i_owe }

=== what_do_i_owe ===
~ followed_home = true
Woman: Right. What do I owe you?
* It wasn't on.
  ~ no_charge("it wasn't on")
  Woman: It was. I could see it.
  ... 2
  Woman: Okay. It wasn't.
* Just what it says.
  ~ tip(3, "being normal about it")
  Woman: Great. I'll just tap. That's so normal. #happy
* [Turn the meter off.]
  ~ no_charge("it wasn't on")
  Woman: It's not on. Did you know it's not on? ...Oh.
* ...
  ~ tip(3, "being normal about it")
  Woman: Great. I'll just tap. That's so normal. #happy
- Woman: I'm two doors up, really. I always say one that isn't mine. No offence.
~ gets_out("followed-woman")
~ sound("trainers-walking-and-then-running")
... 4
~ sound("a-front-door-shutting")
... 3
~ sound("an-upstairs-window-going-up")
{
- followed_as == "dad":
  Woman: Night, Dad! #outside #shout #happy
- followed_as == "mum":
  Woman: Night, Mum! #outside #shout #happy
- else:
  Woman: Night, whoever you are! #outside #shout #happy
}
-> END

=== is_it_on ===
Woman: Is it on?
* It's on.
  Woman: Good. I'm paying for the last one as well.
* It wasn't on.
  Woman: Don't you start. I'm paying for two.
* ...
  Woman: It's on. I've been watching it. I'm paying for two.
- ~ tip(12, "the other time")
Woman: Dad says, have I got my key? #laugh
* Well, have you?
  Woman: Oh my God, there's two of you.
* ...
  ... 3
  Woman: Oh, for God's sake, Dad. #shocked
- -> END

=== on_stop ===
{ get_in and not wrong_shoes:
  { once:
    - Woman: Why've we stopped? #scared #whisper
  }
}
-> DONE

=== on_hard_brake ===
Woman: I'm fine. You're fine. Just go.
-> DONE

=== on_stuck ===
{
- wrong_shoes:
  { once:
    - Woman: Dad's got the map out. He wants to know what you're doing on this road.
    - Woman: He says there's a cut-through. He's never been here. #laugh
  }
- else:
  { once:
    - Woman: No, this is good. There's loads of people. #whisper
    - Woman: Sorry. Could we be not moving somewhere else? #whisper
  }
}
-> DONE

=== lull ===
{
- wrong_shoes:
  { once:
    - Woman: He's still on the hedge.
    - Woman: He's moved on to the gutters.
  }
- else:
  { once:
    - Woman: Can we just keep going round? Is that a thing people do? #whisper
    - Woman: It's warm in here. I hadn't noticed I was cold.
  }
}
-> DONE
