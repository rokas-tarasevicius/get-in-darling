# title: Sweet nothings
# about: Scout writes other people's love messages. Tonight two of her customers are meeting.
# passengers: scout
# to: restaurant, pub
# when: night

VAR scout_ran = false      // from going-steady

~ sound("very-fast-typing")
... 2
Scout: Hang on. I'm just being a man called Rodney.
* You don't look like a Rodney.
  Scout: Nor does Rodney.
* Who's Rodney?
  Scout: Fifty-one. Own teeth. He'd led with the teeth.
* ...
  Scout: Ta. He needs to concentrate.
- ... 3
Scout: I do people's dating messages. Four quid a chat. Six if there's feelings.
... 20%
Scout: Rodney had put "transport". He drives the Woolwich Ferry.
... 42%
Scout: He's matched with an Yvonne. She'd put "cleaner".
Scout: She dusts the whale at the Natural History Museum.
... 65%
-> both_of_them

=== both_of_them ===
Scout: I'm Yvonne as well. #hold
* So you're chatting yourself up.
  Scout: Three weeks. We never run out of things to say.
* You seeing anyone yourself?
  Scout: Me? I wouldn't know what to put.
* ...
  Scout: What? We really get on.
- -> kerb

=== kerb ===
Scout: That's them, second table, staring at their phones. What do I put?
* Tell them to put the phones away.
  ~ tip(6, "one message, with feelings")
  Scout: That's good, that. That's six quid.
  ... 5
  Scout: They're talking. I've been dumped. Twice.
* Ask her about the whale.
  ~ tip(4, "one message, about a whale")
  Scout: "How big is it?" Sent.
  ... 5
  Scout: Look at her arms. She's doing the whale. #happy
* ...
  ~ tip(6, "saying nothing, with feelings")
  Scout: Nothing? Yeah. All right. Nothing.
  ... 5
  Scout: She's laughing. What's he said?
  ... 2
  Scout: I never wrote that. #shocked
- ~ leaves("your dating profile, in biro: good listener, always gets you home")
-> END

=== on_hard_brake ===
{ both_of_them:
  Scout: You've made Rodney send a kiss! It's all right. I've sent one back.
- else:
  Scout: You've made Rodney send a kiss! He's not a kisser! #shocked
}
-> DONE

=== lull ===
{ scout_ran: Scout: I've been on one date. It was mainly running. Nine out of ten. }
-> DONE

=== on_stuck ===
{ once:
  - Scout: No, stop there a sec. I've got Rodney halfway through a sentence.
  - Scout: I've just put three dots. I'll leave them on. It drives people wild.
}
-> DONE
