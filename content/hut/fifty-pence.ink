# title: Fifty pence
# about: No swearing in a cab shelter since 1875. Dave has paid for his in advance.
# passengers: dave, reet, terry, yusuf
# doing: Paying for ten, up front
# months: jan
# order: 3
# keeps: raffle_name

// The jar runs all year. From March nobody will charge Terry, and that is how he knows. It pays for Dave in September. In October he gets fined again.
// "Which two?" is Dave, who has watched the same two men at the river wall every New Year's Eve for fourteen years, and thinks they are Russian.
// She has answered the whole mystery, on the first night, to the only man in London who would want to know, and the bacon catches fire.
// Dave's arm is the first line of something. It gets its laugh and nobody picks it up. He writes it in his notebook.
// The raffle is drawn in October: sixty-four pounds, if you are on "arthur". Ask again in April.
// The mug is the other Jubilee one. "Mum said" is all Reet knows about it until November.

VAR raffle_name = "none"      // what you have put a pound on for Mr Prewitt's first name: "none", "nigel", "adolf", "cuthbert" or "arthur"

~ sound("a-fistful-of-coins-going-in-a-jar")
... 1
Reet: That's five pound, Dave. What have you said?
Dave: Nothing yet. #whisper
Reet: Rules, Butter. No drink, no cards, no swearing. Since 1875. It's fifty pence a go.
Dave: So that's me with ten. #happy #whisper
Terry: And she never shuts. Every other shelter in London's shut by two. She was open New Year's Eve!
Reet: Dead. I only ever get the same two.
Dave: Which two? #whisper
~ sound("something-catching-fire-in-a-pan")
... 1
Reet: Bacon! #shout
{ day_shift():
  Reet: And don't lean on that, it's my flannel.
- else:
  Reet: And mind my feet, I've got my slippers on.
}
Terry: They've shut Oxford Street, mind.
Dave: They ain't shut it. They've pedestrianised it.
Reet: Nine.
Dave: That's not swearing! #shocked
Reet: It is in here.
* What, pedestrianised?
  ~ tip(-0.5, "the swear jar")
  Reet: Butter! #shocked
* It's only a road.
  Terry: It was only a road, yes.
* ...
  Terry: See? Butter can't even say it.
- Terry: Forty-one years I've sat in that road. I hated every yard of it. #sad
... 3
Dave: Bastards. #clean Swines.
Reet: Eight.
Dave: And it's them new streetlights. They give you a tingle. #whisper
Reet: Where?
Dave: All down Hercules Road. #whisper
Reet: Where on you?
Dave: Left arm. I've wrote it down. #whisper
Reet: Hold your tea in the other hand.
Dave: It's not the bloody tea, Reet! #clean It's not the flaming tea, Reet!
Reet: Seven.
Yusuf: Excuse me. I'd like a pound on Mr Prewitt, please.
Reet: That's the raffle, Butter. Guess his first name. Nobody's ever liked to ask him.
Terry: It's between Adolf and Nigel.
* Nigel.
  ~ raffle_name = "nigel"
  ~ tip(-1, "a go in the raffle")
  Reet: You and half of Paddington.
* Adolf.
  ~ raffle_name = "adolf"
  ~ tip(-1, "a go in the raffle")
  Reet: I've had to start a second page for Adolf.
* Cuthbert.
  ~ raffle_name = "cuthbert"
  ~ tip(-1, "a go in the raffle")
  Reet: Do you know, I can see that.
* ...
  Reet: Have a think. He's not going to tell us tonight.
- ~ sound("a-pound-going-in-a-jar")
... 1
Reet: Hang on. Which jar's this?
Terry: I said you'd muddle them. Put one lot in that Jubilee mug, on the hook.
Reet: Not that one.
Terry: Why not?
Reet: Mum said.
Terry: What did she say?
Reet: "Not that one."
... 1
Reet: Dave. You've put your five pound in the raffle.
Dave: What have I got?
Reet: Five Nigels.
... 2
Dave: Bollocks. #clean Blast.
Reet: And you owe me two pound.
-> END
