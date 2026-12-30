# title: Twelve pence
# about: Dora was twelve pence in 1981. She has been on sale all over London ever since, and nobody has noticed.
# passengers: dora
# to: street, station, museum, shop
# keeps: dora_card

VAR dora_card = false      // true once she has told you which postcard she is
VAR dora_scream = false    // from piecework: she left the good one in your cab

Dora: Seventy-five pence! I was twelve pence in 1981.
* What was?
  Dora: I was, dear.
* Everything's gone up.
  Dora: I haven't. I'm still six inches by four.
* ...
  Dora: You're meant to say, "What was?"
- ... 3
Dora: I'm a postcard.
* What, like Big Ben?
  Dora: Same rack. One down.
* Wish you were here.
  Dora: I've been all over Japan, dear. Never had a passport.
* ...
  Dora: Yes, people do look at the road at that point.
- ... 25%
Dora: You'll know the punk. Pink mohican, two fingers up.
... 2 #hold
Dora: How do you do.
* You've let your hair down.
  Dora: It wouldn't come down. I wore a hat till Easter.
* You were never a punk.
  Dora: For one Saturday. My niece needed a head.
* ...
  Dora: That's what they did at work, on the Monday.
- -> the_dentist

=== the_dentist ===
Dora: I was on reception at a dentist's.
... 60%
Dora: The dentist bought a dozen. He sent them to people who hadn't paid.
... 1
Dora: There's a book says that face is rage. I'd just missed the 22.
-> kerb

=== kerb ===
Dora: My grandson's got me up on his bedroom wall.
... 2
Dora: He's fourteen. He says I wouldn't understand.
~ dora_card = true
* You've got to tell him.
  Dora: Oh, no, dear. He'd only take it down. #happy
* He's not noticed?
  Dora: He's asked me to be careful when I dust her.
* ...
  Dora: I said, "No, dear." Then I gave the door two fingers. Same two. #smug
- ~ tip(2, "stopping for her, unlike the 22")
~ leaves("a postcard of a punk with two fingers up. On the back: Be lucky, Dora")
-> END

=== on_stuck ===
{ the_dentist: Dora: I'm afraid he's running a little behind. There are magazines. }
-> DONE

=== on_bump ===
{ the_dentist: Dora: You may feel some discomfort. }
-> DONE

=== lull ===
{ dora_scream: Dora: They still want that scream. I said I'd left it in a taxi. }
-> DONE
