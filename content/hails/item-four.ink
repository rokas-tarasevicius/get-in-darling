# title: Item four
# about: Dani and Cal, nine months after the eggs. Either there was no flat, or there was a sensible one.
# passengers: dani, cal
# from: pub, restaurant
# to: goswell-baths
# when: nov
# once: yes
# weight: 3

// Two different fares, by what you said to them in February. In one they have lost the money and got each other.
// In the other they have got the flat, and a whiteboard with a number four on it that neither of them wrote.

VAR flat_warned = true         // from your-place-or-mine: you told them to go and see it first

Cal: The old baths, please. Goswell Road. Sorry about February.
* What happened in February?
  Dani: He was sick in here. Mostly in a tote bag.
* I remember. Eggs.
  Dani: He's gone off them. I haven't.
* ...
  Dani: He's talking to the seat.
- { flat_warned: -> the_lease | -> the_deep_end }

=== the_deep_end ===
... 15%
Dani: There wasn't a flat, driver. There was a front door. It was a lovely front door.
* Didn't you go and see it?
  Dani: I read it. Twice. It had beautiful full stops.
* How much did he get?
  Dani: Three thousand four hundred. He cried when we paid him.
* ...
  Dani: No, you never said. We did wonder, after.
- ... 40%
Dani: So I'm in the deep end with him now.
Cal: You're not allowed anybody overnight. On the form she's a lilo.
* So are you two—
  Dani: Well. There's nothing left to ruin, is there? #happy
* On the form?
  Cal: They count the lilos.
* ...
  Dani: I've been worse things on a form.
- ... 75%
Dani: It's Friday. That's the house meeting. It's us and Graham.
Cal: He's got the shallow end. I sneeze, and he says bless you.
-> kerb

=== the_lease ===
... 15%
Dani: We went and saw it, like you lot said. It was a front door. And a railway.
Cal: So we got a different one. Two bedrooms. It was only forty quid more.
* So are you two—
  Dani: No. God, no. We've got a lease.
* Four rings?
  Cal: Four rings. #happy
* ...
  Dani: It's not funny. We've got a lease.
- ... 40%
Dani: We have a house meeting, Thursdays. The two of us. There's a whiteboard.
Cal: "One, bins. Two, cheese. Three, whose yoghurt."
... 2
Dani: We never get to item four.
... 75%
Dani: It's up in March, anyway. The lease.
Cal: The ninth. #hold
... 2
Dani: How d'you know that?
Cal: I've got it on my phone. Some nights I just look at it.
-> kerb

=== kerb ===
{ flat_warned: -> four_and_a_dot | -> matters_arising }

=== matters_arising ===
Cal: That's Graham, on the steps. He's brought the whiteboard out.
Dani: "One, footbath. Two, lilo. Three, the echo."
... 2
Cal: What echo?
... 3 #hold
Dani: "Four, the echo, matters arising." #shocked
... 2
Cal: Sorry, Graham! #shout
~ tip(4, "keeping your eyes on the road")
-> END

=== four_and_a_dot ===
Dani: What is item four, Cal?
Cal: You wrote it.
Dani: I never. I thought you wrote it. #shocked
... 2
Cal: It just says "four". And a dot.
... 4 #hold
* I'll go round again, shall I?
  ~ tip(6, "seconding the motion")
  Dani: Would you?
* [Turn the meter off.]
  ~ no_charge("a quorum")
  Cal: Sorry. Thank you. Sorry.
* ...
  Cal: The driver's not getting out.
  Dani: It's the driver's cab, Cal.
- ... 2
Dani: Right. Apologies for absence.
Cal: Sorry I'm late.
-> END

=== on_hard_brake ===
Cal: Not again. Sorry. Not again.
-> DONE

=== lull ===
{ shuffle once:
  - Dani: I'm on custards now. You can say anything on a custard.
  - { flat_warned: Dani: He says sorry to the whiteboard before he rubs it out. | Dani: He says sorry to the diving board. It's never been used. }
}
-> DONE

=== on_stuck ===
{ once:
  - Cal: Sorry. Is this because of me?
    Dani: It's a road, Cal.
  - Dani: It's all right. He's counting. He's better when he's counting.
}
-> DONE
