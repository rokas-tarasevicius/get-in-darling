# title: Forty crackers
# about: Carole organised the office party. The office went in October. Dhan came.
# passengers: carole, dhan
# to: station
# when: dec, night
# once: yes

// It is the same joke in every cracker, and he asks her for the answer every time.
// Nobody says which holiday it is: it was only ever in the diary.

Carole: Station, please! We've had a wonderful time! #happy
* Office party?
  Carole: I catered for forty.
* Good turnout?
  Carole: There was room to dance.
* ...
  Dhan: Would you like a turkey sandwich? We have thirty-seven.
- Carole: It was me, Dhan and the DJ. The firm went in October, but it was in the diary.
... stopped 30
~ sound("a-cracker-being-pulled")
... 1
Carole: "What did one wall say to the other wall?" #happy
Dhan: I don't know, Carole. What did he say?
Carole: "I'll meet you at the corner!" #laugh
... 2
Dhan: It is the same joke in every cracker. #whisper
... 55% 60
Carole: I rang round everybody. They all said, "Ah, Carole."
* What did you do there?
  Carole: Events. Leaving dos, mainly. I had a very busy October. #sad
* What about you, Dhan?
  Dhan: I was on the door. Now there is no door.
* ...
  Dhan: The DJ played a slow one. We stood by the buffet and listened to it.
- Carole: You didn't have to come, Dhan.
Dhan: You had ordered for forty.
... stopped 30
~ sound("a-cracker-being-pulled")
... 1
Carole: "What did one wall—" #happy
Dhan: I don't know, Carole. #happy
-> kerb

=== kerb ===
Carole: Well. That's the last one. You take that end.
... 4
* You two getting the same train?
  Carole: He's Plumstead. I'm Enfield.
* Go on. Pull it.
  Carole: No.
  Dhan: No.
* ...
  Dhan: Thirty-nine is a good number.
- ... 3
Dhan: What did one wall say to the other wall, Carole?
... 4 #hold
Carole: Which corner? #happy
~ tip(4, "waiting while they didn't pull it")
~ leaves("thirty-seven turkey sandwiches")
-> END

=== on_hard_brake ===
{ once:
  - ~ sound("a-cracker-being-pulled")
    Carole: That one went off by itself!
}
-> DONE

=== on_airborne ===
{ once:
  - Dhan: In the Army they gave us a parachute.
}
-> DONE

=== on_red_light ===
{ once:
  - Carole: That was a red! We'd got one ready!
}
-> DONE

=== lull ===
{ once:
  - Dhan: Carole won the raffle. Then I won the raffle.
  - Dhan: Eleven years I said good morning to everybody in that building. Carole said it back.
}
-> DONE

=== on_stuck ===
{ once:
  - Dhan: I do not mind standing still. It was my job.
  - Carole: We could have a game!
    Dhan: We had the games, Carole. You won.
}
-> DONE
