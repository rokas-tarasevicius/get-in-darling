# title: Funny number
# about: Laurie walks as far as your cab with you. He has something to tell you, so he tells you something else first.
# passengers: laurie
# doing: Outside, by your cab
# months: nov
# order: 6
# keeps: lodge_door

// The last thing in November, so that the month ends on a door: his own key, or a chair that wipes clean. Whichever you gave him.
// In 2000 Arthur had the pen. He stopped at three hundred and twenty and left the next one free, and he never said so.
// Nobody explains it, least of all Laurie. When the plate goes, let it lie there.
// Then the room. Chadwell Lodge, on Saffron Hill: the front door that belongs to somebody, the landlady with a bell, the nine-foot plant. You know it, or Terry told you.
// Carl's card has been on the wall since February. "Dacres. Doors hung." Dave wanted to know what they had done.
// He is not to be sad about it. He has decided. He is telling you what the furniture is like.
// On the second of January he goes to call on him, and goes every day after that.

VAR lodge_door = false        // true if you gave him Carl's card, so that Arthur can have his own front door on his room

~ sound("the-last-few-rockets-over-the-river")
... 2
Laurie: That boy asked me why the Book stops. I wasn't going to say, in front of the sausages.
... 2
Laurie: Arthur was two years cutting it. At the kitchen table, every night. I'd hear him say sorry to them.
* Who to?
  Laurie: The streets.
* ...
  Laurie: The streets, dear.
- Laurie: The other four wanted a round number. He had the pen.
Laurie: And one night he puts the lid on it. "That's it," he says. "Three hundred and twenty."
Laurie: I'm washing up. I said, "Funny number." He said, "Is it?"
... 4 #hold
Laurie: I'm not quick. I'd been up to my elbows in other people's tights since noon. It's a good ten minutes. #hold
... 4 #hold
Laurie: And I dropped the plate. #hold
... 7 #hold
* Was it a good one?
  Laurie: It was his mother's.
* ... #10s
  Laurie: It was his mother's.
- ... 3
~ sound("one-more-rocket")
... 2
Laurie: That Kofi's sitting with him. Wide awake. It's marvellous.
... 3
Laurie: They've got a room for him.
* Where?
  Laurie: Saffron Hill. It's called Chadwell Lodge.
* ...
  Laurie: It's only down the hill. Chadwell Lodge, on Saffron Hill.
- Laurie: From the second of January. It's his birthday. They do a cake.
Laurie: That's where he lived, you know. Saffron Hill. Fagin. I thought, well. He'll want his scarf back.
... 2
* There's a landlady there. She calls time.
  Laurie: Does she? Has she got a bell?
  ... 1
  Laurie: He'll time her.
* There's a nine-foot plant. They all smoke behind it.
  Laurie: He'll stand there and tell them they can be seen.
* ...
  Laurie: You've gone quiet. You know it, don't you? You think it's all right.
- Laurie: I've told him it's an hotel. He wanted to know, was there a night porter.
... 2
Laurie: I went and sat in it, on Tuesday, by myself. It's a good size.
Laurie: It's only got a number on the door.
... 3
* [Fetch him the card off the wall. "Doors hung."]
  ~ lodge_door = true
  ~ sound("the-hut-door")
  ... 1
  -> the_card
* They'll look after him.
  Laurie: I know they will. They've got a rota.
  -> wipes_clean
* ... #12s
  -> wipes_clean

=== the_card ===
Laurie: "Dacres. Doors hung." What do I want with a door?
* He'll bring your own one. He did it for his mum.
  ... 3
* ... #10s
  Laurie: There's one there already, dear. It's only that it isn't ours.
  ... 3
- ... 1
Laurie: What, our front door? #shocked
... 4
Laurie: So he'd have his key.
... 4
Laurie: And I'd have to knock. #laugh
... 3
Laurie: I'd be calling on him.
... 4
Laurie: I shall want a new shirt.
-> END

=== wipes_clean ===
... 2
Laurie: There's a chair in it, for me. "For visitors," she said.
... 4
Laurie: It wipes clean.
-> END
