# title: He Sings
# about: Mr Prewitt would like a present for his lodger, whom he cannot stand. There is a constable on every corner.
# month: 6
# shift: day
# order: 3
# time: 16:45
# passengers: prewitt
# pickup: bow-street-hotel
# via: drury-lane
# dropoff: grays-inn-road
# minutes: 7
# weather: clear
# goal: avoid police Never past a policeman
# keeps: laurie_scarf
# satnav: No view on scarves.

// Every complaint is a love letter, and he is livid. Play the anger. No contractions, ever.
// By day he is seventy-nine and a retired policeman, and he has made enquiries. By night (six-pounds-forty) he is thirty and frightened. It is the same scarf and the same lodger,
// so no joke is in both: here it is his back, two Fagins in the directory, and "There weren't so many of us." The toenails, Margate and 1972 are the night's.
// The lodger is Mr Beckford, who is his husband. We find out at the last kerb. Nobody says so there, either.
// The two gentlemen crossing are Reg and Maurice, from this morning. The driver may know them. Mr Prewitt arrested one and shared a corridor with the other, and does not.
// Why there is a flag behind Reg is Trousers, at noon. Nobody says so.
// "I am not deaf" is there for the tap. The last two lines are the present. Nothing goes after them.

VAR laurie_scarf = "yellow"   // "heart", "corgi", "rainbow" or "grey": on Laurie for the rest of the year. The player always decides. "yellow" only until he has been to the shop
VAR seen_him = false          // this ride only: Mr Beckford was in sight before the tap

Prewitt: I require a present. It is for a man.
* What's the occasion, sir?
  Prewitt: There is no occasion. He has been very decent.
* What does he like?
  Prewitt: Pepper.
* ...
  Prewitt: You need not look at the road like that.
- Prewitt: He is my lodger. I have six pounds forty.
-> left_please

=== left_please ===
{ did("street-drury-lane"): -> he_sings }
... junction drury-lane 45
{ did("street-drury-lane"): -> he_sings }
Prewitt: Left, please.
* Why left, sir?
  Prewitt: There is a constable.
* We're going left anyway, sir.
  Prewitt: There is a constable. He need not know why.
* ... #6s
  Prewitt: There is a constable.
- ... turn drury-lane 20
-> he_sings

=== he_sings ===
... 3
Prewitt: He has been with me since September. He sings. #angry
* Is he any good?
  Prewitt: He is extremely good. That is not the point.
* What does he sing?
  Prewitt: Whatever he is doing. This morning it was eggs.
* ...
  Prewitt: From half past six. This morning it was eggs.
- ... 2
Prewitt: He puts pepper in the eggs. I finished mine, and I told him so.
... 4
Prewitt: He hides my shoes. Every evening, at six. One is obliged to go out in slippers.
... 4
Prewitt: That shop will do. There is a guardsman at the door.
... 1
Prewitt: He is plastic. I have spoken to him.
... at drury-lane
-> the_shop

=== the_shop ===
~ gets_out("prewitt")
~ sound("a-shop-door-that-plays-rule-britannia")
... 4
Prewitt: Driver. I require an opinion. #outside
... 1
Prewitt: "I, heart, London." There is no verb. #outside
... 2
Prewitt: This is a corgi in a crown. One would want to know what it had done. #outside
... 2
Prewitt: This is several colours. It seems to be popular today. #outside
... 2
Prewitt: Or there is plain grey. It is ten pounds forty. #outside
Prewitt: If you say nothing, I shall have the grey. #outside
* The heart.
  ~ laurie_scarf = "heart"
  Prewitt: Very well. People will ask him the way. #outside
* The corgi.
  ~ laurie_scarf = "corgi"
  Prewitt: Very well. It will be company for the badger. #outside
* The colours.
  ~ laurie_scarf = "rainbow"
  Prewitt: Yes. He could do with something cheerful. #outside
* ... #12s
  ~ laurie_scarf = "grey"
  Prewitt: The grey. You will have to lend me four pounds. #outside
  ~ sound("four-pound-coins-in-a-glove")
  Prewitt: I shall write you a receipt. #outside
  ~ tip(-4, "lent to Mr Prewitt. You have a receipt")
- ... 2
~ sound("a-shop-door-that-plays-rule-britannia")
... 2
~ gets_in("prewitt")
~ sound("a-paper-bag-held-in-both-hands")
-> the_rent_book

=== the_rent_book ===
... 3
* He'll be pleased with that, sir.
  Prewitt: He will say so. One learns nothing from it.
* What's he done to deserve it?
  Prewitt: More than was agreed.
* ...
  Prewitt: It is not a bribe.
- ... 1
Prewitt: On Sunday, he washed my back. #hold
... 2 #hold
Prewitt: I said, "That is not in the rent book." #hold
... 1 #hold
Prewitt: He said, "Arms up."
... 3
{ did("street-kingsway"): -> gone_by }
... junction kingsway 40
{ did("street-kingsway"): -> gone_by }
Prewitt: Left, please. There is a constable, and he is dancing.
* He's only dancing, sir.
  Prewitt: That is what concerns me.
* Don't you dance, sir?
  Prewitt: Not on the public highway.
* ... #6s
  Prewitt: Somebody else has his hat on.
- ... turn kingsway 20
-> fagin

=== gone_by ===
Prewitt: That constable was dancing. We have had a narrow escape.
-> fagin

=== fagin ===
... 4
Prewitt: His own scarf is a disgrace. It is yellow. He says he had it off Fagin.
... 2
Prewitt: There are two in the directory. I have telephoned both. Neither of them is missing a scarf.
{ time_for(20):
  ... 4
  Prewitt: He has moved the chairs nearer together. I have moved mine back. It has happened several times.
}
... 4
Prewitt: He used to laugh, one gathers. I have had him nine months. It has not been supplied.
-> two_gentlemen

=== two_gentlemen ===
... 5
Prewitt: There is a constable in the road. She has her hand up. #scared
... pull over 25
{ mph() > 8: -> past_her }
{ not stopped():
  Prewitt: You have not stopped. She is walking alongside.
  ... pull over 8
}
{ stopped():
  ~ goal("slow 2 Wait for the constable")
}
~ sound("a-cab-window-going-down")
Baird: Won't be long, sir. Two gentlemen crossing. They're no' quick. #outside
... 4
Prewitt: One is in lilac. The other does not bend.
... 3
Prewitt: There is a small flag, held behind him. It is not being waved.
... 4 #hold
Prewitt: They are holding hands.
Baird: Aye, sir. They are. #outside
... 1
Prewitt: Where are they being taken?
Baird: Bow Street, sir. #outside
Prewitt: Ah.
... 3 #hold
Baird: For their tea. They've booked. #outside
... 3 #hold
Prewitt: Voluntarily?
... 4 #hold
Prewitt: You are not going to arrest them.
Baird: We're no' arresting anybody, sir. #outside
... 4 #hold
-> none_of_them

=== past_her ===                           // you did not stop. He sees it all out of the back window
Prewitt: You have gone round her. She is looking for a pencil.
... 3
Prewitt: Two gentlemen are crossing, behind us. One is in lilac. The other does not bend.
... 3
Prewitt: There is a small flag, behind his back. Nobody is waving it. #hold
... 4 #hold
Prewitt: They are holding hands, driver. They will be arrested. #hold
... 5 #hold
Prewitt: She has stopped a bus for them. #hold
... 4 #hold
-> none_of_them

=== none_of_them ===
Prewitt: What, none of them? #hold
... 8 #hold
* They're nearly across, sir.
  Prewitt: They may take as long as they like.
* The tall one was in here this morning, sir.
  Prewitt: Did he get there?
* ... #10s
  Prewitt: They have stopped to look in a window. #whisper
- ... 5 #hold
{ past_her: -> carry_on }
Prewitt: Constable. Your hat is a disgrace.
Baird: You're no' wrong. It's glitter. It doesnae come out. #outside
... 1
Prewitt: Carry on, Constable.
~ no_goal("slow")
-> carry_on

=== carry_on ===
{ time_for(45): -> the_badger | -> the_tap }

=== the_badger ===
... near theobalds-hole 70
... 3
Prewitt: In February, I had a card through the door. There was a badger on it. It was not signed.
... 1
Prewitt: The lodger was jealous. I thought it forward.
* Who was it from, sir?
  Prewitt: He had ink on his thumb. I have kept an open mind.
* Have you still got it?
  Prewitt: It is on the mantelpiece. He dusts it.
* ...
  Prewitt: It is on the mantelpiece. I have seen him dusting it.
- -> the_tap

=== the_tap ===
... 75% 90
... 6
{ metres_left() < 60:
  ~ seen_him = true
  Prewitt: That is my lodger, by the railings. Do not wave.
  ... 3 #hold
}
Prewitt: He cries in the kitchen, you know. #hold
... 2 #hold
Prewitt: With the tap on. He thinks one cannot hear it over the tap. #hold
... 1 #hold
* Have you asked him why?
  Prewitt: No.
* Maybe he's missing somebody, sir.
  Prewitt: He has never mentioned anybody.
* ... #10s
  Prewitt: I wait on the stairs until he has finished.
- ... 3 #hold
Prewitt: One does not like to intrude. #hold
... 7 #hold
Prewitt: It is the hot tap. I have said nothing.
-> arriving

=== arriving ===
{ seen_him:
  Prewitt: You had better stop, driver. He has waved.
- else:
  Prewitt: Stop, driver. That is my lodger.
}
-> kerb

=== kerb ===
~ sound("a-cab-window-going-down")
... 2
Laurie: There you are. #outside
... 2
Laurie: I only turned round for a minute. #outside
Prewitt: I have been shopping. This is my lodger, driver.
... 2 #hold
Laurie: That's right. I'm the lodger. #outside #hold
... 5 #hold
* How's your husband, sir?
  Laurie: He's very well, thank you. He's been shopping. #outside #whisper
* You're the lodger?
  Laurie: Since September. #outside #whisper
* ... #10s
  Laurie: Not a flicker. Thank you. #outside #whisper
- ... 3
Laurie: A very sweet girl was giving me a sticker. It says "ALLY". #outside
Prewitt: Whose?
... 2 #hold
Laurie: She didn't say. She asked me, was it my first one? #outside
... 1
Laurie: I said I'd been before. There weren't so many of us. #outside
... 3
Laurie: Did he pay you? #outside #whisper
Prewitt: I am not deaf. I have spent it.
~ tip(8, "the lodger paid")
~ sound("a-paper-bag-held-out")
Prewitt: That is yours.
... 4
{
- laurie_scarf == "heart":
  Prewitt: It has no verb. You may put one in.
  ... 3
  Laurie: I'll see if I can think of one. #outside
- laurie_scarf == "corgi":
  Prewitt: It is a corgi. The driver chose it.
  Laurie: It's got a look of you. #outside
- laurie_scarf == "rainbow":
  Prewitt: It is cheerful.
  Laurie: He's got no idea. #outside #whisper
- else:
  Prewitt: It is plain. I am four pounds in debt.
  Laurie: Didn't they have one with anything on? #outside
  Prewitt: Several. The driver said nothing.
}
... 2
Prewitt: You may throw the yellow one away.
Laurie: I'll find somewhere for it. #outside
~ sound("a-scarf-going-round-a-neck")
... 5 #hold
Laurie: There. #outside #cry #hold
... 4 #hold
Prewitt: You will be wanting the tap. #hold
... 5 #hold
Laurie: What tap? #outside #whisper #hold
... 4 #hold
Prewitt: You may use the hot.
~ leaves("an empty envelope, marked Lodger")
-> END

// ---- When the drive butts in. Today it is all about who might have seen.
// Nothing sudden gets in once she has her hand up. Nothing at all gets in after the tap.

=== on_hard_brake ===
{ not aboard("prewitt") or two_gentlemen: -> DONE }
{ the_rent_book:
  { once:
    - Prewitt: The bag, driver.
  }
- else:
  { once:
    - Prewitt: They look round at a noise like that.
  }
}
-> DONE

=== on_bump ===
{ not aboard("prewitt") or two_gentlemen: -> DONE }
{ the_rent_book:
  { once:
    - Prewitt: I am carrying something, driver.
  }
- else:
  { once:
    - Prewitt: That was a kerb. It was quite visible.
  }
}
-> DONE

=== on_crash ===
{ not aboard("prewitt") or two_gentlemen: -> DONE }
{ once:
  - Prewitt: Stay in the vehicle, driver. He will want a statement.
}
-> DONE

=== on_red_light ===
{ not aboard("prewitt") or two_gentlemen: -> DONE }
{ once:
  - Prewitt: That light was against you. Look as if you had meant it.
}
-> DONE

=== on_speeding ===
{ not aboard("prewitt") or two_gentlemen: -> DONE }
{ once:
  - Prewitt: Slowly. They like a fast one.
}
-> DONE

=== on_wrong_way ===
{ not aboard("prewitt") or two_gentlemen: -> DONE }
{ once:
  - Prewitt: This is one way, driver. Nobody will look for us here.
}
-> DONE

=== on_lost ===
{ not aboard("prewitt") or two_gentlemen: -> DONE }
{ once:
  - Prewitt: That was not one of my lefts.
}
-> DONE

=== on_savoy ===
{ not aboard("prewitt") or two_gentlemen: -> DONE }
{ once:
  - Prewitt: Good. He only saw the back of us.
}
-> DONE

=== on_stuck ===
{ not aboard("prewitt") or two_gentlemen: -> DONE }
{ once:
  - Prewitt: They are dancing in a box junction. It is marked, driver. It is marked in yellow.
}
-> DONE

=== on_street_great_queen_street ===
{ not aboard("prewitt") or two_gentlemen: -> DONE }
{ once:
  - Prewitt: That is the Freemasons. Half of Bow Street went in there on a Thursday. Nobody asked me.
}
-> DONE

=== on_near_theobalds_hole ===
{ carry_on and not the_tap:
  { once:
    - Prewitt: Somebody has put flowers in that hole. And a duck. It would be quicker to fill it in.
  }
}
-> DONE

=== resume ===
{ not aboard("prewitt") or two_gentlemen: -> DONE }
{ once:
  - Prewitt: I had not finished with the lodger.
}
-> DONE

=== lull ===
{ not aboard("prewitt"): -> DONE }
{ two_gentlemen and not carry_on: -> DONE }
{ once:
  - Prewitt: A young man wished me a happy Pride. I said I would look into it.
  - Prewitt: Somebody offered me a whistle. I told her I had handed mine in.
  - Prewitt: He counts my buttons. He believes I have not noticed.
}
-> DONE

=== gives_up ===
{ laurie_scarf == "yellow":
  ~ laurie_scarf = "heart"      // he goes in and gets one by himself. It is the first thing on the rail
}
{ aboard("prewitt"):
  Prewitt: Thank you, driver. I shall go the rest of the way by myself. He will be cross.
}
-> DONE
