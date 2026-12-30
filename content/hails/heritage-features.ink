# title: Heritage features
# about: An estate agent has a viewing at a set of steps going down into the pavement.
# passengers: estate-agent
# cast: Agent = estate-agent
# from: station
# to: clerkenwell-green
# when: day
# keeps: heritage_sold

// Bright, bouncing, and nothing touches it, including the one thing that does. He is over it before the end of the line.
// There really is a shut public lavatory under Clerkenwell Green. The second time, he lives in it.

VAR heritage_sold = false    // he has told you he was outbid. The next time, the sale fell through and he has got it

{ heritage_sold: -> guess_who | -> the_viewing }

=== the_viewing ===
Agent: Clerkenwell Green! It's a studio, it's Zone 1, it's got heritage features. #happy
* What heritage features?
  Agent: Grouting.
* How much?
  Agent: Four hundred. Thousand. People do check.
* ...
  Agent: That's what it does to people. They can see themselves in it.
- ... 20% 25
Agent: It's lower ground. You've got your own steps. You've got your own railings.
* Hang on. That's a public toilet.
  Agent: It was.
* Is it on the Green, or under it?
  Agent: You're asking all the right questions.
* ...
  Agent: There's a sign over the door. "Gentlemen." We're calling that a nameplate.
- ... 45% 35
{ shuffle:
  - Agent: It's got six sinks. Name me one flat with six sinks.
  - Agent: White tiles, floor to ceiling. You can do the whole place with a hose.
  - Agent: There's a machine on the wall, original. Still got a comb in it.
}
Agent: And it's open plan. We took the doors off.
... 76% 45
Agent: I had eleven round it on Saturday. Two of them were viewing it.
* And the other nine?
  Agent: Very disappointed.
* Any offers?
  Agent: One man left me twenty pence.
* ...
  Agent: I did shout down.
- -> kerb

=== guess_who ===
Agent: Clerkenwell Green again! The sale fell through. Guess who's got it. #happy
* You bought the toilet?
  Agent: I bought the toilet! #happy
* Who?
  Agent: Me! I own a sink! I own six! #happy
* ...
  Agent: You've guessed. Me! #happy
- ... 24% 25
Agent: I've not got the doors back yet. So it's still very open plan.
... 48% 35
Agent: First night, two in the morning, a man comes down my steps. He says, "All right?"
* What did you say?
  Agent: "All right." You've got to get on with people.
* What did you do?
  Agent: I put the kettle on. He was ages.
* ...
  Agent: I was in my pyjamas. He washed his hands, though. You can't say fairer.
- ... 78% 45
{ shuffle:
  - Agent: I took the sign down. It doesn't help. I think they feel it in the legs.
  - Agent: I've put a doormat out. Some of them wipe their feet.
  - Agent: My mum's coming Sunday. I've told her to sing on the way down.
}
-> kerb

=== kerb ===
{ heritage_sold: -> home | -> an_offer }

=== an_offer ===
~ heritage_sold = true
Agent: There she is. You can't even see it. That's how private it is.
* Would you live in it?
  Agent: I put an offer in.
* It's a hole in the ground.
  Agent: It's a lovely hole. I put an offer in.
* ...
  Agent: You're picturing it. So was I. I put an offer in.
- ... 2
Agent: I got outbid.
... 3 #hold
Agent: It's fine! There's a Ladies' coming up in Holborn. That's still got its doors on. #happy
... 2
Agent: That's a six-bed.
~ tip(2, "asking the right questions")
~ leaves("a brochure for some steps")
-> END

=== home ===
Agent: There she is. Home. #happy
~ sound("somebody-whistling-down-some-steps")
... 2
* There's a man going down your steps.
  Agent: Brown coat? Newspaper?
* You want a lock on that.
  Agent: I had a lock. He looked so let down.
* ...
  Agent: Don't hoot. You'll put him off.
- ... 2
~ tip(4, "a housewarming")
Agent: I'd better get down there. He can't do the crossword on his own. #happy
-> END

=== on_bump ===
Agent: That's the Victorians for you. Solid.
-> DONE

=== on_hard_brake ===
Agent: Great stopping. Very responsive.
-> DONE

=== on_stuck ===
Agent: See, everybody wants to be round here.
-> DONE

=== lull ===
{ once:
  - { heritage_sold: Agent: I'm on the ladder! It goes down, but it's a ladder. #happy }
  - Agent: This is a nice size, this cab. What are you paying?
  - { heritage_sold: Agent: I love it. In Clapham nobody ever popped in. #happy | Agent: It's very well known. People used to come from all over. }
}
-> DONE
