# title: The right money
# about: An old woman wants taking to a street that was knocked down in 1949. She has the rent on her.
# month: 11
# shift: day
# order: 1
# time: 10:40
# passengers: jean
# cast: Jean = coins
# pickup: lancaster-place
# dropoff: belvedere-road
# vague: It's by the lion. Only they've moved the lion.
# minutes: 7
# via: waterloo-bridge, south-bank-lion
# goal: scenic south-bank-lion Go by the lion
# keeps: jean_rent

// Everything she says sounds like an old lady wandering, and every word of it is true. Keep it that way.
// It is a Friday, and has to be. The silences are short ones, so that what is left of the road is hers. Between two things she has said, do not fill it.
// The man in the pink tailcoat is on the door of the Bank of England. She does not say what she had asked him to change.
// The thing that stood on nothing was the Skylon. It went for scrap in 1952, and they really did.

VAR jean_rent = "still owed"       // ends as "paid", "every friday" or "still owed"
VAR crystal_goodnight = "nobody said"   // from pocket-dial. Anything else means Crystal has sat on this seat, so only in a second year
VAR jean_coins = "sewn in"         // this ride only: "taken", "refused" or "left"

~ sound("coat-clinks")
Jean: Tenison Street, please.
* There's no Tenison Street, love.
  Jean: I know. How long will it take?
* Tenison Way? By the IMAX?
  Jean: That's a bus stop. I want the street.
* ...
  Jean: You can try your map. It won't be on there.
- Jean: Go by the lion. I like to see how he's getting on.
... near waterloo-bridge
Jean: Mum built Waterloo Bridge.
... 6
Jean: They thanked the men.
... 8
Jean: Taxis aren't allowed to say no. I looked it up.
... 6
Jean: I've already been told no today. By a man in a pink tailcoat.
... 4
~ sound("coat-clinks")
... 4
{ crystal_goodnight != "nobody said":
  Jean: There's a little black pen on this seat with no lid on. I've found the lid.
}
-> the_river

=== the_river ===
... 25% 40
Jean: I've never been back. I've only looked, from the other side.
* You're not a ghost, are you?
  Jean: I'm from Morden.
* The other side of what?
  Jean: The river. What did you think?
* ...
  Jean: Of the river. You can breathe.
- ... 6
Jean: Every Friday Mum took twelve and six to County Hall. It's an aquarium now.   // not "the rent": that is for the kerb
* Same sharks.
  Jean: She'd have liked you.
* They let you feed them, you know.
  Jean: She tried.
* ...
  Jean: Same sharks.
- -> the_lion

=== the_lion ===
... near south-bank-lion 300          // in a queue he is still in front of us, and she would not say that we had missed him
{
- near("south-bank-lion"):
  Jean: There he is. He was on the brewery, end of our road. #happy
- been_past("south-bank-lion"):
  Jean: That was him, back there. He was on the brewery, end of our road.
- else:
  Jean: You've missed the lion. He was on the brewery, end of our road.
}
... 5
Jean: They knocked us down for a festival. The King put in a word for the lion.
... 5
Jean: He got Westminster Bridge. We got Morden.
-> we_got_morden

=== we_got_morden ===            // so that nothing about the festival, or Morden, is said before this
... 2
-> arriving

=== arriving ===
~ sound("food-market")
{ stopped():
  Jean: Here. You nearly missed it.
- else:
  Jean: Slow down. You'll miss it.
}
* What number, love?
  Jean: Nine. Where that man's doing the paella.
* It's a food market, this.
  Jean: That's next door. We're the paella.
* ...
  Jean: There. Where that man's doing the paella.
- ... 3
Jean: That's our kitchen. So that's all right.
-> kerb

=== kerb ===
{ been_past("south-bank-lion"):
  ~ tip(2, "you went by the lion")
}
Jean: Bear with me. It's sewn in.
~ sound("small-scissors")
... 3
~ sound("heavy-coins")
Jean: Twelve and six. You can count it.
* That's the right money, love.
  ~ jean_coins = "taken"
  ~ tip(3, "it was the right money")
  ... 3 #shocked
  Jean: Is it? #whisper
* I can't take that, love.
  ~ jean_coins = "refused"
  Jean: No. You're allowed to say no to money. I looked that up as well.
* ... #12s
  ~ jean_coins = "left"
  Jean: I'll leave it on the side. Mum did that once. They sent a man running after her.
- ... 2
~ sound("beep")
Jean: I've got a card for the cab. That's the rent.
... 4
Jean: They never took it. If they took it, we lived there. #hold
... 5
* I'll do you a receipt. What name?
  ~ jean_rent = "paid"
  { jean_coins != "taken":
    ~ tip(3, "you took it in the end")
  }
  Jean: Mum. #whisper
  ... 3
  Jean: Mrs Catchpole. Nine, Tenison Street. #hold
  ~ sound("pen-on-paper")
  ... 4
* Same time next Friday?
  ~ jean_rent = "every friday"
  Jean: You'd better. I've only unpicked the one side.
  ~ sound("coat-clinks")
* ... #12s
  {
  - jean_coins == "taken":
    ~ jean_rent = "paid"
    Jean: Well. That's one.
    ~ sound("coat-clinks")
  - jean_coins == "refused":
    ~ leaves("some cut thread, navy")
    Jean: Never mind. I'll try again Friday.
  - else:
    ~ jean_rent = "paid"
    ~ leaves("five half-crowns, in an envelope marked Friday 4 March 1949")
    Jean: Don't you come running after me.
  }
- -> END

// ---- When the drive butts in. She does not say much here either.

=== on_bump ===
~ sound("coat-clinks")
{ once:
  - Jean: That's only the coat.
  - Jean: It's Mum's. It never rattled on her.
}
-> DONE

=== on_hard_brake ===
{ once:
  - Jean: The trams were smoother.
  - Jean: Is that extra?
}
-> DONE

=== on_crash ===
{ once:
  - Jean: Was that listed?
}
-> DONE

=== on_speeding ===
{ once:
  - Jean: No need to rush. It's not there.
}
-> DONE

=== on_lost ===
{ once:
  - Jean: You're not lost. It is.
}
-> DONE

=== on_stuck ===
{ once:
  - Jean: Is it the trams?
}
-> DONE

=== on_savoy ===
{ once:
  - Jean: That's clever. How far back does it go?
}
-> DONE

=== on_near_st_pauls ===
{ once:
  - Jean: That was there. It was black, mind.
}
-> DONE

=== on_near_big_ben ===
{ once:
  - Jean: Big Ben's fast.
}
-> DONE

=== on_street_tenison_way ===
{ once:
  - Jean: That's not it.
}
-> DONE

=== resume ===
{ once:
  - Jean: Where was I? 1949.
}
-> DONE

=== lull ===
{ once:
  - Jean: That London Eye was only meant to be up five years.
    ... 4
    Jean: We were permanent.
  - Jean: I could have got the bus. It doesn't go there either.
  - Jean: I've brought a bit of lunch.
    ... 2
    Jean: There'll be nothing in.
  - Jean: It weighs a ton, this coat.
    ... 2
    Jean: I always thought it was the wool.
  - Jean: Is that you, on that card? With the number?
    ... 2
    Jean: You look like somebody's just told you no.
}
{ the_lion:
  { once:
    - Jean: Mum wore her good hat, for County Hall.
      ... 2
      Jean: You couldn't say no to that hat.
  }
}
{ we_got_morden:
  { once:
    - Jean: We only ever had the back of him.
      ... 2
      Jean: I've never got used to the face.
    - Jean: They'd a thing up, for that festival. It stood on nothing.
      ... 3
      Jean: They made it into paper knives.
    - Jean: They gave us a bath, in Morden. Indoors.
      ... 3
      Jean: Mum said not to get used to it.
  }
}
-> DONE

=== gives_up ===
Jean: This'll do. It's not here either.
-> DONE
