# title: To whom it may concern
# about: Dave has written thirty-eight pages about a crossing on the Kennington Road. You know what is on it.
# passengers: dave, yusuf, reet
# doing: Not licking an envelope
# months: jul
# order: 4
# keeps: dave_tunnel

// By now the driver has had Leon in the back, or Imogen on that crossing, or has been told by Terry. Dave has not.
// He had a boy. He tells you in August. Here he wants to know how you get a name put on something, whether you tell him or not, and he won't say what for.
// If you say that Imogen does them, he says "his name". It is the only time it slips out. Nobody asks whose. Leave it there.
// "Same thing" is about where Reet lives. It goes by.
// The vote is on Bonfire Night, and one Member of Parliament gets lost. He has the pie, Wednesdays. He thinks that they think he is in drains.

VAR dave_tunnel = "his tunnel"     // "leon" if you told him what is really on that crossing. "his tunnel" if you let him keep it

Reet: It's that museum again. They've got to have a vote on us first. In Parliament. Fifth of November.
Dave: That's been tried. #whisper
Yusuf: Do we know anybody in Parliament?
Reet: There's that big fella who has the pie, Wednesdays. But he's in drains.
Dave: Yusuf. You lick it. #whisper
Yusuf: Why me?
Dave: They've already got you. You've been to Stansted. #whisper
~ sound("a-very-big-envelope-being-licked")
... 2
Reet: "To whom it may concern." Who's that, then?
Dave: That's what I'm trying to find out. #whisper
Dave: That crossing on the Kennington Road, Butter. Four seconds longer than any red in London. #whisper
Dave: And there's nobody on it. Ask yourself why. #whisper
* Still a tunnel, is it?
  Dave: It's a tunnel. Thirty-eight pages. I've done it in felt tip. #whisper
* ...
  Dave: Tunnel. That's thirty-eight pages, that is. In felt tip. #whisper
- Yusuf: Where does it go?
Dave: Down. #whisper
... 2
* It's not a tunnel, Dave.
  -> not_a_tunnel
* [Pass him the stamps.]
  -> second_class
* ... #12s
  -> second_class

=== not_a_tunnel ===
~ dave_tunnel = "leon"
Dave: Is it worse than a tunnel? #scared #whisper
* Somebody got run over there.
  Dave: Who did?
* It's a man's name.
  Dave: Whose?
* ...
  Dave: Go on. I'm sat down. #whisper
- Yusuf: Miss Sarpong ran a man over there, sixteen years ago. So she's put his name on the map.
... 2
Dave: What name?
Yusuf: Leon.
... 3
Dave: And they all stop for him? All them people?
Yusuf: Every time.
Dave: With nobody looking?
... 2
Yusuf: Yes.
... 5
~ sound("a-felt-tip-going-through-thirty-eight-pages")
... 2
Reet: What are you crossing it out for? You've been at that since March!
Dave: She put a man's name on it. That's better than mine.
... 4
Dave: Does it have to be a road, d'you know? #whisper
* What d'you mean?
  Dave: No. Nothing.
* ...
  Dave: No. It don't matter.
- ... 4
Yusuf: What shall I do with the envelope? I've licked it.
... 2
Dave: Eat it. #whisper
-> END

=== second_class ===
Dave: Second class. They don't read second class. #whisper
~ sound("four-stamps-being-thumped-on")
... 1
Yusuf: You've put an address on the back.
Dave: It's not mine. I'm not stupid. I've put Reet's. #whisper
Reet: That's not my address. That's the hut!
Dave: Same thing. #whisper
... 3
Dave: It'll have a name, that tunnel. You don't put a thing in the ground with no name on it. #whisper
... 2
Dave: Who d'you see, d'you know? About a name? #whisper
* You'd want Imogen. She does them.
  ... 3
  Dave: I'm not giving them his name. #whisper
* What would you call it?
  ... 4
  Dave: No. Nothing.
* ...
  ... 2
  Dave: No. It don't matter.
- ... 4
Reet: Drink your tea.
-> END
