# title: Lot forty
# about: Frank can tell you to the penny what is under his coat. That is what is upsetting him.
# passengers: frank
# to: street
# keeps: frank_vase

VAR frank_vase = false    // true once he has taken his sister the vase
VAR excuse = "zumba"      // this ride only: where she said she was. "zumba" or "ladder"

Frank: I'm not cold. The coat's busy.
* What's in it?
  Frank: Vase. Blue. Eyes front, please.
* That's not alive, is it?
  Frank: We don't do livestock.
* ...
  Frank: Good. Never look keen.
- ... 4
Frank: I'm an auctioneer. That vase is worth four pounds, to the penny.
... 1 #hold
Frank: I've just paid eleven hundred. In Croydon. #sad
* Eleven hundred?
  Frank: Plus buyer's premium.
* You got carried away.
  Frank: Write your limit on your hand, I always say. Mine says twenty.
* ...
  Frank: That's what the room did.
- -> the_vase

=== the_vase ===
... 35%
Frank: Our mum's. My sister put it in the house clearance by mistake.
-> the_batteries

=== the_batteries ===
Frank: Never saw a flower. It's where the batteries lived.
... 65%
{ shuffle:
  - Frank: Rang my sister at lot thirty-eight. "Happy birthday, can't talk, Zumba."
  - ~ excuse = "ladder"
    Frank: Rang my sister at lot thirty-eight. "Happy birthday, can't talk, up a ladder."
}
-> kerb

=== kerb ===
Frank: That's my sister at the window. What's she got a face on for?
... 2
Frank: Some lunatic on the phone went to a thousand. For that. #angry
* So there's two of you.
  Frank: There's only ever been two of us.
* Happy birthday.
  Frank: Thank you. What's that got to do with...
* ...
  Frank: Nobody else would want it. Nobody but me and...
- ... 3
~ frank_vase = true
{ excuse == "zumba": Frank: She wasn't at Zumba. #shocked | Frank: She wasn't up a ladder. #shocked }
... 2
Frank: She went to a thousand. #whisper
~ tip(4, "the price of a vase")
-> END

=== on_hard_brake ===
{ the_vase:
  Frank: Careful! That's eleven hundred fucking pounds! #shocked #clean Careful! That's eleven hundred flipping pounds!
  Frank: Four. That's four pounds. #tired
}
-> DONE

=== on_bump ===
{ the_batteries: Frank: That rattle's not damage. There's still a battery in there. }
-> DONE

=== on_stuck ===
{ once:
  - Frank: I normally count to three, and then I hit something.
  - Frank: Going. Going. ...No. Not going.
}
-> DONE
