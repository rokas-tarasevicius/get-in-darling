# title: Sauce
# about: Imogen has asked you both to help teach the traffic lights. The hut has had a meeting about what you said.
# passengers: reet, terry, yusuf, dave, imogen
# doing: Having a meeting about you
# months: apr
# order: 1

// Imogen is on the outside of the hatch, in the rain, from the start. Nobody knows until she says so.
// It is the first time in his life that anybody has written down what Dave says.
// She knows why that red is four seconds longer. It is a note, and it is hers. It comes out in July.

VAR teach_lights = false       // from no-football and the-slowest-cab-in-london: true if you said you would help her

~ sound("a-hut-full-of-people-stopping-talking")
... 2
Reet: Shut the door, Butter. There's been a meeting.
Yusuf: "Item one. An evening a month, teaching the traffic lights to look."
Yusuf: "Mr Noakes said, not while he's breathing."
... 2
Reet: You're breathing lovely, darling.
Terry: And what did you say, Butter?
{ teach_lights:
  -> said_yes
- else:
  -> said_no
}

=== said_yes ===
* I said yes.
  ... 4
* It's only an evening a month.
  ... 4
* ...
  ... 2
  Terry: That's a yes. #shocked
  ... 3
- Terry: Yusuf. Tell Butter nobody's talking to Butter.
Yusuf: Nobody's talking to you. I'm so sorry.
Terry: Don't say you're sorry!
Yusuf: He says I'm not sorry.
Reet: Ask Butter does Butter want sauce.
Yusuf: Would you like any sauce?
* Red, please.
  Yusuf: Red, please, Reet.
  Reet: Tell Butter it's brown.
* Brown, please.
  Yusuf: Brown, please, Reet.
  Reet: Tell Butter there's only red.
* ...
  Yusuf: I'm not getting anything, Reet.
  Reet: Tell Butter that's brown, then.
- Yusuf: How long does it go on for?
Reet: Till the roll's gone.
~ sound("a-bacon-roll-being-eaten-with-everybody-watching")
... 5
Reet: All gone?
... 1
{ day_shift():
  Reet: Evening, Butter! Where've you been? #happy
- else:
  Reet: Morning, Butter! Where've you been? #happy
}
-> at_the_hatch

=== said_no ===
* I said no.
  Terry: Good.
* They can do their seven years.
  Terry: Good. I'd have said that, if I'd thought of it.
* ...
  Terry: That's a no. Good.
- Reet: That roll's on the house.
Terry: What would you even learn them? I don't know how I do it. I look, and I go.
Yusuf: You say, "Go on, then." Every time you pull out.
Terry: Do I? Who to? #shocked
... 2
Yusuf: I always thought it was the cab.
... 2
Terry: Well, I'm not telling them that.
-> at_the_hatch

=== at_the_hatch ===
Imogen: I'm so sorry. I can hear all of this. #outside
... 3
Reet: Cabbies only past here.
Imogen: I know. I'm only standing near it. Is he a cabbie? #outside
Reet: He's nearly.
Terry: It's raining on her, Reet.
Reet: I can see what it's doing. How d'you have your tea?
Imogen: However it comes. #outside
Reet: Well, somebody brought her up.
Dave: Is that laptop listening? #whisper
Imogen: Yes. Sorry. I can shut it. #outside
Dave: No, no. Leave it open. #whisper
Dave: Pigeons knock off at five. Ask yourself who they work for. #whisper
~ sound("very-fast-typing")
... 2
Dave: She's writing it down. #shocked #whisper
Dave: There's a crossing on the Kennington Road. That red's four seconds longer than any red in London. I've timed it. #whisper
Dave: There's never nobody on it. It's a tunnel. I'm up to page nine. #whisper
Imogen: Which crossing? #outside
Dave: By Black Prince Road. #whisper
... 3
Imogen: I'd have to look into that. #outside
Dave: She's stopped typing. Did you hear that? #happy #whisper
Dave: What's it on, that thing? 5G?
Imogen: Yes. #outside
Dave: I knew it. It's gone right through my fillings.
Reet: Chew on the other side.
-> END
