# title: The wrong case
# about: The Astonishing Roy is on in twenty minutes, and has just opened somebody else's luggage.
# passengers: roy
# from: station, hotel
# to: hotel
# when: feb, day
# once: yes
# goal: arrive-by 20 He is on in twenty minutes
# keeps: roy_handle

// By day you get the magician. By night, in the-wrong-case-night, you get whoever has his case. Never both.
// He never works out whose it is. He only knows it has no gimmicks in it.
// He has wanted a gasp for thirty years. He gets one, and never finds out what it was for. Do not let him.

VAR roy_handle = false     // true once he has gone off with your grab handle, on Mags's handcuffs

Roy: The Astonishing Roy, driver. I'm on in twenty minutes. #smug
* What's astonishing about you?
  Roy: Opinion's divided.
* Kids' party?
  Roy: I don't do children. They watch.
* ...
  Roy: That's quite all right. I've played Morecambe.
- Roy: It's the loss adjusters' Valentine luncheon. You don't get a gasp. You get soup.
~ sound("a-wheelie-case-being-unzipped")
... 3
Roy: These aren't my doves. What would you say this was? #scared
* A paddle.
  Roy: That's what I thought. There's no gimmick. It's just a paddle.
* That's not your case, is it?
  Roy: Mine's got a top hat in. This one's got a hat that does up at the back.
* ...
  Roy: I was hoping you'd say table tennis.
- ... 40% 35
{ shuffle:
  - Roy: There's an invoice book. "To one hour, kneeling. Plus VAT." #shocked
  - Roy: There's an invoice book. "To being ignored, forty minutes. Plus VAT." #shocked
}
... 60% 45
Roy: Handcuffs! Now, handcuffs I can do. #happy
~ sound("handcuffs-clicking-shut-round-a-grab-handle")
... 4
-> attached

=== attached ===
* Is that my grab handle?
  Roy: It was only for effect. They're supposed to open.
* Haven't you got a key?
  Roy: I've got four hundred keys. They're in my case.
* ...
  Roy: These don't open. Somebody could get stuck in these.
- -> kerb

=== kerb ===
Roy: That's them, on the steps. They've come out to look. #scared
* What have you got left?
  Roy: Invoices. #whisper
* [Wind his window down.]
  Roy: Oh, God. Right.
* ...
  Roy: That's just how it goes quiet in Morecambe.
- ... 1
~ sound("a-grab-handle-coming-off-a-cab")
~ roy_handle = true
... 2
Roy: Thirty loss adjusters just watched me do that. #whisper
~ gets_out("roy")
... 3
Roy: Ladies and gentlemen! Pick an invoice, sir. Any invoice! #outside #shout
... 3
Roy: Is that your name, sir? Now show it to your wife! #outside #shout #hold
... 2 #hold
~ sound("everybody-on-the-steps-gasping")
... 4 #hold
~ tip(6, "the glamorous assistant")
~ leaves("a paddle, no gimmick")
Roy: Did you hear that? That was a gasp. #outside #happy
-> END

=== on_hard_brake ===
{ attached: Roy: I'm fastened to that! #shout }
-> DONE

=== on_bump ===
{ attached:
  ~ sound("handcuffs-rattling-on-a-handle")
}
-> DONE

=== on_late ===
Roy: They'll be on the cheese by now. #scared
-> DONE

=== lull ===
{ once:
  - Roy: My last assistant vanished.
    ... 3
    Roy: She's with a hypnotist now. She says it was her own idea.
  - { attached: Roy: I do most of the second half with this arm. #scared }
}
-> DONE

=== on_stuck ===
{ once:
  - Roy: Normally I'd fill with some scarves. I've had a look. They're not scarves. #scared
  - Roy: They'll have had the soup. #scared
}
-> DONE
