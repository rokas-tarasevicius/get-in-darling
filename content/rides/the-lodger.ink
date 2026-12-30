# title: The Lodger
# about: Mr Beckford is fetching Mr Prewitt out of hospital. They won't let him go until somebody has filled in a form.
# month: 10
# shift: day
# order: 3
# time: 15:40
# passengers: laurie
# pickup: percy-circus
# dropoff: uch
# minutes: 7

// Slow. Nowhere to be early for. He is asked six plain questions by a piece of paper, and he answers them out loud.
// All year he has followed him, thirty yards behind, with a flask. Last night he fell asleep. He went in the ambulance in his pyjamas and one shoe,
// and left the other in this cab, with Terry (the-hour-that-happens-twice). Nobody has said Laurie to him since last September.
// Clues other rides lean on: Laurie; he is looking for the man at home; New Year's Eve 1979; left at the nurse, who is Edith Cavell;
// "And who's this, then?" "This is my lodger."; the constable, who is dead now; the robin; the spare bed, made up every Sunday, never slept in.
// He does not laugh the big laugh in front of Mr Prewitt. That is for New Year's Eve. He has a bit of it before they get there.
// A badge at the desk, and a policeman's head in a cab. Nobody puts the two together.
// Mr Prewitt asks the driver if there is somebody else to come. Everybody has wanted to tell him since June. Now they can, and nobody says a word about it after.
// "Drive on" is the end. What happens at home is nobody's business. What else he wrote is on the back seat afterwards. Nobody reads it out.

VAR laurie_scarf = "yellow"    // from he-sings or six-pounds-forty: "heart", "corgi", "rainbow" or "grey". The one you chose
VAR una_knows = true           // from two-hundred-patties: he has been back to his sister's table
VAR hush = false               // this ride only: nothing on the road gets a remark
VAR on_form = "nothing"        // this ride only: what you told him to put. "husband", "lodger" or "nothing"

Laurie: I believe you've got my other shoe.
* It's under the seat.
  Laurie: So it is. Hello, dear.
* Was that yours?
  Laurie: I left it with your colleague. I was in a rush.
* ...
  Laurie: Brown. The left. There he is.
- Laurie: I went in the ambulance in pyjamas and one shoe. They tried to put me in the next bed.
... 4
Laurie: University College Hospital, please. They're letting him out.
... 3
Laurie: You've not had the wireless on? They keep saying about him.
Laurie: They said "elderly". He'll write in.
* How is he?
  Laurie: Correcting them.
* This cab was one of them. It went round him.
  ... 4 #hold
  Laurie: It's the hat. You see a hat like that, and you think, he's all right.
* ...
  Laurie: Thank you, dear.
- ... 2
Laurie: He's told the doctor she's not to say "pop".
-> a_month

=== a_month ===
... 12
-> the_bag

=== the_bag ===
~ hush = true                  // the bend by the square comes just here, and it used to land on the trousers
Laurie: I've packed him for a month. Teeth. Trousers. He'll want his hat brushed, so there's that.
* What did he go out in?
  Laurie: The hat.
* He'll be glad of the trousers.
  Laurie: He's not mentioned them.
* ...
  Laurie: It was only the one night. You can't tell, with a bag.
- ~ hush = false
... 14
-> the_form

=== the_form ===
~ sound("a-form-and-a-pen-with-a-chain-on-it")
Laurie: I can't have him till I've filled this in. Go steady, would you? He'll mark the handwriting.
... 3
Laurie: "Name of patient." I know that one.
... 4
~ hush = true
Laurie: "Relationship to patient."
... 6 #hold
Laurie: The girl on the desk asked me that, at four o'clock this morning. She'd a badge on. #hold
Laurie: And I said "lodger". #hold
... 3 #hold
{
- laurie_scarf == "rainbow":
  Laurie: I was stood there in a rainbow scarf. She wrote it down.
- laurie_scarf == "corgi":
  Laurie: It just came out. She said, "And is the dog his?"
- laurie_scarf == "heart":
  Laurie: It just came out. I'd "I love London" round my neck. She said, "Tourist?"
- laurie_scarf == "grey":
  Laurie: It just came out. It's this scarf. I look like I pay on Fridays.
- else:
  Laurie: It just came out.
}
~ sound("a-laugh-like-one-teaspoon")
... 7 #hold
* You're Laurie.
  ... 4 #hold
  Laurie: He hasn't called me that for thirteen months. #hold
* It's you he's looking for.
  ... 4 #hold
  Laurie: It's Laurie he wants. He hasn't called me that for thirteen months. #hold
* ... #12s
  Laurie: It's Laurie, dear. He hasn't called me that for thirteen months. #hold
- ... 5 #hold
Laurie: He goes out looking for me, and I'm stood in the kitchen with his tea. #hold
... 8 #hold
Laurie: We told everyone I was the lodger. Twenty-six years, on the forms.
... 2 #hold
Laurie: And now he's the only one left who believes it. #hold
... 12 #hold
-> how_long

=== how_long ===
~ hush = false
... 41% 60
~ hush = true
Laurie: "How long have you known the patient?"
... 3
Laurie: New Year's Eve, 1979. A quarter to twelve. We're in a taxi, and it stops, by the nurse.
* What nurse?
  Laurie: Edith Cavell. Bottom of St Martin's Lane. You go left.
* Left at the nurse.
  Laurie: That's her. Edith Cavell. Bottom of St Martin's Lane.
* ...
  Laurie: Edith Cavell. Bottom of St Martin's Lane. He never says who she is.
- Laurie: And a policeman he knows puts his head in. "Evening, Arthur. And who's this, then?"
... 3 #hold
Laurie: And he looks at me. And he says, "This is my lodger." #hold
... 3 #hold
Laurie: And I thought, am I? #hold
... 4 #hold
* Were you?
  Laurie: I'd known him thirty-six minutes. To look at.
* What did you say?
  Laurie: I said, "That's right. I'm the lodger." I'm still saying it.
* ...
  Laurie: I'd a room of my own, in Notting Hill. I'd paid to the end of the month.
- ... 2
Laurie: I moved in on the Saturday.
... 3
Laurie: It's the only proposal I ever got, and he said it to a policeman. #happy
-> the_robin

=== the_robin ===
~ hush = false
... 9
~ hush = true
Laurie: He sent us a card, that policeman, every Christmas. "To Mr Prewitt and Lodger."
* That's nice.
  Laurie: Arthur was sick in the sink.
* He knew, then.
  Laurie: That's what Arthur said, from the sink.
* ...
  Laurie: Arthur took one look at it and was sick in the sink.
- Laurie: He said it was blackmail. We sat down and waited for the demand.
... 2 #hold
Laurie: Thirty years, we waited. #hold
... 1 #hold
Laurie: It was only ever a robin.
~ sound("a-bit-of-a-laugh-like-a-tray")
... 3
Laurie: Then one Christmas there wasn't one. We were worried sick.
... 2
Laurie: He'd died. We sent his wife a robin.
-> the_bed

=== the_bed ===
~ hush = false
... 72% 45
~ hush = true
Laurie: "Is there a separate bed for the patient?"
... 3
Laurie: There is. I've made that spare bed up every Sunday since 1980, in case anybody came to check.
... 2 #hold
Laurie: Nobody's ever slept in it. #hold
... 3 #hold
~ sound("a-form-being-turned-over-to-see-who-it's-from")
... 1 #hold
Laurie: Well. Here they are. #laugh
* It's Sunday today.
  Laurie: I did it at seven. Hospital corners.
* You could let it.
  Laurie: I couldn't, dear. He thinks I'm in it.
* ...
  Laurie: Forty-seven years, and they've sent a form.
- -> one_word

=== one_word ===
~ hush = false
... 10
Laurie: "Relationship to patient." It's still there. There's only room for the one word.
* Husband.
  ~ on_form = "husband"
  ~ sound("pen-on-paper")
  ... 2
  Laurie: He'll query it.
* Lodger.
  ~ on_form = "lodger"
  ~ sound("pen-on-paper")
  ... 2
  Laurie: It'd save an argument.
* ... #12s
  Laurie: No. I'll come back to it.
- -> arriving

=== arriving ===
Laurie: Anywhere here. The front's for ambulances. I'd like to walk up to it.
-> kerb

=== kerb ===
{ gives_up or metres_left() > 150: -> his_own_way }
Laurie: I'll go in in a minute.
... 6 #hold
~ sound("a-revolving-door-letting-somebody-out")
Prewitt: Thank you. Thank you. You have all been most civil. #outside
... 1
Laurie: Oh, dear God. He's in the gown. #shocked
... 1
Laurie: It does up at the back. Nobody's done it up. #shocked
~ gets_out("laurie")
~ sound("brown-shoes-running")
Prewitt: You may sit down, Sister. #outside
... 2
Prewitt: There is a draught. #outside
~ sound("somebody-tying-three-bows-very-quickly")
Laurie: There was. #outside
~ sound("a-camel-coat-going-round-somebody-taller")
... 4 #hold
Prewitt: Ah. The lodger. #outside
... 2 #hold
Prewitt: Have you eaten? #outside #hold
... 3 #hold
Laurie: I waited for you. #outside
Prewitt: You ought not to wait about for me, Mr Beckford. #outside
... 5 #hold
~ gets_in("prewitt")
~ gets_in("laurie")
~ sound("two-cab-doors-one-each-side")
... 5 #hold
Prewitt: Is there somebody else to come?
* He's here, sir.
  Prewitt: That is the lodger, driver. #hold
* No, sir. That's everybody.
  ... 2 #hold
  Prewitt: I see. #hold
* ... #10s
  Laurie: No. This is everybody. #hold
- ... 5 #hold
Prewitt: Then what is this on his seat?
~ sound("a-form-being-picked-up")
... 3
{ on_form != "nothing" and not smooth():
  Prewitt: This handwriting has been in an accident.
  ... 2
}
{
- on_form == "husband":
  Prewitt: Somebody has put "husband".
  ... 3 #hold
  Prewitt: Have you a pen, Mr Beckford?
  ~ sound("a-pen-changing-hands")
  ... 2 #hold
  ~ sound("one-word-being-crossed-out-very-neatly")
  ... 2 #hold
  Prewitt: "Lodger."
- on_form == "lodger":
  Prewitt: "Lodger." That is correct.
  ... 2
  Prewitt: I shall have to borrow a pen, Mr Beckford.
  ~ sound("a-pen-changing-hands")
- else:
  Prewitt: This has been left blank. I shall want your pen, Mr Beckford.
  ~ sound("a-pen-changing-hands")
  ... 2
  ~ sound("pen-on-paper")
  ... 1
  Prewitt: "Lodger."
}
... 2
Prewitt: There is a box for remarks.
~ sound("pen-on-paper")
... 2 #hold
~ sound("a-hat-being-brushed")
... 4 #hold
Laurie: What have you put?
... 1 #hold
Prewitt: "Pepper."
... 3 #hold
Laurie: There's more than that. It goes round the corner.
... 2 #hold
~ tip(10, "the rent")
Prewitt: Drive on, driver.
~ leaves("a hospital form. Relationship: lodger. Remarks: pepper. Otherwise excellent")
-> END

=== his_own_way ===                 // he has had enough of you, wherever that is
~ gets_out("laurie")
... 2
Laurie: How's my face? #outside
* It'll do.
  Laurie: It'll have to. #outside
* Like a lodger's.
  Laurie: That's the one I want. #outside
* ...
  Laurie: As bad as that. #outside
- ... 2
Laurie: He'll be out on the pavement by now, thanking people. #outside
~ leaves("a hat brush")
-> END

// ---- When the drive butts in. He is writing, and he has worked with worse. Nothing while he is on the pavement.

=== on_bump ===
{ the_bag and aboard("laurie") and not hush:
  { once:
    - { how_long and not one_word: Laurie: That's his date of birth. He's four. | Laurie: There go his teeth. }
  }
}
-> DONE

=== on_hard_brake ===
{ the_bag and aboard("laurie") and not hush:
  { once:
    - { how_long: Laurie: That's a lovely line. It goes right through his next of kin. | Laurie: Mind his teeth, dear. }
  }
}
-> DONE

=== on_hard_corner ===
{ a_month and aboard("laurie") and not hush:
  { once:
    - Laurie: And round we go. Upstage foot.
  }
}
-> DONE

=== on_crash ===
{ aboard("laurie") and not hush:
  { once:
    - Laurie: Well, we're going to the right place.
  }
}
-> DONE

=== on_red_light ===
{ aboard("laurie") and not hush:
  { once:
    - Laurie: You can do that when he's not in.
  }
}
-> DONE

=== on_speeding ===
{ aboard("laurie") and not hush:
  { once:
    - Laurie: There's no hurry. He's not going anywhere. For once.
  }
}
-> DONE

=== on_lost ===
{ aboard("laurie") and not hush:
  { once:
    - Laurie: I don't mind. I've not got my face ready.
  }
}
-> DONE

=== on_savoy ===
{ aboard("laurie") and not hush:
  { once:
    - Laurie: Have I forgotten something?
  }
}
-> DONE

=== resume ===
{ aboard("laurie"):
  { once:
    - Laurie: Now. Where had we got to?
  }
}
-> DONE

=== lull ===
{ aboard("laurie") and not one_word:
  { once:
    - { una_knows:
        Laurie: My sister had us to dinner, last Sunday. She gave Arthur the good plate.
        ... 2
        Laurie: He had thirds.
      - else:
        Laurie: There's a skeleton asleep at that bus stop. He's let two go.
      }
    - Laurie: There's a man there dressed as a nurse. No, he is a nurse.
  }
}
{ one_word and aboard("laurie"):
  { shuffle once:
    - Laurie: "Does the patient follow instructions?"
      ... 2
      Laurie: He gives them.
    - Laurie: "Occupation." I've put "retired". He'll want that taken out.
    - Laurie: "Does the patient smoke?" He gave up in 1980.
      ... 1
      Laurie: So did I. I was informed.
  }
}
-> DONE

=== gives_up ===
Laurie: Let me out here, dear. I'll walk up. I've both my shoes.
-> DONE
