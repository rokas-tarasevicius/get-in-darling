# title: Not an Uber
# about: He is still waiting for his Uber, from inside your cab. It has been behind you the whole way.
# passengers: aj
# to: pub, club, station
# when: night

// He thinks the best of everybody, and that is all there is to him. He is not stupid and he is never sarcastic.
// The four minutes are real. The other man has been coming after him since the first line, doing his best.
// So the last line is the first one again, said to the right driver. Same voice, just as pleased.

AJ: Uber for AJ?
* Do I look like an Uber?
  AJ: You look like all of them. No offence.
* It's a black cab, mate.
  AJ: Sick. I didn't know you could just get in these.
* ...
  AJ: Quiet ride. Nice. I ticked that.
- ... 10
AJ: It says you're still four minutes away.
* That's not me. I'm here.
  AJ: Deep.
* Tell him I'm doing my best.
  AJ: I have. He's sent a thumbs up.
* ...
  AJ: Three, now. You're getting closer. #happy
- ... 15
{ raining():
  AJ: What are you like for surge when it's raining?
- else:
  { shuffle:
    - AJ: Which one's the button for the window?
    - AJ: I can't find where to rate you. Is it on the ceiling?
  }
}
-> kerb

=== kerb ===
{ crashes() > 2:
  AJ: Five stars, bro. One for every wall. How do I get you again?
- else:
  AJ: Five stars, bro. How do I get you again?
}
* You just put your arm out.
  AJ: My arm? #shocked
  AJ: That's genius. They should do an app for that.
* ...
  AJ: Off grid. Respect.
- ~ sound("phone-buzz")
... 2
AJ: It says you've arrived. #happy
... 3
AJ: Oh, no. That's him, isn't it? He's been behind us the whole way. #shocked
* [Put your thumb up to him.]
  AJ: He's done one back. #happy
* He'll get over it.
  AJ: He won't, though. Look at his face.
* ...
  AJ: All that way. On his own. #sad
- ... 2
AJ: I'll let him take me round the block.
~ gets_out("aj")
~ sound("cab-door-shuts")
... 4
AJ: Uber for AJ? #outside #happy
-> END

=== on_crash ===
{ once:
  - AJ: That was already like that, bro. I saw.
  - AJ: I'm not putting that in the review.
}
-> DONE

// The dot he is watching is the other man, who has had to stop behind us.
=== on_stuck ===
{ once:
  - AJ: It says you've stopped. That is so accurate. #happy
  - AJ: Should I be pressing something?
  - AJ: No, I like this bit. You can see in everybody's windows.
}
-> DONE

// He is the first fare of every new game, and a new driver is a slow one. The last two are whatever he has not asked already: nothing is said twice.
=== lull ===
{ once:
  - AJ: It says you're stuck behind a black cab.
  - AJ: You been busy? You're meant to say that, aren't you?
  - AJ: Which one's the button for the window?
  - AJ: I can't find where to rate you. Is it on the ceiling?
}
-> DONE

=== on_savoy ===
AJ: Did we just respawn? #happy
-> DONE
