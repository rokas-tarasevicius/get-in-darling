# title: Global pressures
# about: The Tube is shut, interest rates are up, and Mo knows how the one did the other.
# passengers: mo
# to: pub, street
# when: night
# keeps: mo_custard

VAR mo_custard = false      // true once he has told you about the custard

// The sugar is true. In 2014 wet concrete got into a Victoria line signal room, and they bought bags of it to stop it setting.

Mo: Tube's still shut, then. Concrete in the signals, this time.
* Concrete?
  Mo: Wet concrete. It's got my sugar in it.
* It's been lovely for me.
  Mo: You've not got a mortgage, then.
* ...
  Mo: You've heard about the concrete. You've not heard about the sugar.
- ... 2
Mo: Two men in hard hats came in my kitchen. They wanted my sugar.
Mo: It stops concrete setting. They'd already done the shops.
* And you gave it to them?
  Mo: It was for the Victoria line.
* What, all of it?
  Mo: Every bag. One of them saluted.
* ...
  Mo: You'd have done the same. I can see it in your face.
- ... 35%
-> the_bank

=== the_bank ===
Mo: I do the lunches at the Bank of England. No sugar, no custard.
Mo: There's nine of them decide the interest rates. They had their crumble dry.
{ shuffle:
  - Mo: One looked in the jug. Then they all looked in the jug.
  - Mo: One said, "Is there no custard?" Another one said, "What, anywhere?"
  - Mo: Nobody said a word. One of them put his jacket back on.
}
... 70%
Mo: It was rhubarb, and all.
-> kerb

=== kerb ===
Radio: Interest rates are up tonight. The Bank has blamed global pressures.
... 2
Mo: It was custard. #sad
~ mo_custard = true
~ tip(-1, "global pressures")
* You can't blame yourself.
  Mo: That's what I said in 2008.
* You ought to tell somebody.
  Mo: Then they'd ask me about 2008.
* ...
  Mo: That's the face they had in 2008.
- ... 2
Mo: The oven went. #whisper
-> END

=== on_bump ===
{ the_bank:
  Mo: That'll be the pound.
}
-> DONE

=== lull ===
Mo: You've not eaten. It's all round your eyes.
-> DONE

=== on_stuck ===
{ once:
  - Mo: That'll be the concrete.
  - Mo: Somebody's run out of something. It's always that. It's never what they tell you.
}
-> DONE
