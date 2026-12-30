# title: Six Pounds Forty
# about: Mr Prewitt, in his slippers, at the end of a street full of people holding hands. He wants to warn them, and he wants a scarf for his lodger.
# month: 6
# shift: night
# order: 2
# time: 22:45
# passengers: prewitt
# cast: Top = hand-holder-one, Other = hand-holder-two
# pickup: cambridge-circus
# via: coventry-street
# dropoff: the-hole
# minutes: 7
# goal: scenic coventry-street The shop shuts at eleven
# keeps: laurie_scarf
# satnav: The shop will be shut.

// By night he is thirty-one and it is 1979. Everything he is frightened of was true. He used to do it for a living, and he never quite says so.
// No contractions, ever. He is not funny on purpose, and nobody corrects him for our benefit.
// Old Compton Street is shut to traffic tonight, so he gets in at the end of it.
// The two men by the phone box are the two from February (i-can-see-you). "Ours" is the baby. Nobody says so.
// The flag is an experiment. He was a policeman, and he is going to find out what happens. Nothing happens. It is the best thing that has ever not happened to him.
// Then it goes quiet, and stays quiet. On a long road there are two small things after the tap, and that is all.
// The driver has met the lodger: camel coat, yellow scarf, a husband at home. Nobody in the hut has put it together.
// Nobody hears Mr Beckford laugh in front of Mr Prewitt this year, and nobody does tonight. That is for the last night.
// At the kerb he takes a man's arm in the street. He says it is because of the hole.
// Clues other rides lean on: the lodger is Mr Beckford; the pepper; the tap; Fagin's yellow scarf; PC Baird, and the glitter in the brim of her hat.

VAR laurie_scarf = "heart"      // "heart", "corgi", "rainbow" or "grey": the scarf you chose. It is on Laurie to the end of the year

Baird: In you get, sir. Happy Pride! #outside
... 2 #scared #hold
Prewitt: Good evening, Constable.
~ sound("cab-door-shuts")
Prewitt: Drive. Not quickly. They notice quickly. #whisper
... 3
Prewitt: Somebody must tell them. #scared
Prewitt: They are holding hands, driver. The whole length of Old Compton Street.
Prewitt: And there is a constable on the corner.
* Tell them what, sir?
  Prewitt: That there is a constable on the corner!
* She's dancing, sir.
  Prewitt: That is how it is done.
* ...
  Prewitt: Do not look round. #whisper
- ... 3
Prewitt: There was glitter in the brim of her hat. They have started using glitter.
-> a_present

=== a_present ===
... 3
Prewitt: There is a shop on Coventry Street. It shuts at eleven. I require a scarf for my lodger.
~ sound("a-great-many-ten-pence-pieces")
Prewitt: Six pounds forty. It is all in tens. It was for the telephone.
... 2
Prewitt: The one he has is yellow. He says he had it off Fagin.
* I think I've had him in this cab.
  Prewitt: Then you have my sympathy.
* What, Fagin? In Oliver?
  Prewitt: That is what he says.
* ...
  Prewitt: Quite.
- Prewitt: The man is a fantasist.
... 1
Prewitt: He sings. There is one for the kettle.
Prewitt: He puts pepper in everything. He asks if one is warm enough. In June.
... 3
Prewitt: On Thursday he cut my toenails.
Prewitt: I said, I cannot possibly afford you. He said, "Call it the rent."
* I'd marry him, sir.
  Prewitt: There is no form for it.
* Did he make a good job of it?
  Prewitt: He did the small ones twice.
* ...
  Prewitt: One did not know where to look.
- ... 2
Prewitt: He had warmed the scissors.
... 4
Prewitt: He has been very decent. One ought to mark it.
-> the_shop

=== the_shop ===
... at coventry-street
{ clock() < 1380:
  Prewitt: That man is closing. It is not eleven. #shocked
- else:
  Prewitt: That man is closing. It is past eleven. He is perfectly within his rights.
}
~ sound("a-metal-shutter-coming-down")
* [Put your foot under it.]
  ~ sound("a-metal-shutter-landing-on-a-shoe")
  Prewitt: That is your braking foot, driver.
* Two minutes, mate!
  Prewitt: He is not your mate. He is a tradesman.
* ...
  Prewitt: Public Carriage Office! Raise that shutter! #shout
- ... 1
~ sound("a-metal-shutter-going-back-up")
Prewitt: You go in. One does not leave a vehicle unattended on Coventry Street.
~ sound("a-shop-bell")
* [The one that says I heart London.]
  ~ laurie_scarf = "heart"
* [The corgi in a crown.]
  ~ laurie_scarf = "corgi"
* [The rainbow.]
  ~ laurie_scarf = "rainbow"
* [Plain grey. Put in the other four pounds yourself.]
  ~ laurie_scarf = "grey"
  ~ tip(-4, "the other four pounds")
* ... #12s
  // You could not decide, so the man gives you the one by the till.
  ~ laurie_scarf = "rainbow"
- ~ sound("cab-door")
~ gets_out("prewitt")
~ sound("a-till-opening")
... 2
-> the_phone_box

=== the_phone_box ===
~ sound("kissing-against-a-phone-box")
... 3
Prewitt: Gentlemen. You are in the street. #outside
... 2
Top: Yeah. #outside
... 2
Other: Happy Pride! Love the slippers, babes. #outside #happy
Prewitt: They are Harrods. #outside
... 3
Prewitt: There is a constable round that corner. #outside #whisper
Other: I know! She took our picture! #outside #happy
... 2 #hold
Other: Here, have a flag. Ours only eats them. #outside
~ gets_in("prewitt")
~ sound("cab-door-shuts")
... 2
Prewitt: I did tell them. I have been issued with this.
* It's a flag, sir.
  Prewitt: What is the penalty?
* You left the cab, sir.
  Prewitt: It was not unattended. There is a constable.
* ...
  Prewitt: I shall contest it.
- -> none_of_them

=== none_of_them ===
... 5
Prewitt: She has photographed them, driver. They will be arrested. #scared
* Who by, sir?
  Prewitt: Somebody pleasant. One asks him the time.
* What, for kissing?
  Prewitt: One puts "insulting behaviour". It has to be read out, you see.
* ... #10s
  Prewitt: They asked her for a second one. She obliged.
- ... 4 #hold
Prewitt: How many have they had tonight? #whisper
* None, sir.
  ... 3 #hold
* ... #10s
  Prewitt: You may tell me. I shall not write it down. #whisper
  ... 4 #hold
  Prewitt: You are shaking your head. #whisper
  ... 2 #hold
- Prewitt: What, none of them? #hold
... 7 #hold
-> the_flag

=== the_flag ===
Prewitt: There is another one. By the lights. #whisper #hold
... 3 #hold
Prewitt: Slow down, driver. I am going to wave it. #hold
~ sound("a-cab-window-going-down")
... 2 #hold
~ sound("a-very-small-paper-flag-being-waved-at-a-policeman")
... 4 #hold
~ sound("a-policeman-joining-in-on-his-whistle")
... 2 #hold
Prewitt: Nothing happened. #shocked
... 2
Prewitt: Go round again. #happy
~ goal("do savoy He wants another go")
... savoy 14
{ did("savoy"):
  ~ sound("a-very-small-paper-flag-going-as-fast-as-it-can")
  ... 2
  Prewitt: Good evening! #shout
  ... 3
  Prewitt: Nothing happened. Twice! #happy
  ~ tip(4, "nothing happened, twice")
- else:
  ~ no_goal("do")
  Prewitt: No. Quite right. One must not be greedy.
}
... 5
-> the_bag

=== the_bag ===
~ sound("a-paper-bag-being-looked-into")
... 1
{
- laurie_scarf == "heart":
  Prewitt: "I, London." They have drawn a heart where the word goes. Somebody lost his nerve.
- laurie_scarf == "corgi":
  Prewitt: This dog is wearing the Crown Jewels. Has anybody been told?
- laurie_scarf == "grey":
  Prewitt: Grey. Very sound. Nobody was ever arrested in grey.
- else:
  Prewitt: It is very cheerful. There appears to be some of everything.
}
* He'll like that, sir.
  Prewitt: He likes pepper.
* What's he like, your lodger?
  Prewitt: Musical.
* ...
  Prewitt: You chose it. I shall make that quite clear.
- ... 6
Prewitt: He maintains that we have been to Margate. I would remember Margate.
... 2
Prewitt: He says that I paddled. #shocked
... 74% 110
... 4
-> the_tap

=== the_tap ===
Prewitt: He cries in the kitchen, you know. With the tap on. #hold
... 3 #hold
Prewitt: He thinks one cannot hear it over the tap. #hold
* Have you asked him why?
  Prewitt: No. He might say.
* Could be the onions, sir.
  Prewitt: He does not use onions. It is all pepper.
* ... #10s
  Prewitt: Four minutes, as a rule. One has a stopwatch.
- ... 3 #hold
Prewitt: One does not like to intrude. #hold
... 10 #hold
-> arriving

=== arriving ===
Prewitt: Slow down. There is a hole. One stops at it.
-> kerb

=== kerb ===
{ gives_up: -> brown_shoes }
... 2
Prewitt: I generally stop here.
... 2
Laurie: He generally does. #outside
... 2
-> the_lodger

=== brown_shoes ===
... 2
~ sound("a-pair-of-brown-shoes-catching-up")
Laurie: Thank you, dear. I've only the one knee. #outside
... 2
-> the_lodger

=== the_lodger ===
Prewitt: This is my lodger. Mr Beckford.
Laurie: That's right. I'm the lodger. #outside
... 2
Prewitt: Did you like it?
... 2 #hold
Laurie: I loved it. What is it? #outside #hold
~ sound("a-paper-bag-changing-hands")
... 3
{
- laurie_scarf == "heart":
  Laurie: Well. I do, as it goes. #outside
- laurie_scarf == "corgi":
  Laurie: I've sent kings on in worse crowns than that. #outside
- laurie_scarf == "grey":
  Laurie: Grey. They'll think I'm the landlord. #outside
- else:
  Laurie: Did you choose this? #outside
  Prewitt: It is cheerful.
}
~ sound("one-scarf-coming-off-and-another-going-on")
... 2
Prewitt: He has a label on. It says "Ally". I had him down as Beckford.
Laurie: A girl stuck it on me. She said I was ever so brave to come. #outside
... 1
Laurie: I was on the first one. 1972. I thought, let her have it. She'd had a long day. #outside
... 1
Prewitt: Driver. What do I owe you?
... 1
Prewitt: I cannot possibly afford you.
Laurie: Call it the rent. I'll see to it. #outside
~ sound("beep")
~ gets_out("prewitt")
... 1
{ gives_up:
  ~ sound("an-old-man-going-to-read-a-parking-sign")
- else:
  Prewitt: Twenty-four weeks, this hole. At twenty-six, one may ask them it. #outside
  ~ sound("an-old-man-going-to-look-down-a-hole")
}
... 2
* He can hear you, you know. Over the tap.
  ... 4 #hold
  Laurie: Can he? #outside #whisper
  ... 2 #hold
  Laurie: And all that water I've been wasting. #outside #whisper
* Did he paddle?
  Laurie: Up to the knee. He kept his hat on. #outside #whisper
  ... 2 #hold
  Laurie: I've shown him the photograph. He says it's a very good likeness. #outside #whisper
* ... #12s
  Laurie: He's told you about the toenails. I can see it on you. #outside #whisper
- ... 3
{ gives_up:
  Prewitt: Mr Beckford. You had better take my arm. There is a kerb. #outside
  ... 4 #hold
  Laurie: So there is. #outside
- else:
  Prewitt: Mr Beckford. You had better take my arm. There is a hole. #outside
  ... 4 #hold
  Laurie: So there is. #outside
}
... 2
~ sound("carpet-slippers-and-brown-shoes-going-the-long-way-round")
... 3
~ sound("mr-beckford-singing-a-long-way-off")
... 4
Prewitt: Flat. #outside
~ tip(6, "the rent")
~ leaves("a small paper flag, folded into a perfect square")
-> END

// ---- When the drive butts in. He is an examiner, and he is a man who does not want to be noticed.
// Nothing gets in between "They will be arrested" and the end of the flag, and nothing the driving does gets in after the tap.

=== on_hard_brake ===
{ not aboard("prewitt") or the_tap: -> DONE }
{ none_of_them and not the_bag: -> DONE }
{
- the_bag:
  { once:
    - Prewitt: Mind his scarf.
  }
- else:
  { once:
    - Prewitt: Do not draw attention. #whisper
  }
}
-> DONE

=== on_bump ===
{ not aboard("prewitt") or the_tap: -> DONE }
{ a_present and not the_shop:
  { once:
    - Prewitt: That was one pound twenty. It has gone under the seat.
  }
}
-> DONE

=== on_crash ===
{ not aboard("prewitt") or the_tap: -> DONE }
{ once:
  - Prewitt: Give a false name. #whisper
}
-> DONE

=== on_speeding ===
{ not aboard("prewitt") or the_tap: -> DONE }
{ none_of_them and not the_bag: -> DONE }
{ once:
  - Prewitt: Was that a flash? They are photographing everybody. #scared
}
-> DONE

=== on_red_light ===
{ not aboard("prewitt") or the_tap: -> DONE }
{ none_of_them and not the_bag: -> DONE }
{ once:
  - Prewitt: We have been seen by a bus. #whisper
}
-> DONE

=== on_wrong_way ===
{ not aboard("prewitt") or the_tap: -> DONE }
{ none_of_them and not the_bag: -> DONE }
{ once:
  - Prewitt: I have failed people for this street.
}
-> DONE

=== on_lost ===
{ not aboard("prewitt") or the_tap: -> DONE }
{ none_of_them and not the_bag: -> DONE }
{
- the_shop:
  { once:
    - Prewitt: You are avoiding somebody. Very wise.
  }
- else:
  { once:
    - Prewitt: This is not the way to Coventry Street. He will have pulled the shutter down.
  }
}
-> DONE

=== on_savoy ===
{ not aboard("prewitt") or the_tap: -> DONE }
{ none_of_them and not the_bag: -> DONE }
{ once:
  - Prewitt: Did you see somebody? #whisper
}
-> DONE

=== on_stop ===
{ not aboard("prewitt") or the_shop: -> DONE }
{ a_present:
  { once:
    - Prewitt: That gentleman is in a harness. I see no horse.
  }
}
-> DONE

=== on_stuck ===
{ not aboard("prewitt") or the_tap: -> DONE }
{
- the_bag:
  { once:
    - Prewitt: There are a great many of them. One had no idea.
  }
- none_of_them:
- else:
  { once:
    - Prewitt: Can they not hold hands on the pavement?
  }
}
-> DONE

=== resume ===
{ a_present and not the_shop:
  { once:
    - Prewitt: As I was saying. The lodger.
  }
}
-> DONE

=== lull ===
{ not aboard("prewitt"): -> DONE }
{
- the_tap:
  { once:
    - Prewitt: He irons my handkerchiefs. I have never asked him to.
    - Prewitt: He tells me that I snore. I have had no other complaints.
  }
- the_bag:
  { once:
    - Prewitt: He says good night to me on the landing. Then he stands there.
    - Prewitt: He has a flask by the front door. I have never known him go anywhere.
    - Prewitt: He used to laugh, I gather. There is a neighbour who remarks on it.
  }
- none_of_them:
- a_present:
  { once:
    - Prewitt: On Tuesday my shoes were on my feet, and tied. I had not done it.
    - Prewitt: He tells me what day it is, every morning. One has a newspaper.
  }
}
-> DONE

=== gives_up ===
{ aboard("prewitt"): Prewitt: There is a gentleman with a flask. He has been behind us since Soho. He may have the cab. }
-> DONE
