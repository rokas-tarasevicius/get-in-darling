# title: Mind the salt
# about: The April day you were off. Terry shows you what happened, with the sauces.
# passengers: terry
# doing: Showing you, with the sauces
# months: apr
# changeover: day

// He carries: Nigel does not shift a cone. Rumana knows the runs better than Yusuf does, and there is a baby, eight pounds one.
// The wrong London. Imogen wants somebody to teach her traffic lights, an evening a month.
// She asked you as well. He does not know what you said, and you do. The hut has a meeting about it straight after this.
// He never says he liked any of it. He puts a napkin round the salt.

VAR teach_lights = false     // from no-football and the-slowest-cab-in-london: true if you said you would help teach them

Terry: Don't touch that sauce. That's Nigel.
* [Move the sauce.]
  Terry: You can't move him! That's the whole trouble with him!
* I've met Nigel.
  Terry: Then you know he doesn't shift.
* ...
  Terry: He's got a cone. Pretend he's got a cone.
- Terry: Your roll's the bridge. This fork's me. Yusuf's missus is in the back, having it, and he won't shift.
Terry: So she's had me down the tram tunnel, the wrong way. Under this napkin, and up behind him.
Terry: And she's calling it! Every turn! She knows the runs better than he does. She called me a donkey.
... 3
Terry: That's her. The salt. Eight pound one.
... 3
Terry: Then it's a Canadian, off to a wedding at St Paul's. That's the pepper.
Terry: Only his St Paul's is in Ontario. That's that lamp post, over the road.
Terry: Some minicab took him to Ontario Street. He's three thousand miles late, and he wants a receipt.
... 1
Terry: And the traffic light woman. Why did I hoot? I said, he's a prick. She wrote it down. #clean And the traffic light woman. Why did I hoot? I said, he's an idiot. She wrote it down.
Terry: An evening a month, she wants, teaching traffic lights. Over my dead body, I said. She wrote that down.
{ teach_lights:
  ... 2
  Terry: You've put the lid back on Nigel.
- else:
  Terry: You'd have said the same.
}
... 2
Terry: You can eat the bridge now. It's going cold.
* Pass the salt.
  Terry: She's only just gone off. #whisper
* [Reach for the salt.]
  Terry: Mind her head! #whisper
* ...
  ~ sound("a-napkin-being-tucked-round-a-salt-cellar")
  ... 2
  Terry: There's a draught. #whisper
- -> END
