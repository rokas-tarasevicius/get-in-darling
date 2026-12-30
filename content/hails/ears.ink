# title: Ears
# about: New Year's Eve. He paid for four hundred pairs of flashing rabbit ears at five o'clock. They called the fireworks off at six.
# passengers: ears
# cast: Lad = ears
# from: charing-cross-road
# to: station
# when: dec, night
# once: yes
# weight: 3

// He is back on the Charing Cross Road at 23.28 with all four hundred, so he sells none here. "Last pair" and "a fiver" are for then.
// The ones who say "ooh" have come out for fireworks and not had any. It is that sort of an ooh.

Lad: Can I bring a pushchair in? It's all right. It's only ears.
* What sort of ears?
  Lad: Rabbit. They flash. They're for the fireworks. #happy
* Where's the baby?
  Lad: My sister's having to carry him. She's livid.
* ...
  Lad: You've gone pink. It's not you. It's the ears.
- ... 2
Lad: I've got four hundred of these and there's no fireworks.
Lad: They called it off at six. I paid for them at five. #sad
* Do they turn off?
  Lad: You'd think so, wouldn't you?
  ... 2
  Lad: There's a button. It does "faster".
* How many have you sold?
  Lad: One. He brought it back.
* ...
  Lad: They were meant to be glow sticks.
- ... 38% 40
-> last_pair

=== last_pair ===
Lad: What you do is, you say, "Last pair." My uncle told me. Then they panic.
* You've got four hundred.
  Lad: Yeah, but you can't count them. They won't keep still.
* And do they panic?
  Lad: One lady did. She crossed over.
* ...
  Lad: Last pair! No. Last pair. No. You've got to look sad. #sad
- ... 66% 60
{ shuffle:
  - Lad: My uncle don't do refunds. He says it's so I learn.
  - Lad: My nan let me keep them at hers. Her cat's moved out.
  - Lad: That was my driving lessons, that money. You make it look really hard.
}
-> kerb

=== kerb ===
Lad: Look at that. No trains, no buses, and not one of them's smiling. #happy
* I'll have a pair.
  Lad: You can't, you're driving. You'd keep pulling yourself over.
* [Turn the meter off.]
  ~ no_charge("he'd got it all in ears")
  Lad: No, I've got money. I've just got it in ears. #happy
* ...
  Lad: You're right. Sad. Look sad. #sad
- ... 2
~ gets_out("ears")
... 2
Lad: Last pair! Only a fiver! #outside #shout
... 4
Lad: Last two pairs! #outside #shout
... 4
Lad: Last four hundred! #outside #shout
~ sound("a-pushchair-going-over-in-the-snow")
... 2
Lad: Oh, no. #outside
... 2
~ sound("a-lot-of-cold-people-going-ooh")
... 3
Lad: It's like fireworks that can't get up. #outside #happy
-> END

=== on_hard_brake ===
Lad: They've all gone fast! What did you do? #shocked
-> DONE

=== on_bump ===
Lad: That's woken up the ones at the bottom.
-> DONE

=== on_stuck ===
{ last_pair:
  { once:
    - Lad: Last pair, mate! #shout
      ... 2
      Lad: He's put his window up.
    - Lad: That bus is empty. I'd still have a go.
  }
}
-> DONE

=== lull ===
{ once:
  - Lad: There's some more at my uncle's. We don't talk about the antlers.
  - Lad: I can still see them with my eyes shut. It's the same, but green.
  - Lad: A dog went for me in Leicester Square. He must've thought it was his birthday.
}
-> DONE

=== on_late ===
Lad: It's all right. My uncle says they buy anything after eleven.
-> DONE

=== gives_up ===
Lad: Here's good. There's people. They look cold. #happy
-> DONE
