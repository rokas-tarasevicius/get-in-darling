# title: The same two
# about: Yusuf reads out the last page of every one of Dave's notebooks. They have forgotten who is having a tea at the hatch.
# passengers: yusuf, reet, terry, joy, laurie
# doing: Reading the last page
# months: nov
# order: 3

// Every New Year's Eve since 2013, from this window. He thought they were the Russians. It is Arthur and Laurie, back at the wall with their own mugs.
// Laurie is Subject B. He has been outside the hatch with a tea since before it starts, and only the driver has noticed that he has stopped drinking it.
// Reet has said "the same two" since January. Joy drove them in 1979, and said so. Dave wrote it down. Nobody asked any of them.
// Joy never forgets a fare. She is not moved, and she does not see what the fuss is. Play her as somebody giving directions.
// By night she has told you and Reet all of it in the cab. By day this is where you get it, and "Nobody looks in an empty cab" is hers. The last night is driven on it.
// Ten people saw or heard them in 1979. Four of the reasons they never told are nobody's credit. "You wouldn't" is all anybody says.
// The sink is Arthur's, one Christmas in the eighties, over a card with a robin on. Laurie has told you about it.

VAR jubilee_found = false     // from percy: true if the other mug has come up out of the river

Yusuf: Can I read you something? It's the last page. It's always the last page. "31st of December. Obs. from hut."
Terry: "Observed."
Yusuf: "Subjects A and B. Male, sixties. One hat. One camel coat."
Reet: Oh, them two.
Yusuf: "River wall, opposite. Ten to twelve. Two mugs."
Reet: They bring their own.
Yusuf: "At midnight, A looks at his watch and counts down. Signal, question mark."
Terry: He had them down as Russians. #sad
Yusuf: And then it's the next year. "Same." And the next. "Same. B laughing. Cover, question mark."
Yusuf: "Lockdown. Hut shut. Obs. from cab. Same two. No fireworks. Counted anyway."
~ sound("a-teacup-being-put-down-outside-a-hatch")
... 1
* [Point at the hatch.]
  Terry: In a minute, Butter. Let him finish.
* I should stop there, Yusuf.
  Yusuf: There's only one more.
* ...
  ... 1
- Yusuf: This is last year's. "A arrives first. No coat. B arrives two minutes to twelve, running."
... 2 #hold
Yusuf: "A shakes B's hand, and introduces himself." #hold
... 4 #hold
Yusuf: "They have been meeting for fourteen years. Who is he trying to fool?" #hold
... 5 #hold
Laurie: Nobody, dear. He's got lovely manners. #outside
~ sound("three-people-turning-round")
... 1
Laurie: I'd lost him at the Aldwych. He said, "How do you do. Do you come here often?" #outside
... 2
Laurie: I said, "Once a year." #outside
... 3
Reet: Same two, every New Year's! I could have told you that!
... 1
Reet: Well, nobody asked me!
Laurie: And there was I, thinking nobody ever saw us. #outside
... 1
Terry: Go on, Yusuf. Tell him.
Yusuf: The first time, sir. In 1979. There was a lady at a window. A sergeant in a queue. A man on a roof.
Yusuf: A man over the road, and a man at a piano. The doorman. The policeman. The undertaker.
{ day_shift():
  Yusuf: And whoever was driving. ...We never asked who was driving. #shocked
  Terry: Dave would've asked.
  ... 2
- else:
  Yusuf: And Mrs Doyle, who was driving.
}
Joy: Three pound sixty.
Laurie: I beg your pardon? #outside
Joy: Caledonian Road to here. You, and a tall one with a stopwatch.
... 2
Laurie: You put your mirror up. #outside
Joy: I did.
{ day_shift():
  Reet: What were they doing, Mum? #whisper
  Joy: I don't know. I had me mirror up.
  Terry: And your light on! Half of London had its arm out for you!
  Joy: Nobody looks in an empty cab.
  Reet: That's the courting couple! I told you lot that! In February! "They left her a legal!"
}
Laurie: He never tipped you. I said so to him, by that wall. He said, "It was the correct fare." #outside
Joy: It was.
~ sound("a-purse-opening")
... 1
Laurie: What would you have wanted? #outside
Joy: In 1979? Fifty pence.
Reet: Who swore?
~ sound("fifty-pence-on-a-wooden-shelf")
... 1
Joy: That's us straight.
{ day_shift():
  Laurie: And midnight, that ship let its horn off. He went a yard in the air. #outside
  Laurie: His tea went in the river. Mug and all. #outside
  Joy: Jubilee.
  ~ sound("a-mug-coming-down-off-a-hook")
  ... 1
  Reet: "Not that one," you said! I thought it was the Queen!
  Joy: Well, there was only the one left.
  { jubilee_found:
    Reet: There's two! Butter's brought it in! It's been in the mud since 1979!
    Joy: Has it been washed?
  }
}
Yusuf: So that's nine.
Joy: And her. She was at that sink.
Reet: I was fourteen! I was washing up!
... 1
Yusuf: That's ten people.
... 1
Reet: And nobody said.
... 4 #hold
Terry: Well. You wouldn't.
... 4 #hold
Laurie: Ten. He was sick in the sink over one. #outside
~ sound("a-laugh-like-a-tray-going-down-a-staircase")
... 3
Joy: He was like that all the way.
-> END
