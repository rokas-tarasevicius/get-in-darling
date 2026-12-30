# title: The back half
# about: Desmond is the back end of a pantomime horse, and the front end took a bow without telling him.
# passengers: desmond
# from: strand, theatre
# to: elephant
# when: jan, night
# once: yes
# weight: 3

// This front half is not Sandra. She has the job by December. He is still in the tail and hooves.

Desmond: The Elephant, please. The front half can walk.
* You two not speaking?
  Desmond: How would I know? I only ever see the back of him.
* Which half are you?
  Desmond: I am sitting on my own tail. Have a guess.
* ...
  Desmond: It's the hooves. People never know where to look.
- Desmond: Seven weeks I've had my head up that man's arse. You'd think he'd share a cab. #angry #clean Seven weeks I've had my head up that man's backside. You'd think he'd share a cab.
... 28% 35
-> the_bow

=== the_bow ===
Desmond: Tonight he stopped and took a bow. I was still galloping. #angry
... 2
Desmond: They tell me that from the circle it looked like a birth.
{ shuffle:
  - Desmond: My sister came on Saturday. She's asked me for his autograph.
  - Desmond: I did my Hamlet at Crewe. They wrote that I had marvellous ankles.
  - Desmond: There was a notice in the paper. It said, "The horse was good, at first."
}
... 56% 45
Desmond: That's him! On the pavement! Don't slow down. #shocked
* Shall I stop for him?
  Desmond: You shall not. Is he limping? He's not got his good shoes on.
* He looks frozen.
  Desmond: He's got the head. He can wear the head.
* ...
  Desmond: Slow down. I didn't say slow down. All right, slow down.
- ... 3
Desmond: Look at that. He's waiting at the kerb. There's nothing coming.
... 3 #hold
Desmond: He does that for me. I can't see the steps. #sad
-> kerb

=== kerb ===
Desmond: Here. That's mine. And that's his. Go back and get him, would you?
~ tip(12, "the front half's fare")
* I thought he could walk.
  Desmond: He's never done it on his own. He leaves a gap.
* What if he asks who's paying?
  Desmond: Tell him it's an admirer. #smug
* ...
  Desmond: He'll say no. He's got no manners. He'll have his head under his arm.
- ... 2
~ gets_out("desmond")
~ sound("two-hooves-on-a-pavement")
... 3
Desmond: If he guesses, say it came from behind. #outside
-> END

=== on_hard_brake ===
Desmond: That's exactly how he does it. Not a word of warning.
-> DONE

=== on_savoy ===
Desmond: We tried one of those in Act Two. He went. I stayed. #happy
-> DONE

=== on_bump ===
Desmond: Careful! This is a hired bottom. #shocked
-> DONE

=== on_stuck ===
{ once:
  - Desmond: I'm used to it. One stands in the dark and waits for somebody else to move.
  - Desmond: Something's happened at the front. I shan't be told.
}
-> DONE

=== lull ===
{ once:
  - Desmond: The last man to have this end left a cushion. I've never liked to ask.
  - Desmond: The rest of the year I get murdered. I'm the feet on the poster.
  - Desmond: My mother came on Thursday. She waved at the wrong end.
}
-> DONE

=== on_late ===
Desmond: Late? I've been one beat behind that man since the first rehearsal.
-> DONE

=== gives_up ===
Desmond: Let me down here. I shall canter.
-> DONE
