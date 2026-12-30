# title: Division
# about: Gerald always has eight minutes to get to Parliament. There is never a vote.
# passengers: gerald
# from: street
# to: parliament
# when: feb, may, sep
# goal: arrive-by 8 Eight minutes

// He is not voting, in any of them. His wife hears the bell, in bed, and likes to see him run. September says so.
// When he talks about her he forgets to project. Everything else is for the back of the hall.
// February and May each let one thing about her slip, whatever you answer: he told her they won, and she is the one who hears the bell.
// Nobody says what is the matter with her. "Did we win?" is hers, on New Year's Eve, so leave it to her.

Gerald: The Commons! Eight minutes! #shout
{
- month() == 2:
  -> the_pan
- month() == 5:
  -> marvellous_ears
- else:
  -> pyjamas
}

=== the_pan ===
* Is that a frying pan?
  Gerald: It's a Parliamentary frying pan! Drive!
* It's the weekend, sir.
  Gerald: Is it? Then we shall be early!
* ...
  Gerald: Don't look at the pan! Drive!
- ... 25%
Gerald: Pancake race, on Tuesday. We lost to the press.
Gerald: I crossed the line, and nobody came to take it off me.
... 60% 75
Gerald: They lock the doors after eight minutes, you know.
* What if you miss it?
  Gerald: One gets shut in with the other side. Twice, I've done it. Charming people.
* Haven't they all gone home?
  Gerald: I hope so. It's the only way to be sure of winning.
* ...
  Gerald: You're not a chatterer. You'd be wasted down there.
- -> kerb

=== marvellous_ears ===
* What's the vote on?
  Gerald: I shall know that when I see who else is in the room!
* Eight minutes since when?
  Gerald: Since the bell, driver! Didn't you hear it?
* ...
  Gerald: Never mind the lanyard! It's a flood barrier! Drive!
- Gerald: I never hear the bell. My wife does. Marvellous ears.
... 25%
Gerald: Four thousand times I've voted. I've only ever got it wrong when I knew what it was about.
... 60% 75
Gerald: My wife holds the coat, and I put my arms in it and run. Every time.
* What does she make of it all?
  Gerald: She thinks I'm running the country. I've never found the moment.
* Did you ever want to be Prime Minister?
  Gerald: Good Lord, no. I'd have had to know where everything was.
* ...
  Gerald: She does the top button for me. I can't see it.
- -> kerb

=== pyjamas ===
* They're not sitting, sir. Not till October.
  Gerald: No. #whisper
* That's a pyjama top, sir.
  Gerald: Is it? Damn. The rest is all right. #whisper
* ...
  Gerald: That's it. Off we go. Look lively. #whisper
- Gerald: Pull away quite fast, would you? She's at the window. #whisper
... 30%
-> no_vote

=== no_vote ===
Gerald: There isn't a vote. There hasn't been one since July.
... 2
Gerald: She sat up in bed and said, "Gerald, the bell."
* There wasn't a bell?
  Gerald: I said that, once. I shan't say it again.
* So you got dressed?
  Gerald: One has eight minutes.
* ...
  Gerald: She found my shoes. She was so quick. #happy
- ... 70% 75
-> kerb

=== kerb ===
{
- the_pan:
  -> kerb_february
- marvellous_ears:
  -> kerb_may
- else:
  -> kerb_september
}

=== kerb_february ===
* It's all shut up, sir.
  Gerald: They've started without me! #shocked
* Receipt?
  Gerald: Good Lord, no.
* ...
  Gerald: Not a soul about. They must be voting!
- ~ gets_out("gerald")
~ tip(3, "in cash, for your trouble")
... 3
Gerald: I've told my wife we won. The pancakes. If it ever comes up. #outside
~ leaves("a frying pan with a portcullis on the handle")
-> END

=== kerb_may ===
* Receipt?
  Gerald: Good Lord, no.
* Nobody else is running, sir.
  Gerald: No. I've often had it to myself.
* ...
  Gerald: Cash. No, no receipt. Good Lord.
- ~ gets_out("gerald")
~ tip(3, "in cash, and no receipt")
... 3
Gerald: Have you seen anybody go in? #outside
* Not one.
  Gerald: Then I'm a majority! #outside #happy
* One policeman.
  Gerald: Then it's a tie! #outside #happy
* ...
  Gerald: Nobody at all? Then I'm a majority! #outside #happy
- -> END

=== kerb_september ===
Gerald: No, I shan't get out. A vote takes about a quarter of an hour.
... 5 #hold
Gerald: She'll be sitting up. She'll want to know if we won.
* And did you?
  Gerald: Oh, always.
* What was it about?
  Gerald: Herring. She's very sound on herring.
* ...
  Gerald: I do her some of the speeches. They're better than the real ones.
- ... 2
Gerald: By ninety, this time. If I make it close, she worries.
... 5
~ tip(6, "a quarter of an hour, outside Parliament")
Gerald: That'll do. I'll walk back, I think. I only run the last bit.
~ gets_out("gerald")
... 3
Gerald: One has to come in out of breath. #outside
-> END

=== on_stuck ===
{ pyjamas:
  Gerald: No hurry. It's a long debate.
- else:
  Gerald: Stoppages in the Streets! You are directed to keep the passages free! #shout
  ... 2
  Gerald: It's never worked. One likes to have said it.
}
-> DONE

=== on_late ===
{ not pyjamas:
  Gerald: They'll have locked the doors! I shall have to vote through the keyhole!
}
-> DONE

=== on_hard_brake ===
{ the_pan:
  ~ sound("a-frying-pan-hitting-a-partition")
}
-> DONE

=== lull ===
{
- no_vote:
  { once:
    - Gerald: We'd a very heavy August. Eleven votes. I was called out of the bath for one.
  }
- pyjamas:
  { once:
    - Gerald: She did my tie as well. It's very tight.
  }
- else:
  { once:
    - Gerald: I've been in thirty years. I'm told I once swung something.
  }
}
-> DONE
