# title: After you
# about: Vincent stands in queues for people, for money. He has been first in line for everything and never been in.
# passengers: vincent
# to: theatre, museum
# when: day

VAR vincent_mrs_cope = false    // from fourth-row: you drove him to play for Mrs Cope, at the proper speed

// "After you" is what he says, for a living. The last line is the first time anybody has said it to him.

Vincent: Take your time. I queue for a living.
* { vincent_mrs_cope } How did Mrs Cope's go?
  Vincent: Full speed. The whole church did the drums. #happy
* What, just stand there?
  Vincent: There's a stool. #smug
* How d'you get into that?
  Vincent: I'm an organist. It's mostly waiting for the bride.
* ...
  Vincent: You'd be good at it.
- Vincent: You pay me, I stand there. You turn up, I say, "After you."
... 30%
Vincent: First in the queue for everything, me. Never once been in.
{ shuffle:
  - Vincent: Centre Court, twelve summers. I've never seen a ball.
  - Vincent: The Proms. I've heard them tune up. It sounded promising.
  - Vincent: The big one, along the river. Fourteen hours, and then I went home.
}
* Doesn't that get you down?
  Vincent: I see them coming out. They never look as happy as the queue.
* What's the secret?
  Vincent: A stool, a flask, and no opinions.
* ...
  Vincent: Nine hours like this, with a man from Hull. We still write.
- ... 65%
Vincent: Day off today. I've bought my own ticket. I'm going in. #scared
-> kerb

=== kerb ===
Vincent: There's no queue. #shocked
* So just walk in.
  Vincent: What, in? #scared
* Is that good or bad?
  Vincent: I've never seen a door without one.
* ...
  Vincent: ... 3 #scared
- Vincent: I'll just stand by the door a minute.
~ gets_out("vincent")
~ sound("cab-door-shuts")
... 6
{ raining():
  Vincent: Don't look now. Six people behind me. One's got a brolly over me. #outside #whisper
- else:
  Vincent: Don't look now. There's six people behind me. One's got a flask out. #outside #whisper
}
... 3
Vincent: The lady behind me just said, "After you." #outside #whisper #shocked
~ leaves("one folding stool")
-> END

=== on_stuck ===
Vincent: Look at that. Right back to the lights. That's a beauty. #happy
-> DONE

=== lull ===
Vincent: People'll tell you anything, if you're both facing the same way.
-> DONE
