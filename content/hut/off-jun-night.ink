# title: It's still coming
# about: The June night you were off. Terry is bursting, and there is something in the pipe with feathers on. He knows what it is.
# passengers: terry, shelley
# doing: Standing outside the toilet with his legs crossed
# months: jun
# changeover: night

// Shelley is behind a door with her arm down a toilet. It is a feather boa. Terry put it down there, at nine o'clock, so that nobody would see it. He has needed to go since midnight.
// He gets faster as it goes on, until she asks who would do a thing like that. Then he owns up, and he whispers it.
// Shelley talks like a consultant, but keep that for the cab, next month. Here she is only his daughter, and kind, and she thinks it would suit him.
// He carries: the roofer on the Astoria, New Year's Eve 1979, and a cab with its light on that came through Sutton Row and wouldn't stop. Cheese and pickle.
// Iggy has not spoken since 2011. It is the last joke of the year, and this is the only place a day driver hears it, so nothing may get on top of that.
// Mr Prewitt wanted a scarf for his lodger. You were there that afternoon when he got one, and Terry was not.
// Three clergymen and a comedian. Nobody has told him how it ends.

VAR laurie_scarf = "heart"     // from he-sings: "heart", "corgi", "rainbow" or "grey"

~ sound("somebody-up-to-the-elbow-in-a-toilet")
Shelley: There's something down here, Dad. It's got feathers on. #outside
Terry: I don't care what it's got on, Shell. I've been bursting since Parliament Square.
* What did you stop there for?
  Terry: I never stopped! I went round it! Three times!
* Go up against the back wheel.
  Terry: I'm allowed. That's the law, that is. Only she's electric now.
* ...
  Terry: Don't run anything.
- Terry: A priest, a rabbi and an imam. I said, what's this, a joke? They never laughed, none of them.
Terry: Some comedian's dying up at Tommy's, and all three think he's theirs.
~ sound("something-long-and-wet-coming-up-a-pipe")
... 1
Shelley: It's pink, Dad. It's still coming. #outside
Terry: Before that it's a drag queen, and a man with a dog. And a fella called Iggy.
Terry: He's not said a word since 2011, Iggy. I tried him on the football. Nothing.
Terry: The one with the dog's a roofer. New Year's Eve 1979, he's up on the Astoria.
Terry: Cab comes through Sutton Row, two fellas in it. Got its light on, and it won't stop.
Terry: So he's thrown his sandwich at it. Cheese and pickle! On paint!
~ sound("a-great-deal-more-of-it")
... 1
{
- laurie_scarf == "corgi":
  Terry: Prewitt's after a scarf for his lodger. I said, you got him one this afternoon! With a corgi on!
- laurie_scarf == "rainbow":
  Terry: Prewitt's after a scarf for his lodger. I said, you got him one this afternoon! It's all colours!
- laurie_scarf == "grey":
  Terry: Prewitt's after a scarf for his lodger. I said, you got him one this afternoon! It's not paid for!
- else:
  Terry: Prewitt's after a scarf for his lodger. I said, you got him one this afternoon! It's got London on!
}
Terry: He said, "Did he like it?"
... 3
* He put it straight on.
  Terry: Then you tell him. I've had to go back and look at the shop.
* He had a bit of a cry.
  Terry: Did he have the tap on?
* ...
  Terry: How should I know? I've had to go back and look at the shop.
- ~ sound("one-enormous-gurgle")
... 2
Shelley: It's a feather boa. Who'd put a feather boa down a toilet? #outside
... 4
Terry: She give me it for a tip, the drag queen. She said it was my colour. #whisper
... 2
~ sound("a-bolt-going-back")
... 1
Shelley: It is, Dad. You can go in now. I've hung it up to dry. #outside
-> END
