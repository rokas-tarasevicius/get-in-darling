# title: The quiche
# about: Jan and Martin have come up from Dorking for a party. It said to bring something.
# passengers: quiche-her, quiche-him
# cast: Her = quiche-her, Him = quiche-him
# from: berkeley-square, mount-street, hill-street, south-audley-street, park-street
# to: hotel, street
# when: late
# weight: 2
# keeps: quiche_ear

// They are having the row any couple has in any cab home. Neither of them ever raises a voice, or thinks it is funny.
// The ear is the first time either of them has touched the other all night. Leave the silences round it alone.

VAR quiche_ear = false       // she has wiped his ear. The next time, things have looked up
VAR clive = false            // this fare only: we have heard about Clive

{ quiche_ear:
  -> by_the_dish
- else:
  -> nibbles
}

=== nibbles ===
Her: I'm only saying. Everyone else brought wine.
Him: It said bring something.
* What have you got there?
  Her: It's a quiche. It was warm at eight o'clock.
* Good party?
  Him: Lovely house. High ceilings.
  Her: You'd know. You looked at nothing else.
* ...
  Him: It's leek. You can eat it with one hand.
- ... 20% 20
-> the_word

=== the_word ===
Her: It was an orgy, Martin. #hold
Him: There were nibbles.
* [Look in the mirror.]
  Her: Yes. In these shoes.
* What did the invitation say?
  Him: "Open-minded couples. Bring something." We're open-minded. We've done Portugal.
* ...
  Him: You've shocked the driver, Jan.
  Her: The driver wasn't handed a towel, Martin.
- ... 48% 40
{ shuffle:
  - Him: I had a very good chat with a man about the A24.
    Her: He was tied to something, Martin.
  - Her: I asked a lady if she'd come far. She said, "Give me a minute."
  - Him: People did stop to thank you for doing the glasses.
    Her: They didn't stop, Martin.
}
... 78% 50
Her: Nobody touched the quiche. #hold
... 2 #hold
Him: Nobody touched us.
-> kerb

=== by_the_dish ===
Her: I'm only saying. Everyone else brought quiche.
Him: You said to bring wine this time.
* They had you back?
  Him: They asked for us by dish.
* How many quiches?
  Her: Nine. One was from a garage.
* ...
  Him: It's what we're known for.
- ... 32% 30
Her: Two people wanted the recipe. One of them was upside down.
Him: He wrote it all down, though.
... 55% 40
* And did anybody touch you?
  ~ clive = true
  Her: A man called Clive helped me on with my coat.
  Him: I saw that.
* You're leaving early.
  Him: We didn't stop for the raffle.
* ...
  Him: You'd do very well there. You don't stare.
- ... 80% 50
Her: We're getting back. It's Martin's ear. It's been playing up.
Him: It has. #happy
-> kerb

=== kerb ===
{ by_the_dish:
  -> the_dish
- else:
  -> the_ear
}

=== the_ear ===
... 2
* You've got something on your ear, sir.
  Her: What's that? Is that glow paint? Who did that, Martin?
* Smells lovely, that.
  Her: It's leek. ...What's that on your ear, Martin? It's glowing.
* ...
  Her: Hold on. Turn round. What's that on your ear? It's glowing.
- ... 2
Him: I was looking for the coats. It was only the ear, Jan.
... 2
~ sound("a-licked-thumb-on-an-ear")
... 4
Her: There. Gone.
... 3 #hold
Him: Do the other one.
Her: There's nothing on the other one.
... 4 #hold
Her: Hold still.
~ quiche_ear = true
~ tip(4, "not looking, the second time")
~ leaves("a leek quiche, foil still on")
-> END

=== the_dish ===
~ gets_out("quiche-him")
~ gets_out("quiche-her")
... 2
Him: You've left your dish, Jan. #outside
... 3
Her: Leave the dish, Martin. #outside
~ tip(8, "getting them back")
~ leaves("a flan dish, twenty-four centimetres")
-> END

=== on_hard_brake ===
{ nibbles:
  Her: Mind the quiche!
- else:
  Him: Mind my ear!
}
-> DONE

=== lull ===
{ the_word:
  { once:
    - Him: There was a coat rail. I thought that was very well organised.
    - Her: They'd such nice carpets. I didn't know where to stand.
  }
}
{ clive:
  { once:
    - Him: Clive's a chartered surveyor. #tired
  }
}
-> DONE

=== on_stuck ===
{ nibbles:
  { once:
    - Him: The quiche'll be going cold.
      Her: It went cold at half past nine, Martin.
    - Her: Ask if there's something wrong.
      Him: The driver's having a think, Jan.
  }
- else:
  { once:
    - Him: Nobody's moving.
      Her: They're waiting to be asked, Martin.
  }
}
-> DONE
