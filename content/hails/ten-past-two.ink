# title: Ten past two
# about: Venetia has spent months trying to get rid of a traffic light called Derek, and something has happened to him.
# passengers: venetia
# from: soho-square
# to: street
# when: jun
# once: yes

// Either way he has stopped beeping under her window at ten past two every morning.
// If you told Imogen in January what the man in the hat needs, the light waits with him now, and keeps quiet. If nobody did, they have switched it off.
// The man in the hat is Mr Prewitt and the small one is Mr Beckford. She does not know that and must not say it.
// She is the chair, the secretary and all of the members. Play the minutes completely straight.

VAR arthur_minute = false     // from January: true if you told Imogen that he needs a minute

Venetia: Item one. Derek has stopped beeping.
* Who's Derek?
  Venetia: A traffic light. They shut his street and nobody told him.
* Item one of what?
  Venetia: The Residents' Association. I'm the chair. I'm also the residents.
* ...
  Venetia: No comment from the driver. One wishes Derek had had your manners.
- ... 20% 25
Venetia: Ten past two in the morning, he'd go green, and start. Beep. Beep. Beep. I did forty-seven slides.
... 40% 35
{ arthur_minute:
  Venetia: Now he goes green, and stays green, and he waits with the gentleman.
- else:
  Venetia: And now they've switched him off. He's got a bag over his head.
}
* { arthur_minute } What gentleman?
  Venetia: Tall. Very good hat. Carpet slippers.
* { arthur_minute } What are they waiting for?
  Venetia: Nobody's said. It seemed rude to ask.
* { not arthur_minute } That's good, isn't it?
  Venetia: Yes.
* { not arthur_minute } You'll be getting some sleep.
  Venetia: That was rather the idea.
* ...
  { arthur_minute:
    Venetia: You'd fit in. Nobody else says a word.
  - else:
    Venetia: The council's sent me a leaflet. "You said, we did."
  }
- ... 3
{ arthur_minute:
  Venetia: He'd like to know who's had the other end of the street. I've put it in the minutes.
- else:
  Venetia: I set an alarm. Ten past two. I like to be sure he's still off.
}
... 60% 35
{
- arthur_minute:
  { shuffle:
    - Venetia: I take a flask down. It's exactly like being married, only warm.
    - Venetia: I take a flask down. He raised his hat to me on Thursday. I had to go in.
  }
- else:
  { shuffle:
    - Venetia: The other ten flats are investments. It's so quiet one can hear them going up.
    - Venetia: The other ten flats are investments. I sent them all a Christmas card. They're still on the mats.
  }
}
... 78% 40
{ arthur_minute:
  Venetia: And this morning they wrote. They're coming to take Derek away. I've won.
- else:
  Venetia: There's a gentleman in a hat he used to go green for. He still comes. He looked quite put out.
}
-> kerb

=== kerb ===
{ arthur_minute:
  Venetia: Extraordinary general meeting. All those in favour of Derek?
- else:                               // because a taxi going backwards makes the same noise
  Venetia: Driver, would you mind awfully going backwards?
}
* { arthur_minute } [Put your hand up.]
  Venetia: One, two. Good Lord. It's a landslide.
* { arthur_minute } I don't live there.
  Venetia: Nor do any of the others. You're flat nine.
* { not arthur_minute } [Back up a bit.]
  ~ sound("a-taxi-going-backwards-beep-beep-beep")
  ... 5
  Venetia: Thank you.
  ~ tip(4, "going backwards")
* { not arthur_minute } What, here?
  Venetia: Three feet would do me.
  ~ tip(4, "going backwards")
  ~ sound("a-taxi-going-backwards-beep-beep-beep")
  ... 5
* ... #10s
  { arthur_minute:
    Venetia: One in favour, one abstention.
  - else:
    Venetia: No. Well. One can do it oneself. Beep. Beep. Beep.
  }
- ... 2
{
- arthur_minute:
  Venetia: Carried. I shall write and complain about me. Any other business?
  ... 3
  Venetia: There never is, you know. I do always ask.
  ... 2
  Venetia: Ten past two, then. Bring a cup.
  ~ tip(4, "making a quorum")
- else:
  Venetia: Derek did it with more feeling.
}
-> END

=== on_savoy ===
Venetia: On a sixpence! Derek would have to go and lie down.
-> DONE

=== on_hard_brake ===
Venetia: Let the minutes show that I nearly went through the hatch.
-> DONE

=== lull ===
{ once:
  - Venetia: Matters arising. There are no matters arising. There's a pigeon on the landing.
}
-> DONE

=== on_stuck ===
{ once:
  - Venetia: Let the minutes show that nothing happened.
  - Venetia: Shall we take it as read that we've stopped?
}
-> DONE
