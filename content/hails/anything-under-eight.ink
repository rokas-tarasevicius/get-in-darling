# title: Anything under eight?
# about: Nine months after No bumps, Gareth and Ffion are taking somebody home, slowly.
# passengers: gareth, ffion
# from: uch
# to: street
# when: dec
# once: yes
# goal: slow 8 Nothing over eight

// Nothing goes wrong in this one. That is what is frightening them.
// The smell is the cab's, since the flower in May.

VAR gareth_marbles = false     // from no-bumps: you had him in March, and know about Year Nine

Gareth: Eight miles an hour, please. Is there anything under eight?
* I can do five.
  Gareth: Could you? #happy
* You'll be all night.
  Ffion: That's fine. We've nothing on till she's five.
* ...
  Ffion: He means it. We've been round the car park with a melon.
- { gareth_marbles:
  Gareth: Ffi! It's the no-bumps cab! #happy
  Ffion: Oh! You're in the baby book.
}
... 20% 20
Ffion: Gareth. Is that her? That smell?
... 2
Gareth: No. That's the taxi.
Ffion: Oh, thank God. I was about to tell her well done. #tired
... 45% 40
-> the_name

=== the_name ===
* She's tiny.
  Gareth: She's doubled. This is her doubled.
* How old is she?
  Gareth: Seven weeks. Or nought. It depends where you measure from.
* ...
  Ffion: Shh. ...No, she's breathing. Carry on.
- Ffion: Her middle name's Wimpole. We were tired.
... 58% 35
{ not gareth_marbles:
  Gareth: They said one in five, every go. I set it for my Year Nines. I said it was marbles.
}
... 78% 35
{ winning("slow"):
  Gareth: There's fourteen cars behind us, and nobody's hooting. What do they know? #scared
- else:
  Gareth: You touched eleven, back there. I've had to write it down.
}
-> kerb

=== kerb ===
Ffion: So we just take her in? And nobody checks? #scared
... 2
Gareth: She's been in an incubator. You're the first person she's met without gloves on.
* [Give her a finger to hold.]
  ... 3
  Gareth: That's half a newton, that is. #cry
* Hello, Wimpole.
  ... 2
  Ffion: Look at that. She thinks you're a lamp. #happy
* ...
  Gareth: You can move. She doesn't go off.
- ... 2
{ winning("slow"):
  ~ tip(5, "nothing over eight, more or less")
- else:
  ~ tip(3, "getting the three of them home")
}
~ leaves("four marbles")
Gareth: Year Nine sent a card. "Congratulations on your marble, sir."
-> END

=== on_bump ===
Ffion: That's her first pothole. Put it in the book.
-> DONE

=== on_hard_brake ===
Gareth: What? What did you see? #scared
-> DONE

=== on_speeding ===
Gareth: That was nine! #shocked
-> DONE

=== lull ===
Ffion: I was going to say something. ...Lights. That was it. I was going to say, "Ooh, lights."
-> DONE

=== on_stuck ===
{ once:
  - Gareth: Nought. That's nought miles an hour. Can we keep to this? #happy
  - Ffion: She likes this. Nobody do anything. #whisper
}
-> DONE
