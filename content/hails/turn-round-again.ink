# title: It's close
# about: Fergal and one of his thirteen brothers and sisters. It is Mother's Day on Sunday, and between them they have fourteen mothers.
# passengers: fergal, fergal-sister
# cast: Bronagh = fergal-sister
# from: station
# to: street
# when: mar, day
# once: yes
# satnav: Turn around when possible. Turn around when possible.

// They met in January. They are the same person twice, with one difference: he never quite decides, and she
// decides at once, firmly, and then decides the other thing. Neither of them has noticed.
// The flowers are down the hole in Theobalds Road all month. You can go and look.

Fergal: Turn round.
Bronagh: No. Turn round.
* Which of you's the eldest?
  Fergal: It's—
  Bronagh: It's close.
* You haven't said where yet.
  Bronagh: We're working up to it.
* ...
  Fergal: Sorry. That's us agreeing.
- ... 15%
Bronagh: There's fourteen of us. One dad, fourteen mums. That's fourteen cards for Sunday.
* Fourteen mums?
  Fergal: He was saving up for a bike.
* How did he manage that?
  Bronagh: Through a clinic. He wanted a bike.
* ...
  Fergal: It was through a clinic. He wasn't going door to door.
- -> the_cards

=== the_cards ===
... 38% 40
Bronagh: Mine doesn't know I know. I've put, "With love from all fourteen of us."
* She thinks she's only got the one.
  Bronagh: She has, till Sunday.
* You could ring her first.
  Bronagh: I did. We did the weather.
* ...
  Bronagh: You think it's too much. It is too much. It's lovely.
- ... 3
Bronagh: I posted it. Then I asked the postman for it back. He's not allowed.
... 58% 30
Fergal: I told mine. She said, "How many?" Then she got the big pan down.
... 78% 40
Fergal: I'd flowers for Mum. I dropped them down that hole on Theobalds Road.
Bronagh: Were they carnations?
Fergal: They were.
Bronagh: Well, that's all right, then.
-> kerb

=== kerb ===
... 2
Fergal: D'you think he's like this? The dad?
... 2
Bronagh: He can't be. He must have made his mind up.
... 3
Fergal: Fourteen times.
~ leaves("a Mother's Day card, signed by thirteen people")
-> END

=== on_savoy ===
{ once:
  - Bronagh: No, it was better the other way.
    Fergal: It was, you know.
  - Fergal: That's it. That's perfect. Is it?
}
-> DONE

=== on_hard_brake ===
Fergal: Are we stopping? Are we glad?
-> DONE

=== lull ===
{ once:
  - Fergal: Mint?
    Bronagh: I've got mints.
    Fergal: Are they extra—
    Bronagh: Extra strong.
  - { the_cards: Bronagh: One of the cards says "On Your New Arrival". Well. She's got thirteen. }
}
-> DONE

=== on_stuck ===
{ once:
  - Fergal: Is this it?
    Bronagh: It could be.
    Fergal: It could, you know.
  - Bronagh: We should get out and walk.
    Fergal: Should we?
    Bronagh: No.
}
-> DONE
