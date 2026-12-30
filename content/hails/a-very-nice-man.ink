# title: A very nice man
# about: Simon is looking for his wife, and he is lovely about it.
# passengers: simon
# to: street
# when: apr, jun, night
# weight: 2
# keeps: helen_safe, simon_met

// He is Helen's husband (one-minute-to-one). She paid this cab in tens, to be taken where he would look first.
// Whoever was driving, it was this cab. Say anything true and helen_safe is false. Nobody ever says so.
// He is charming, and he must be. He never raises his voice and never does anything you could report. Do not play the villain.
// April: the photograph. June: if you told him, he thanks you, and the money is hers. If you did not, he has thought of
// something better than a photograph. No "# once", because he has to come back.

VAR helen_safe = true         // false if you told her husband anything true
VAR simon_met = false         // he has been in this cab before
VAR lemons = false            // this ride only: April, and he has told the one about the lemons

{
- not helen_safe: -> thank_you
- simon_met or month() == 6: -> with_a_cat
- else: -> the_photograph
}

=== the_photograph ===
Simon: Hello. I'm so sorry about this. Nobody wants to be shown a photograph.
* Is that your wife?
  Simon: That's Helen. She hates that one. I've told her she's wrong.
* Are you police?
  Simon: God, no. The police were sweet. I'm only the husband.
* ...
  Simon: No, you take your time. You're driving.
- Simon: You're all so kind, you drivers. I've shown this to forty.
... 28% 30
{ shuffle:
  - Simon: She isn't well. She put lemon in everything. I said, "Darling, are we going to sea?" #laugh
  - Simon: She isn't well. Every week, one lemon. I said, "Darling, are we saving up?" #laugh
}
~ lemons = true
... 50% 35
Simon: And I can't do the oven clock. I've had supper an hour out since Easter. #laugh
... 74% 35
Simon: She'd have had a cat carrier with her. It's gone from the loft.
* Taking the cat, was she?
  Simon: We haven't got a cat.
  ... 3
  Simon: Why, did she say we had a cat? #happy
* What did she want that for?
  Simon: Well, quite. We haven't got a cat. #happy
* ...
  Simon: You're supposed to say, "What cat?" There isn't one. #happy
- -> kerb

=== thank_you ===
Simon: It is you! I've been reading number plates since April. #happy
* Did you find her?
  Simon: Do you know, everybody asks me that. You're all so kind.
* I don't know you.
  Simon: You do. I showed you my wife.
* ...
  Simon: No, don't say anything. It's my turn.
- ... 35% 40
Simon: I only wanted to say thank you. You were so helpful.
... 54% 40
Simon: You've a dent by the back wheel. I'd know you anywhere. #happy
... 76% 40
Simon: And I've got the oven clock right. It was only the one button.
-> kerb

=== with_a_cat ===
~ sound("one-cross-miaow-from-a-box")
Simon: You don't mind a cat, do you? He's my wife's. She isn't well.
* He's a big lad.
  Simon: Isn't he? And he's off his food. He's only had the salmon.
* { simon_met } You had a photograph last time.
  Simon: Did I? I've still got it. People would sooner look at a cat.
* ...
  Simon: She went off without him. You can imagine.
- ... 30% 35
Simon: She'd have told somebody about him. She'll talk to anyone, Helen. I've spoken to her about it.
... 48% 35
Simon: People will tell a cat anything. A man at Paddington told him about his divorce.
... 70% 40
Simon: I'm awful, I've gone blank. What does she call him?
* Doesn't it say on his collar?
  Simon: Do you know, I hadn't thought of that. #happy
* He was quieter last time.
  ~ helen_safe = false
  ... 3
  Simon: Was he? #happy
* How would I know?
  Simon: No. How would you? #happy
* ... #10s
  Simon: No. Well. It was worth a try.
- -> kerb

=== kerb ===
{
- the_photograph: -> last_look
- with_a_cat: -> next_door
- else: -> twenty_pounds
}

=== last_look ===
~ simon_met = true
Simon: Just here's perfect. Have one more look for me.
* Never seen her.
  Simon: No. Thank you. You looked at it so carefully.
* She was all right when she got out.
  ~ helen_safe = false
  Simon: Oh, thank God.
  ... 3
  Simon: What time would that have been? #happy
  * * One. No, two. The clocks had gone forward.
      ... 3
      Simon: I lost an hour that night. I've looked everywhere for it.
  * * I don't write it down.
      Simon: No. You don't, do you? Clever old Helen. #happy
  * * ... #10s
      Simon: It doesn't matter. I know which cab, now. #happy
  - -
* Get out of my cab.
  Simon: Of course. You're upset. She does that to people.
* ... #12s
  Simon: You've got a very honest face.
- ... 3
{ helen_safe:
  Simon: Could I have a receipt? I'm keeping them all together.
  ... 2
  Simon: There are fourteen thousand of you. I don't mind. I'm enjoying the evenings. #happy
- else:
  Simon: Well. I shan't need this one any more. #happy
  ~ tip(5, "setting his mind at rest")
  ~ leaves("a photograph of a woman, in a plastic sleeve")
}
-> END

=== next_door ===
~ simon_met = true
Simon: Anywhere here. Come on, puss. One more street.
{ not helen_safe:
  Simon: You've been so helpful. I'd shake your hand, but he scratches.
}
* Is he really yours?
  Simon: No, no. He's next door's.
* ... #10s
  Simon: He isn't ours, strictly. He's next door's.
- ... 3
Simon: They've put up posters. #happy
-> END

=== twenty_pounds ===
Simon: Now, this is for you. No, please. Twenty.
* I don't want it.
  Simon: I'll pop it on the seat.
  ~ leaves("two ten-pound notes, very neatly folded")
* What have you done?
  Simon: I've said thank you. #laugh
  ~ tip(20, "you were so helpful")
* ... #10s
  ~ tip(20, "you were so helpful")
- ... 3
Simon: It's all tens, I'm afraid.
-> END

=== on_hard_brake ===
Simon: That's all right. You'll be more careful next time.
-> DONE

=== lull ===
{ lemons:
  { once:
    - Simon: I think somebody was kind to her. It's usually that.
  }
}
{ with_a_cat:
  { once:
    - Simon: He's gone quiet. Would you call that quiet, for him? #happy
  }
}
{ thank_you:
  { once:
    - Simon: She used to say I couldn't find a thing in my own house. #laugh
  }
}
-> DONE

=== on_stuck ===
{ once:
  - Simon: No hurry. I've nobody to get home to. #happy
  - Simon: I don't mind waiting. I'm really very good at it.
}
-> DONE
