# title: There was no hurry
# about: She is seeing somebody. He is so careful that it is taking a while.
# passengers: phone-woman
# cast: Woman = phone-woman
# from: street, theatre, station
# to: street
# when: night
# weight: 2
# once: yes

// She would like to find something wrong with him, and she has looked.
// He is at the other end, with flowers, over an empty road. He waits for the green man.

Woman: I'm seeing somebody. It's our third date.
* What's he like?
  Woman: Howard? He texts if he's going to be late. He's never been late.
* Third? That's serious.
  Woman: It is for him. He's had a haircut for every one.
* ...
  Woman: I keep waiting for there to be something wrong with him.
- ... 25% 20
Woman: He's a very good listener. I've had to check.
... 42% 30
Woman: He holds the door. He held one in Boots till teatime.
... 60% 40
Woman: I met him at a bus stop. He'd been there an hour, letting everybody else on.
... 84% 45
Woman: He's texted to ask can he kiss me. I put, yes. He's put, "Friday?" #happy
-> kerb

=== kerb ===
Woman: That's him. Over there, with the flowers. #happy
... 3
* Is he not coming over?
  Woman: There's nothing coming, Howard! #shout
* He's seen you.
  Woman: He has. He's looked both ways as well. #happy
* ...
  Woman: Howard! There's nothing coming! #shout
- ... 4
Woman: He's pressed the button. #happy
~ tip(5, "there was no hurry")
-> END

=== on_hard_brake ===
Woman: Howard'd have asked if I was all right.
-> DONE

=== lull ===
{ once:
  - Woman: He read me the fire exits at the pictures. He weren't joking.
}
-> DONE

=== on_stuck ===
{ once:
  - Woman: Howard likes a queue. He says you meet people.
  - Woman: He'll not mind. He'll be stood there, thinking it's his fault.
}
-> DONE
