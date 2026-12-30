# title: Forty minutes
# about: Hasan has been insulted at a wedding, by the groom, into a microphone.
# passengers: hasan
# to: street, station
# from: hotel
# when: night
# keeps: hasan_wedding

VAR hasan_wedding = false  // true once he has told the driver about the chicken
VAR hasan_lamb = false     // from black-tie

Hasan: I have been insulted at a wedding. Drive on, please.
* Bride's side or groom's?
  Hasan: Neither. I am the kebab shop.
* What happened?
  Hasan: There was a speech. I was mentioned.
* ...
  Hasan: Thank you. I won't discuss it.
  ... 3
  Hasan: Forty minutes, he said.
- ... 15%
Hasan: They met in my shop, three in the morning. She had one shoe.
... 3
Hasan: He called it fate. Into a microphone. Because my chicken took forty minutes.
... 40%
Hasan: My chicken takes four minutes.
* Busy night, was it?
  Hasan: There were two people in the shop.
* Did you say anything?
  Hasan: At a wedding? I clapped.
* ...
  Hasan: Thank you. You're a professional as well.
- ... 60%
{ shuffle:
  - Hasan: Table nineteen. Me, the photographer, and a man at the wrong wedding.
  - Hasan: I only knew her as large doner, no onion. The invitation said Philippa.
  - Hasan: The first dance was nice. I've seen her do better on my counter.
}
... 80%
Hasan: He was a shy boy. Two years, he only pointed at the chips. #hold
-> kerb

=== kerb ===
Hasan: Forty minutes. In front of her mother.
* So what took so long?
  Hasan: Nothing. It was ready.
* ...
  Hasan: It was ready, you know. The chicken.
- ... 3
Hasan: But he'd just asked her name.
~ hasan_wedding = true
~ tip(4, "keeping it between us")
-> END

=== on_hard_brake ===
Hasan: That was the wedding cake. It's all right. I have tongs.
-> DONE

=== on_stuck ===
Hasan: Two minutes. You just say two minutes. Nobody minds.
-> DONE

=== lull ===
{ once:
  - { hasan_lamb: Hasan: This suit's been out twice. The other time was for a lamb. | Hasan: I did not recognise anybody until they were drunk. }
}
-> DONE
