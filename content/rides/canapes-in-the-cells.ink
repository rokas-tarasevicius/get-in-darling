# title: Canapés in the cells
# about: Two grooms are having a row about table six and never let go of each other's hands. Great-uncle Maurice has the cheese.
# month: 5
# shift: day
# order: 2
# time: 13:45
# passengers: ollie, hamish, maurice
# pickup: regent-street
# via: long-acre
# dropoff: bow-street-hotel
# minutes: 6
# weather: clear
# goal: smooth 0.6 There's a brie on the move
# goal: scenic piccadilly-circus They want a photo at every landmark
# keeps: maurice_knows
# off: maurice_knows = true

// Ollie finishes Hamish's sentences, wrongly, until Long Acre. In Long Acre he stops. Nobody says so.
// The boys hold hands from the first line to the last, row or no row. Maurice has both of his round a brie.
// In Long Acre he lets go of it. Everybody thinks it is the cheese, and then the driving. Nobody ever says what it was.
// Ollie catches it with his free arm. Hamish has a free hand too.
// The one about the time is a party piece, and the boys laugh, and he lets them. What he leaves out of it he tells you at the kerb, so as not to go in.
// They do not know it was this police station.
// He never saw who gave him the blanket. That is for June. So is the news that Mr Prewitt is not well: do not give it to him here.

VAR maurice_knows = false      // true if you told Maurice that Mr Prewitt is alive, and where

Ollie: Bow Street! We've been married twenty minutes and the car's blown up!
Hamish: It's boiled over.
Ollie: It's a Rolls-Royce, Hamish! It's dead! On Regent Street!
Maurice: Could somebody take my stick? I've got the top tier.
* Is that the cake?
  Maurice: I did ask. It's a brie.
* Congratulations, gents.
  Maurice: Not me. I'm with the cheese.
* ...
  Maurice: It's a brie, driver. Do say if you'd rather not.
- Ollie: It's a cheese tower! Everybody has a cheese tower!
... 2 #hold
Maurice: We went to prison for this.
... 4
-> not_since

=== not_since ===
Ollie: It's a hotel now, but it was Bow Street police station! We're doing canapés in the cells!
Hamish: Have you been, Maurice?
Maurice: Not since they did it up.
... 6
Ollie: Honestly, though, Uncle Maurice. Was it a nice wedding?
Maurice: It was very nice.
Ollie: You hated it! #shocked
Maurice: She asked if anybody knew of a lawful impediment. Not a murmur.
Maurice: In 1978 I could have given her the section.
-> eros

=== eros ===
... near piccadilly-circus 75
{
- near("piccadilly-circus"):
  Ollie: Eros! Photo! Hold the brie up! #shout #hold
  ~ sound("phone-camera-click")
  Maurice: That isn't Eros. It's his brother.
- been_past("piccadilly-circus"):
  Ollie: That was Eros! We've gone straight past Eros! #shout
  Maurice: You haven't missed him. That was his brother.
- else:
  Ollie: Where's Eros? I wanted Eros in the back window! #shocked
  Maurice: You haven't missed him. That one's his brother.
}
Hamish: What does he do?
Maurice: He loves you back.
... 1
Ollie: Oh, I want one of those!
Hamish: You've got one.
Maurice: They put him on a roundabout.
... 8
-> a_raid

=== a_raid ===
Ollie: Come on, then. You had parties. What did you have at yours?
... 2 #hold
Maurice: A raid.
Hamish: Oh, Maurice. #laugh
... 2
Maurice: You did meet people. In the van.
... 4
Hamish: What did they get you for?
Maurice: I asked a young man for the time. At a bus stop, in the Strand. #hold
... 1 #hold
Maurice: "Ten past eleven," he said, and arrested me. #hold
... 2 #hold
Maurice: He was right, too. I checked.
Ollie: That's your speech! You're doing that as a speech! #happy
Maurice: It's rather a short one.
... 6
-> table_six

=== table_six ===
Hamish: Can I say one thing about table six? #hold
Ollie: No!
Hamish: It's just that Callum's—
Ollie: Vegan!
Hamish: Crying.
Ollie: Everybody was crying! It was the vows!
Hamish: He's my ex, Ollie. And you've put him next to your mother.
Ollie: They've got something in common!
Hamish: What?
Ollie: They both think you could have done better! #hold
... 2 #hold
Hamish: Your mother thinks I could have done better?
Ollie: Driver! Would you put my mother next to his ex?
* What's the mother like?
  Hamish: She gave us a toaster. She left the receipt in. #hold
  Ollie: That's just manners!
* What's the ex like?
  Hamish: He's all right. He's just— #hold
  Ollie: Single! #hold
  Hamish: Loud.
* ...
  Maurice: The driver has a mother.
- ... 3
Maurice: Which table am I on? #hold
... 3 #hold
Ollie: Six. #hold
... 3 #hold
Ollie: You're next to a Mr Pugh! He comes with the hotel!
Maurice: What as?
Ollie: He used to work there. When it was real.
... 2
Maurice: Did he.
... 8
-> hands

=== hands ===
Maurice: You two have been holding hands since Regent Street.
Hamish: Aye.
Maurice: I took it you were having a row.
Hamish: We are.
... near long-acre 100
... 6
-> long_acre

=== long_acre ===
Ollie: All I'm saying is, if she goes on four, then the Bristol lot— #hold
~ sound("a-whole-brie-sliding-off-a-lap")
Ollie: Got it! I've got it! What was that for, driver? #shocked #hold
... 2 #hold
Maurice: It wasn't the driver. #hold
... 4 #hold
Maurice: You always let go here. #hold
... 3 #hold
Maurice: Everyone did. You'd start about halfway down. #hold
Hamish: Maurice, that's—
... 5 #hold
Maurice: You look for the lamps. They were white. Every other station had a blue one.
... 7 #hold
Maurice: You'll be needing that hand, Hamish. #hold
Hamish: I've another.
... 7 #hold
Ollie: I'm moving my mother. #cry
-> arriving

=== arriving ===
Ollie: That's us! That's everybody, on the steps! #happy
Maurice: They've washed it.
-> kerb

=== kerb ===
{ gives_up: -> round_the_corner }
~ sound("a-crowd-cheering-on-some-steps")
Hamish: Are you coming, Maurice?
Maurice: You go and be cheered. Give me the cheese.
{ smooth():
  ~ tip(8, "a whole brie")
- else:
  ~ tip(3, "most of a brie")
}
~ gets_out("ollie")
~ gets_out("hamish")
~ sound("cab-door-shuts")
-> the_steps

=== round_the_corner ===       // you never got them there
Ollie: It's only round the corner! We'll run! Hamish, run!
~ gets_out("ollie")
~ gets_out("hamish")
~ sound("cab-door-shuts")
... 2
Maurice: I don't run with cheese.
-> the_steps

=== the_steps ===
... 4
Maurice: They'd like the one about the time, for the speech.
... 2
Maurice: I shall have to leave out that it was Bow Street.
* You walked here, from the Strand?
  Maurice: He'd missed his bus.
* Did he put the cuffs on you?
  Maurice: No. He thought people might stare.
* ...
  Maurice: It's six minutes' walk. We didn't speak.
- ... 2
Maurice: October, 1978. He held the door for me.
Maurice: They put me in number four. Somebody passed a blanket through the hatch.
Maurice: I had the fifth form in the morning. We'd got to Act Three.
... 3
Maurice: My father saw it in the Sentinel. He wrote to the school, to thank them.
... 5
{ not gives_up:
  ~ sound("a-whole-wedding-shouting-cheese")
  ... 2
  Maurice: In a minute.
  ... 1
}
Maurice: Would you hold this? I can't get at my pocket.
~ sound("a-letter-coming-out-of-a-pocket")
... 2
Maurice: The Home Office. I've been forgiven, by a department. One has to apply.
Maurice: I'm thinking of forgiving them back.
... 3
Maurice: He was called Prewitt. He had the most beautiful handwriting.
* He's alive. He's up at Percy Circus.
  ~ maurice_knows = true
  ... 4
  Maurice: I've had lunch there. #whisper
  * * Shall I give him your regards?
      Maurice: No. He'd only write it down.
  * * He went on to examine cab drivers.
      Maurice: Then I got off lightly.
  * * ...
      Maurice: No. Don't tell me any more. I've a cheese to deliver.
  - -
* What would you say to him?
  Maurice: I'd ask him if he's got the time.
* ... #10s
  Maurice: Something's happened to the back of your neck, driver. It'll keep.
- ... 3
{ gives_up:
  Maurice: Well. Drinks are in the cells. I expect it's four.
- else:
  Hamish: Maurice? Who's got the cheese? #outside
  Maurice: The driver.
  Hamish: Drinks are in cell four. #outside
  ... 3
  Maurice: Of course they are.
}
~ gets_out("maurice")
{ smooth():
  ~ leaves("a table plan, with table six crossed out")
- else:
  ~ leaves("some of a brie, in the seat belts")
  ~ mess(1)
}
-> END

// ---- When the drive butts in. Nothing at all once he has asked about the hands.

=== on_hard_brake ===
{ hands: -> DONE }
{ once:
  - Maurice: The brie has left me. #shocked
  - Ollie: The brie! Hamish, the brie! #shout
  - Maurice: It's come back of its own accord.
}
-> DONE

=== on_bump ===
{ hands: -> DONE }
{ once:
  - Maurice: It's very ripe, driver. I can feel it thinking.
  - Hamish: That's the rind gone.
}
-> DONE

=== on_hard_corner ===
{ hands: -> DONE }
{ once:
  - Ollie: It's leaning! It's going to my uncle! #scared
}
-> DONE

=== on_crash ===
{ hands: -> DONE }
{ once:
  - Hamish: Maurice?
    Maurice: I have most of it.
}
-> DONE

=== on_smooth ===
{ hands: -> DONE }
{ once:
  - Maurice: You drive like somebody who's held a cheese.
}
-> DONE

=== on_stuck ===
{ hands: -> DONE }
{ once:
  - Ollie: We're going to be late for our own wedding!
    Hamish: We've had it.
}
-> DONE

=== on_street_strand ===
{ hands: -> DONE }
{ once:
  - Maurice: Not the Strand, driver. If it's all the same to you.
}
-> DONE

=== on_near_palace_theatre ===
{ table_six: -> DONE }
{ once:
  - Ollie: Palace Theatre! Photo! Budge up, Uncle Maurice!
    Maurice: I'm already in it. I'm behind the cheese.
}
-> DONE

=== resume ===
{ hands: -> DONE }
{ once:
  - { table_six:
      Ollie: Where were we?
      Hamish: Table six.
    - else:
      Ollie: Where were we?
      Hamish: Married.
    }
  - Maurice: Do go on. I was enjoying it.
}
-> DONE

=== lull ===
{ hands: -> DONE }
{ once:
  - Maurice: There was a man with a ukulele. I thought, now they'll come. Now somebody will stop this.
  - Maurice: I've been holding this since the vows. I believe we're engaged.
}
-> DONE

=== gives_up ===
Ollie: We'll be divorced by the time we get there! #shocked
-> DONE
