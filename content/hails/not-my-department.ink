# title: Not my department
# about: The priest and the rabbi have each rung the imam, at seven in the morning, to confess.
# passengers: imam
# cast: Bilal = imam, Declan = priest, Miriam = rabbi
# from: edgware-road
# to: street
# when: nov
# once: yes

// On the night the clocks went back they were in the back of a cab, telling a joke, and it went round a man sitting in the road
// (on-the-other-side). It was this cab, whichever of you was driving. Bilal does not know that until you tell him.
// Nobody mentions the very old story this is like. He is the youngest, he is amused, and he would have laughed loudest.

VAR rang = false              // this ride only: we know who rang
VAR stopped_for_hat = false   // from on-the-other-side: true if you stopped, forty seconds too late

~ sound("phone-buzzing")
Bilal: No. I'm having a sandwich.
* You can take that, I don't mind.
  Bilal: I know you don't. That's eleven times since breakfast.
* You haven't got a sandwich.
  Bilal: It's more of an intention.
* ...
  Bilal: You understand. You've got a door between you and people.
- ... 20% 30
Bilal: They rang me, a priest and a rabbi. Seven in the morning. Separately. To confess.
~ rang = true
* To you?
  Bilal: I said, it's not even my department.
* Is this a joke?
  Bilal: That's what I said. I said, you've left out the parrot.
* ...
  Bilal: Go on, say it. "An imam gets in a taxi." I've heard it. It's about me.
- ... 42% 35
Bilal: He's got a box for it. In his own church. It's got a door.
-> the_call

=== the_call ===
... 60% 35
~ sound("phone-buzzing")
{ shuffle:
  - Miriam: Has he rung you? He's rung you. What did he say? #phone
    Bilal: I'm not saying anything.
    Miriam: So he did ring you. #phone
  - Declan: You'll not tell Miriam I rang? #phone
    Bilal: I'm not saying anything.
    Declan: Why, did she ring? #phone
}
~ sound("phone-hang-up")
... 78% 35
Bilal: They're in a cab, in the fog, telling a joke. There's a man sat in the road.
Bilal: They thought he was Halloween.
-> kerb

=== kerb ===
Bilal: I'd have been with them, only I had a wedding. When we tell it, I do the eyes.
* It was this cab.
  ... 4 #shocked
  Bilal: That's three.
* { stopped_for_hat } I stopped. He'd gone.
  ... 3
  Bilal: They never told me that. They said, "The driver went very quiet."
* Would you have stopped?
  ... 3
  Bilal: I'd have been doing the eyes.
* ... #10s
  Bilal: They said the driver went quiet, as well.
  ... 4 #shocked
  Bilal: That's three.
- ... 2
~ sound("phone-buzzing")
... 4
Bilal: Hello, Father. No, no. Go on.
... 2
Bilal: I've finished my sandwich.
-> END

=== on_hard_brake ===
Bilal: I didn't say anything.
-> DONE

=== lull ===
{ rang:
  { once:
    - Bilal: They've each made me promise not to tell the other one. They go swimming together.
    - Bilal: She's got a whole day for it, every year. You don't even eat.
    - { the_call: Bilal: You're very good at this. Have you thought about a box? }
  }
}
-> DONE

=== on_stuck ===
{ rang:
  { once:
    - Bilal: Don't stand here long. If those two see a taxi, they'll get in it.
  }
- else:
  { once:
    - Bilal: I've not said anything. I've noticed, that's all.
  }
}
-> DONE
