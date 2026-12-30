# title: Piecework
# about: Dora has lost her voice. It is an occupational thing.
# passengers: dora
# to: street, station, hotel
# when: night
# keeps: dora_scream

VAR dora_scream = false    // true once the good one has come out in your cab
VAR dora_card = false      // from twelve-pence: she left you a postcard
VAR fright = "face"        // this ride only: what did it. "badge", "meter" or "face"

Dora: You'll have to forgive me, dear. I've no voice. #whisper
* Been shouting?
  Dora: Oh, no. I never shout. #whisper
* Honey and lemon.
  Dora: That's for singers. #whisper
* ...
  Dora: Nor you. Never mind. We'll manage. #whisper
- ... 2 #hold
Dora: I've been screaming since nine o'clock this morning. #whisper
* Are you all right, love?
  Dora: Lovely, thank you. It's a basement in Dean Street. They do sandwiches. #whisper
* What at?
  Dora: A tennis ball on a stick. They put the teeth in after. #whisper
* ...
  Dora: It's all right, dear. It's piecework. #whisper
- -> the_cellar

=== the_cellar ===
... 30%
Dora: You know the girl who goes down to the cellar? #whisper
Dora: She does the stairs. I do the noise. #whisper
* Where do you learn that?
  Dora: I was on reception at a dentist's. You pick it up. #whisper
* She wants to put the light on.
  Dora: I've been telling them that for fifty-one years, dear. #whisper
* ...
  Dora: Fifty-one years. I've been eaten by all sorts. #whisper
- ... 65%
Dora: Two hundred, they wanted. For a computer, so it can do its own. #whisper
... 1
Dora: And the boy says, "Lovely, Dora. Could one of them be more real?" #tired #whisper
-> kerb

=== kerb ===
Dora: You couldn't give me a fright, could you, dear? #whisper
* I only passed on Tuesday.
  ~ fright = "badge"
* Have you seen the meter?
  ~ fright = "meter"
* ...
- ... 1
~ sound("an-enormous-scream")
... 4
~ dora_scream = true
~ tip(5, "frightening her properly")
Dora: Fuck me. That's the one. #happy #whisper #clean Good grief. That's the one.
... 1
{
- fright == "badge":
  Dora: I did wonder, dear. On the corners. #whisper
- fright == "meter":
  Dora: What is it to Heathrow? There's a sequel. #whisper
- else:
  Dora: Whatever you did with your face, dear, never do it near a horse. #whisper
}
-> END

=== on_hard_brake ===
{ the_cellar:
  Dora: ... 2 #shocked
  Dora: That would have been a good one. #whisper
}
-> DONE

=== lull ===
{ the_cellar:
  { once:
    - { dora_card: Dora: Did you find my card? #whisper | Dora: There's a ghost train at Margate that's all me. I was terrified. #whisper }
  }
}
-> DONE

=== on_stuck ===
{ once:
  - Dora: In the pictures, dear, this is when you lock the doors. #whisper
  - Dora: I'd have shouted at somebody for you. I could have, this morning. #whisper
}
-> DONE
