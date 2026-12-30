# title: Twenty to four
# about: There is a set of traffic lights over the road, and no hole. Dave has photographs. Reet has other ideas.
# passengers: dave, reet, terry, yusuf
# doing: Dealing out photographs
# months: feb
# order: 1

// From here on it is Alan. They swap him now and then, there are about sixty of him, and after this nobody tells her. He never speaks.
// He goes green because somebody is standing at the hatch at twenty to four, and he has an eye. Nobody says so, here or ever.
// He bought forty walkie-talkies, for when they turn the phones off. Nobody has ever answered him. In November somebody does, and that is the word she uses.
// "Ask yourself why" is Dave's, and he says it whenever he can. In November he says it to a traffic light.
// Dave has to sit down. He is sitting down. It gets its laugh.
// He stands there on red, day and night. Only the green comes at twenty to four in the morning. She is up. Nobody asks why.
// The lamp is the one that would not go through the door at Brook Drive.

~ sound("one-enormous-bark")
... 1
Reet: Cabbies only, Dave. What have I said?
Dave: She's not a customer. She's in custody. #whisper
Terry: She's a sausage dog.
Dave: She's the Asset. Act normal. #whisper
Dave: And who's had their walkie-talkie on? Show of hands. #whisper
... 2
Terry: Mine's still in its wrapper.
Dave: Twelve years I've stood in my kitchen, nine o'clock every night. "Is there somebody there?" #whisper
Terry: What do you want us to say?
Dave: "Yes." #whisper
... 1
Dave: Right. Photographs. Not under that lamp. We don't know who sent it. #whisper
~ sound("photographs-being-dealt-out")
... 1
Dave: Tuesday. Wednesday. #whisper
Terry: That's the same photograph.
Dave: Exactly. Ask yourself why. #whisper
Dave: Don't look round. Traffic lights, over the road. No hole. Nobody digging. #whisper
Dave: Red all day, red all night. Twenty to four every morning, green. Who for? #whisper
{ day_shift():
  Dave: You're on days. You'll have been asleep. They rely on that. #whisper
- else:
  Dave: It's out there now. I said don't look! #whisper
}
* What does it want?
  Dave: That's all I've got on page one. "What does it want?" #whisper
* It's traffic lights, Dave.
  Dave: That's how good it is. #whisper
* ...
  Dave: Butter's seen it. Look at that face. #whisper
- Reet: Give us one here.
... 3
Reet: He looks cold.
Terry: It's traffic lights, Reet.
Reet: He's been stood out there all week, and which of you's said hello?
Dave: You don't say hello to it! #scared
Reet: What's he called?
Terry: "Temporary traffic lights."
Reet: Alan.
... 2
Terry: I had an Uncle Alan. He always waited in the car.
Dave: You've given it a name. That's how they get in. #scared
Reet: And what's hers?
Dave: The Asset.
Reet: Her name, Dave.
~ sound("a-dog-sighing")
... 1
Dave: She hasn't said.
Yusuf: Excuse me. These have got two different numbers on the back. It isn't one light, it's—
Terry: Drink your tea, son.
Yusuf: But this one hasn't even got the same—
Reet: The same what?
... 2
Yusuf: The same mud on. He's had a wash. #scared
Reet: There you are. He looks after himself.
Dave: I've got to sit down. #sick
Reet: You are sitting down.
... 2
Dave: Then they've put something in the tea. #whisper
Reet: I have. Sugar. Drink up.
{ day_shift():
  Reet: Twenty to four? I'm having my toast then. I'll give him a wave.
  Terry: You'll be home in bed.
  ... 2
  Reet: Who's left that door?
  Dave: Don't wave at it, Reet. It'll wave back. #scared
- else:
  ~ sound("the-hatch-going-up")
  ... 1
  Reet: Alan! D'you want some toast? #shout
  ... 2
  ~ sound("a-traffic-light-clicking-to-amber")
  ... 3
  Reet: He's thinking about it.
}
-> END
