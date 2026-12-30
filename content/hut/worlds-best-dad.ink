# title: World's best dad
# about: Imogen gets a mug. Reet finds out how old Alan is.
# passengers: imogen, reet, yusuf
# doing: At the hatch. However it comes
# months: may
# order: 3
# keeps: teach_answer

// Imogen never tells lies. She tells one here, for Reet.
// If you are teaching the lights to look, this is the one question. She writes down your exact words, and reads them back to you in October.
// "Up the road" is another lie, and nobody notices that one.
// "I give him a wave" is the whole answer to what Imogen is asking. She lets it go by, and so does everybody.

VAR potters = "told"            // from the-pillar: "told" or "kept"
VAR teach_lights = false          // from no-football and the-slowest-cab-in-london
VAR teach_answer = "stop"       // what you do if you don't know what a thing is: "stop", "lights" or "ask"

Reet: There's a postcard come for the driver.
Imogen: Excuse me. Could I possibly— #outside
Reet: I've read it.
{ potters == "told":
  Reet: It's Seven Dials. "Still married. Separate sandwiches. G. and S."
- else:
  Reet: It's Seven Dials. "You're a gentleman, or whatever you are. S." Somebody's drawn a moustache on the pillar.
}
Imogen: Sorry. You finish. #outside
Reet: I have finished. You're not having it in paper, you've been stood at that hatch since April. Here.
~ sound("a-mug-on-a-wooden-shelf")
... 1
Imogen: It says "World's Best Dad". #outside
Reet: It's the only one going spare.
Imogen: Whose was it? #outside
Reet: He went on the minicabs. We don't say his name.
... 1
Imogen: I'll try to live up to it. #outside
{ teach_lights:
  -> one_question
- else:
  -> how_old
}

=== one_question ===
Imogen: You did say yes. So I've got a question. It's this. #outside
Imogen: If you don't know what a thing is, what do you do? #outside
* Stop.
  ~ teach_answer = "stop"
* Stop, and leave your lights on, so it can see you.
  ~ teach_answer = "lights"
* Ask it if it's all right.
  ~ teach_answer = "ask"
* ... #12s
  ~ teach_answer = "stop"
  Reet: You stop. What else would you do?
- ~ sound("pen-on-paper")
... 1
Imogen: In those words? #outside
Reet: What other words are there?
-> how_old

=== how_old ===
Imogen: Can I ask about one of mine? It goes green at twenty to four every morning, for nobody. #outside
Reet: I know. I give him a wave.
Imogen: You're always here. #outside
Reet: I'm only up the road.
... 2
Reet: That's Alan.
Imogen: Who's Alan? #outside
Reet: Tall. Yellow boots. Keeps himself to himself.
Imogen: They swap them round. There are about sixty of— #outside
* [Shake your head at her.]
  ... 3
* That's Alan.
  ... 3
* ...
  Yusuf: Drink your tea, miss.
  ... 2
- Imogen: Yes. That's Alan. #outside
Reet: And how old is he?
... 3
Imogen: One. #outside
Reet: One! What's he doing out at that time of night? #shocked
... 2
Imogen: I'll speak to him. #outside
-> END
