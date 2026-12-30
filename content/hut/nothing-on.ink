# title: Nothing on
# about: There is an envelope for Rosalie. She says nothing, and goes to do the cups, and finds Raymond.
# passengers: raymond, rosalie, reet, terry, yusuf
# doing: Very quiet tonight
# months: nov
# order: 2

// Rosalie is the girl who came out of a big house in August with the recycling. The people she worked for had her passport.
// It has come back in a plain envelope, with no stamp. It was Mr Sparrow. Nobody here knows, and nobody guesses.
// The big fella with the pie, Wednesdays, is Gerald. In July she thought he was in drains.
// Lobsters do this. He is a customer, and he is shy.

VAR hut_saved = true          // from get-lost: false if you got Gerald there in time to vote

{ hut_saved:
  Reet: One short! It was that big fella with the pie! He's not in drains at all!
  Yusuf: What is he, then?
  Reet: Late. So we're stopping where we are, and you can all wipe your feet.
- else:
  Reet: It was that big fella with the pie! He's not in drains at all!
  Yusuf: What is he, then?
  Reet: On time. They're coming with a lorry, the fourth of January.
}
Reet: Rosalie. This has come through the hatch for you. There's no stamp on it.
{ day_shift():
  Terry: That's her with the custard, Butter. Out of the big house. She does Tuesdays. #whisper
}
~ sound("an-envelope-being-opened-very-carefully")
... 3
Yusuf: What is it?
... 1
Rosalie: It's my passport. #whisper
... 2
Terry: Who sent you that?
Reet: It don't say.
... 3
Rosalie: I'll do the cups.
~ sound("one-tap")
... 3
Rosalie: Ma'am Reet? He isn't moving. #scared
Reet: Who isn't?
... 2
Reet: Oh, no. Oh, Raymond. #cry
Terry: Let me have a look. Mind out.
... 2
Terry: He's gone, Reet. There's nobody in there. You can see daylight. #whisper
~ sound("a-hat-coming-off")
... 1
Reet: On top of everything. #cry
Terry: He was a customer. #sad
... 2
Yusuf: What happens now?
* Somebody ought to say something.
  Terry: He liked his fan. #sad
* Is there any bread?
  Reet: Butter! #shocked
* ...
  ... 2
- Reet: I can hear you, Terry.
Terry: I never said a word!
Reet: You were thinking about bread.
Terry: I was thinking about the river! #shocked
Rosalie: Ma'am? There's something behind the plug. It's soft. #whisper
... 2
Rosalie: It's very cross. #whisper
~ sound("something-soft-and-cross-walking-out-from-behind-a-plughole")
... 2
Yusuf: That's Raymond!
Reet: Then who's that? #shocked
... 1
Terry: That's his coat. He's took his coat off.
... 2
Reet: Well, turn round, the lot of you! He's got nothing on! #shout
-> END
