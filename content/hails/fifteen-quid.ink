# title: Fifteen quid
# about: Fliss built a gold-medal garden, and on the last day she bought her own tree back.
# passengers: fliss
# from: sloane-square
# to: street
# when: may, day, rush
# once: yes

// Nine feet of tree, out of both your windows. She has had no sleep. She laughs instead of crying, and you can hear which.
// The show sells its plants off at four on the last day, which is why this says rush.
// Whatever anybody says, the tree ends up on the forecourt at Chadwell Lodge, Saffron Hill. By Friday there are three pensioners behind it.
// If the driver never stopped for her, Terry sent it there. He'd had a hedge.

Fliss: Mind the bees. They're with the tree.
* How many have you got?
  Fliss: They won't stand still.
* That's a big tree.
  Fliss: Nine foot. It was ten. We met a bus stop.
* ...
  Fliss: They like you. Don't do anything about it.
- Fliss: I built that garden. The gold one. They sell it all off on the last day. #laugh
{ shuffle:
  - Fliss: There's a man gone home to Purley on the train with my waterfall.
  - Fliss: Two ladies had a fight over my moss. One of them's a magistrate.
}
... 30% 30
Fliss: Fifteen quid. I said, "I made that." He said, "That's nice, love. Cash or card?"
* You bought your own tree?
  Fliss: I got him down from twenty! #happy
* Did you say you'd won?
  Fliss: He said, "Then you can afford it."
* ...
  Fliss: I asked for a bag.
- ... 70% 55
Fliss: Ten months, that took me. It was up for five days. #laugh
-> kerb

=== kerb ===
Fliss: That's me. Fourth floor. The one with the window box.
* Will it fit?
  Fliss: No. I've known that since Sloane Square.
  -> up_the_stairs
* I know an old folks' home with a bare forecourt.
  -> the_forecourt
* ...
  Fliss: It won't fit. I've known that since Sloane Square.
  -> up_the_stairs
- -> END

=== the_forecourt ===
Fliss: Has it got sky?
* It's got nothing else.
  Fliss: Oh, it'd love that. #happy
* They'll only smoke behind it.
  Fliss: That's all right. It's had judges all week.
* ...
  Fliss: You're thinking of your upholstery.
- Fliss: It won't see October, mind. Tell them not to get attached.
... 2
~ tip(5, "a tree with some sky")
~ leaves("nine feet of tree, for Saffron Hill")
~ gets_out("fliss")
Fliss: Right. Bye, then. #outside
... 4
Fliss: What do I owe you? #outside
* That's nice, love. Cash or card?
  Fliss: Oh, piss off. ...Card. #outside #laugh #clean Oh, get lost. ...Card.
* Fifteen quid.
  Fliss: I'll give you twelve. #outside #laugh
* ...
  Fliss: Keep the bees. #outside #laugh
- -> END

=== up_the_stairs ===
~ tip(3, "not laughing")
~ gets_out("fliss")
~ sound("a-tree-being-pushed-through-a-front-door")
... 4
Fliss: It's in! #outside #happy
... 3
Fliss: It won't go up. #outside
... 2
Fliss: It won't come out, either. #outside
... 2
Fliss: Mr Osei! You'll have to go round! It won a gold! #outside #shout
... 3
Fliss: He wants it for his mum's home. It's got a forecourt. #outside #shocked
... 2
Fliss: Driver? How far's Saffron Hill? #outside
~ leaves("nine feet of tree, for Saffron Hill. And most of the bees")
-> END

=== on_hard_brake ===
Fliss: That's annoyed them. Nobody wave your arms.
-> DONE

=== on_bump ===
Fliss: There goes the blossom. It's all right. The judges have been.
-> DONE

=== lull ===
Fliss: I slept in it on Tuesday. It's mostly pond.
-> DONE

=== on_stuck ===
{ once:
  - Fliss: Don't open a window. They've only just sat down.
  - Fliss: It wants watering every twenty minutes. I've given it my tea.
}
-> DONE
