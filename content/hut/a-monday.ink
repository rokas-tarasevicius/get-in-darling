# title: A Monday
# about: The hut gets something right and is insufferable about it. Then Reet asks who is at home.
# passengers: terry, reet, yusuf, dave
# doing: Has got it. Nobody talk to him
# months: jun
# order: 1

// Everything they work out about the night is right. Everything they work out about the man is wrong, and it stays wrong till October.
// There is no other fella and there is no other husband. It is one each. Nobody at the hut sees it, and nobody winks.
// The driver may well have got there. "They're married, Reet" is as plain as it can be said, and what she hears is that each of them is married to somebody. She is not being thick. She is busy.
// "That's a guilty scarf" is Reet's, and she is proud of it. In October she has to take it back.
// "Get him one" stays on the wall. Somebody does, on the last night.

VAR laurie_scarf = "heart"      // from he-sings or six-pounds-forty: "heart", "corgi", "rainbow" or "grey"

~ sound("a-rubber-on-lining-paper")
Terry: Nobody talk. I'm doing it.
Reet: D'you want red or brown, darling?
Terry: Nobody talk!
Terry: "Before 2009." Gone. "After January 1979." Gone. We've got the night, Reet! #happy
{ day_shift():
  Terry: Butter's had a copper, in the queue for the Astoria. New Year's Eve. And who goes past him in a cab? Prewitt!
  Terry: And I've had a roofer. Same night, same cab. He's up on top, and he's thrown his sandwich at it.
- else:
  Terry: I've had a copper, in the queue for the Astoria. New Year's Eve. And who goes past him in a cab? Prewitt!
  Terry: And Butter's had a roofer. Same night, same cab. He's up on top, and he's thrown his sandwich at it.
}
Reet: What was in it?
* Cheese and pickle.
  Terry: Cheese and pickle! #shout #happy
* ...
  Terry: What d'you think was in it? Cheese and pickle! #shout #happy
- ~ sound("a-fat-pen-on-lining-paper")
Yusuf: Shall I rub out "Get him one"?
Reet: You leave that where it is.
Yusuf: New Year's Eve 1979 was a Monday. "It is a Monday." It's been up there since January. #shocked
Terry: I was coming to that. Stand back.
~ sound("a-fat-pen-on-lining-paper")
... 1
Terry: Monday, the thirty-first of December, nineteen seventy-nine.
... 2
Reet: That'll always be there, that, darling. Whatever happens. #cry
Terry: It's felt tip, Reet.
Dave: Two witnesses, never met. They hadn't got that for the moon. #whisper
Yusuf: So I'll put, "Saw them. Two."
Reet: Who's "them"?
Terry: Him and this fella. Sat bolt upright, the pair of them.
Reet: So that's who he's out after, every night. This other fella.
Terry: Must be.
Reet: And who's he got at home?
... 3
Terry: The lodger.
* They're married, Reet. Him and the lodger.
  Reet: Who to? #shocked
  ... 1
* He cries in the kitchen, the lodger. With the tap on.
  Reet: Course he does. He knows.
* He bought the lodger a scarf.
  {
  - laurie_scarf == "corgi":
    Reet: With a corgi on. He must think that man was born yesterday.
  - laurie_scarf == "rainbow":
    Reet: That rainbow one? The neck of the man!
  - laurie_scarf == "grey":
    Reet: On borrowed money!
  - else:
    Reet: "I love London." I bet he does.
  }
* ...
  Terry: He gets his tea for him and everything.
- Reet: So he's got a man at home washing his back and cutting his toenails, and he buys him a scarf.
Reet: That's a guilty scarf.
Reet: And he's out till all hours after some fella he had in a cab.
... 2
Reet: Men.
Terry: And he was a copper! He used to nick people for it!
Yusuf: Hasn't the lodger got a husband, though? He bought him that badger.
Reet: Does he know about all this, the husband?
Terry: He don't even know who the badger's from.
... 3
Dave: So that's two each.
... 2
Terry: It's very fair, when you put it like that.
Reet: That's not the point, Terry!
-> END
