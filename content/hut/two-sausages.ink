# title: Two sausages
# about: Everybody is being nice to Terry. He can't think what he has done.
# passengers: terry, reet, dave, yusuf
# doing: Looking at his plate
# months: mar
# order: 1

// Dave is the one who can't breathe, and he is on his feet for the whole scene. Nobody sees it. Do not help them.
// The chair with its back to the wall is Dave's. In September the dog is on it.
// He is the only one who is not nice to Terry, and Terry says so in September.
// She has never let anybody off fifty pence in her life. That is what frightens Terry, more than the sausages.

VAR terry_letter = "put back"     // from door-pocket. "terry" means he knows what they think, and is making the most of it

{ terry_letter == "put back":
  Reet: I went through Terry's cab, Friday, for my eleven teas. There's a letter. St Thomas'. #whisper
  Reet: They'd have the badge off him. So nobody says nothing. We're going to be nice to him. #whisper
  Yusuf: What's he got? #whisper
  Reet: "You stop breathing altogether." #whisper
}
~ sound("somebody-out-of-breath-in-a-doorway")
... 2
Dave: They've made that pavement steeper. #tired
Reet: Who have?
Dave: Council. Overnight. All the way up from the river. Ask yourself why. I've wrote it down.
~ sound("the-hut-door")
... 1
Reet: Get up, Dave. Let Terry sit down.
Dave: I've only just sat down!
Reet: Up. There you are, darling.
~ sound("a-chair-scraping")
... 1
Terry: Who's "darling"?
~ sound("a-plate-being-put-down")
... 1
Terry: What's this?
Reet: Two sausages.
Terry: I asked for one.
Reet: You've got two.
... 3
Terry: What's wrong with them?
Reet: Nothing's wrong with them. Eat.
Terry: I don't want two bloody sausages! #clean I don't want two flaming sausages!
... 2
Terry: That's fifty pence. For the jar.
Reet: You keep it, darling.
... 4
Terry: That seat's been moved again. I've been driving about with my chin on the wheel.
Yusuf: I'm really sorry to hear that, Mr Noakes.
Terry: I was having a go at Butter!
* It was wrong when I got it.
  Reet: Butter! #angry
* Sorry, Terry.
  Terry: Don't you start. #shocked
* ...
  Terry: Nothing? #shocked
- Terry: Will somebody please answer me back?
Dave: There's nothing the matter with him. He snores.
Reet: Shut up, Dave.
Dave: Twenty years I've ranked behind him at Paddington. He sounds like a pig in a skip.
Terry: A pig in a skip! #happy
Reet: Dave!
Terry: You want to see yourself eat! You look like you're posting it! #happy
Reet: You're not to upset him, Dave!
Terry: He's not upsetting me! It's the first decent thing anybody's said to me since Tuesday!
Reet: Eat your sausages, darling.
... 3
{ terry_letter == "terry":
  Terry: I'll try, Reet. I'll do my best. #sad
  Reet: Isn't he brave. #whisper
- else:
  Terry: I'm not hungry. #sad
  Reet: He's off his food. #whisper
}
Dave: He's had two bacon rolls and my chair.
-> END
