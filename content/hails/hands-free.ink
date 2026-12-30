# title: Hands free
# about: Lil has given you her phone, and told you not to give it back whatever she says.
# passengers: lil
# to: street
# when: night, late
# keeps: lil_dom

VAR lil_dom = false        // true once the driver has had to text Dom for her
VAR cracked = false        // this ride only: you gave it back when she asked

Lil: That's my phone through the hatch. Whatever I say, don't give it back. #hold
* Who are we not texting?
  Lil: Dom. This service no longer stops at Dom.
* What if it's an emergency?
  Lil: It'll feel like one. It won't be.
* ...
  Lil: Good. Like that. Just keep doing that.
- ... 20%
{
- raining():
  Lil: Pass it here a sec. I just want to see if it's raining.
- else:
  { shuffle:
    - Lil: I'd like to report a lost phone. It's by your elbow.
    - Lil: Would the driver please pass the phone to the rear of the vehicle.
  }
}
* Sorry, love. We're closed.
  Lil: I say that at work. It's horrible from this side.
* [Pass it back.]
  ~ cracked = true
  Lil: No! What are you doing? You're meant to be the strong one! #shocked
* ...
  Lil: You'd be brilliant on a ticket barrier.
- ... 45%
~ sound("phone-buzzing-beside-you")
... 2
Lil: That's me. Is it him?
* It's him.
  Lil: Don't tell me that! #shout
* It's your mum.
  Lil: My mum sends one thumb. That was never a thumb.
* ...
  Lil: It is him. Your shoulders went up.
- ... 3
Lil: Is it long? #whisper
... 75%
Lil: I've written mine in my head. It's got a semicolon in it.
-> kerb

=== kerb ===
Lil: Right. We're here. I'm over it. Pass it through.
... 4
Lil: It says, "Evening, love. This is Dom's cab driver." #shocked
Lil: "He gave me his phone at Vauxhall. He's asked for it nine times."
... 3
* What do you want to say?
  Lil: Me? Nothing. I'm not allowed.
* ...
- Lil: You answer him. Cabbie to cabbie.
... 2
Lil: Ask him how he is. Don't say it's from me. #whisper
~ lil_dom = true
{ cracked:
  ~ tip(3, "being the strong one, the second time")
- else:
  ~ tip(5, "being the strong one")
}
-> END

=== on_hard_brake ===
Lil: Shit! It's come back through! It's a sign! Take it off me! #clean Oh God! It's come back through! It's a sign! Take it off me!
-> DONE

=== lull ===
{ once:
  - Lil: Four years, never shut a cupboard. It was like living with a ghost.
}
-> DONE

=== on_stuck ===
{ once:
  - Lil: I could read it while we're stopped. That's not texting. That's reading. #whisper
  - Lil: Has it buzzed? It's buzzed. Don't tell me if it's buzzed.
}
-> DONE
