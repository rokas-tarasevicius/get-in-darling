# title: Shrunk
# about: Terry is asleep in the cab with a mask on, and they are all at the window. Somebody has shrunk Dave's shoes.
# passengers: dave, reet, yusuf, terry
# doing: Taking his shoes off
# months: jun
# order: 3

// It is his ankles. He writes it down. They are all looking the other way.
// The slippers are Reet's, and they live here, and so does she. He goes home in them. Jackie finds them in September.

VAR terry_letter = "put back"     // from door-pocket. "terry" means he knows what they think, and is making the most of it

Reet: Get back from that window. He'll see you. #whisper
* Who will?
  Reet: Terry. He's asleep in your cab. #whisper
* ...
  Reet: Terry's asleep in your cab. #whisper
- ~ sound("slow-breathing-through-a-mask")
... 2
Yusuf: Is that oxygen? #shocked #whisper
Reet: He's put it on himself. He never said a word to nobody. #cry
Dave: That's for snoring.
Reet: Shut up, Dave.
Dave: Can I sit down? Somebody's shrunk my shoes.
Yusuf: Who has?
Dave: They've been in the flat. These were nines on Tuesday. #whisper
Yusuf: Have they done both?
Dave: One, I'd have noticed. #whisper
~ sound("a-shoe-coming-off")
... 1
Dave: They've done the socks and all. Look at that. That's gone right in. I'm writing that down. #whisper
Reet: Put your shoes on, Dave! There's a man dying out there!
... 3
Dave: I can't get them on.
... 3
Reet: Oh, for God's sake. Have my slippers.
... 1
Dave: They're pink.
Reet: They're warm. Do as you're told.
Yusuf: What are your slippers doing here, Reet?
Reet: He's waking up! Everybody do something! #whisper
~ sound("three-people-stirring-empty-mugs")
~ sound("cab-door")
... 2
Terry: What are you all stirring?
{ terry_letter == "terry":
  Reet: Did you have a nice sleep, darling?
  Terry: I saw a light, Reet. #sad
  ... 2
  ~ sound("a-mug-breaking")
  ... 1
  Terry: It was ever so bright. I thought, no. I've not had my pudding.
  Reet: You sit down! Dave, get up! #cry
- else:
  Reet: Nothing! Did you have a nice sleep, darling?
  Terry: Why's Dave got your slippers on?
  Reet: Never you mind about Dave. You sit down. Up, Dave!
}
Dave: I've only just got these on.
-> END
