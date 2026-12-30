# title: The cab-rank rule
# about: Bisi has to defend whoever is at the front of the queue. She has never lost one she wanted to lose.
# passengers: barrister
# cast: Bisi = barrister
# to: old-bailey
# when: jan, mar, jul, nov, day
# once: yes
# weight: 2

// The more persuasive she gets, the less happy she is. Play the speech dead straight: it is a very good speech.
// The verdict comes straight after the speech, on the road. The kerb belongs to him.

Bisi: The Old Bailey, please. There's no rush.
* What've you done?
  Bisi: Nothing. I'm speaking up for the man who did.
* You're a barrister?
  Bisi: I am till four o'clock. Then I have a bath.
* ...
  Bisi: Is there any traffic? I like traffic.
- Bisi: You take whoever's at the front, whatever you think of him. So do I.
Bisi: It's called the cab-rank rule. It's named after you.
* Some of us go round the block.
  Bisi: Twenty years I've done this. Nobody told me there was a block. #shocked
* What do you think of him?
  Bisi: I think he's got a very good barrister. #tired
* ...
  Bisi: No. I don't let it show, either.
- ... 30% 35
Bisi: I've got him off three times now. He hugs. #tired
... 62% 70
-> the_speech

=== the_speech ===
Bisi: You be the jury. Don't nod, it only encourages me.
... 2
Bisi: Members of the jury. He sold Mr Dunn a van. It was Mr Dunn's van. #hold
... 2
Bisi: Mr Dunn had been looking for that van all morning.
... 2
Bisi: And when he heard what sort of a day Mr Dunn was having, he knocked off two hundred pounds. #sad #hold
... 2
Bisi: Have you reached a verdict?
* Not guilty.
  ~ tip(4, "a verdict")
  Bisi: Oh God. #shocked
  ... 1
  Bisi: That was the other side's.
* Guilty.
  ~ tip(8, "the right verdict")
  Bisi: Thank you. That was the other side's. #happy
  ... 2
  Bisi: Mine's got his mother in it. #sad
* ...
  ~ tip(4, "not wanting to say")
  Bisi: You're sorry for him. I can see it in the mirror.
  ... 1
  Bisi: That was the other side's. #tired
- -> kerb

=== kerb ===
Bisi: He's seen me. He's got his arms out. #whisper
* We could go round the block.
  ... 2 #hold
  Bisi: Don't. I'd never come back. #tired
* Good luck.
  Bisi: Don't wish me luck! That's how this keeps happening! #shocked
* ...
  Bisi: You could just keep going. I'd not say a word.
- ~ gets_out("barrister")
... 3
Bisi: He says he's got me a present. #outside
... 3 #hold
Bisi: It's a van. #outside
-> END

=== on_hard_brake ===
Bisi: That's all my papers on the floor. Leave them. It might help.
-> DONE

=== on_stuck ===
{ once:
  - Bisi: We could be here till four, couldn't we? #happy
  - Bisi: Somebody's broken down. I could kiss him.
}
-> DONE

=== on_late ===
Bisi: Are we late? Well, you can't be blamed for that. I'd see to it.
-> DONE

=== lull ===
{ once:
  - Bisi: My mum tells all of Harehills I put them away. I've never had the heart.
  - Bisi: He's asked me to be godmother. I've told him it's a conflict of interest.
  - Bisi: He sent me a card at Christmas. "To a dear grandson." It had a tenner in it.
}
-> DONE

=== gives_up ===
Bisi: Stop anywhere. Oh God. He's come out to look for me. #shocked
-> DONE
