# title: Formerly
# about: Terry is rubbing out a street and Reet is reading out the paper. Each of them thinks the other one is listening.
# passengers: dave, reet, terry
# doing: Holding on to his Nigels
# months: apr
# order: 3
# keeps: raffle_name

// Two conversations at once. Neither of them stops for the other, and Dave is in both.
// Terry has to have said all of his before the paper starts. The street on the run used to be Arthur Street, and that is the one thing nobody may miss.
// The street sign is the one from the street fares, leave-a-note and not-confused. Terry has only seen it from the cab, so either works, or neither.
// Nobody at the hut puts the two halves of row seven together, this month or any other. Nobody looks at the driver.
// The fish knives are Mr Sparrow. He is putting it all back. Nobody finds out who he is till December.

VAR raffle_name = "none"      // from fifty-pence: "none", "nigel", "adolf" or "cuthbert". "arthur" pays sixty-four pounds in October

~ sound("a-rubber-on-lining-paper")
Reet: What are you rubbing out?
Terry: "That's by the Monument." I put that, for Arthur Street. Well, one of them is.
Reet: There's two?
Terry: There was one in St Giles! He goes straight down it! Only they've changed the name.
Terry: It's on the sign, underneath. You've got to get your nose on it. "Formerly Arthur Street."
... 1
Reet: Here, listen to this. "Police in Pimlico are baffled. Somebody has broken into a house."
Dave: What did they take? #whisper
Terry: The name. It's been Earnshaw Street since 1938.
Reet: Nothing, it says. They've left something. "A set of fish knives."
Dave: 1938. So that's when he learned it. #whisper
Reet: Who, the burglar?
Terry: Prewitt! He's seventy-nine, Dave! He wasn't born!
Dave: Exactly. #whisper
... 1
Terry: It was Earnshaw Street when he learned it. Nobody'd call it the other thing.
Reet: Unless he liked it.
Terry: Liked what?
Reet: The name.
Terry: You don't like a street's name, Reet. It's a street.
Dave: It's a message. #whisper
Terry: What is?
Dave: Them knives. #whisper
Reet: What's he got across from it? In the rubbish?
Terry: "It has my name on it."
Dave: What has? #whisper
Terry: His hat, I should think.
... 2
~ sound("a-jar-of-coins-being-shaken")
... 1
Reet: Raffle! What's Prewitt's first name? It's a pound to get on, and a pound to change your mind.
* Arthur.
  ~ raffle_name = "arthur"
  ~ tip(-1, "a go in the raffle")
  Reet: Arthur? #laugh
  Terry: I had a tortoise called Arthur. He's never an Arthur.
* I'll buy a Nigel off Dave.
  Dave: I'm not selling. They'll go up. #whisper
* ...
  { raffle_name == "none":
    Reet: Suit yourself. There's thirty-five pound in here.
  - else:
    Reet: Butter's sticking.
  }
- ... 2
Terry: Saying what?
Dave: What?
Terry: You said it's a message, them knives. Saying what?
... 2
Dave: Have fish. #whisper
-> END
