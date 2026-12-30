# title: Red
# about: A croupier has put seven years' savings on red, and it came up red.
# passengers: croupier
# from: berkeley-square
# to: street
# when: late
# keeps: croupier_ball

// Numb. Each word put down like a chip. She won, and nobody says why that is worse.
// The first time, somebody drops a ball for her. The second time it is her turn.

VAR croupier_ball = false      // true once you have had her and her handbag in the cab

{ croupier_ball: -> her_turn | -> no_table }

=== no_table ===
Croupier: Take me anywhere that hasn't got a table.
* Where d'you live?
  Croupier: There is a table there. I will stand.
* Long night?
  Croupier: Blackjack till four. Then roulette. From the wrong side.
* ...
  Croupier: Thank you. All night they talk to me.
- ... 25% 25
{ shuffle:
  - Croupier: They blow on my hand for luck. I have had every cold in Mayfair.
  - Croupier: A man put his car on black once. He asked could he get his sunglasses out first.
  - Croupier: They like to tell me their system. I say, "Good evening again, sir."
}
... 45% 40
Croupier: Tonight I put it on red. My deposit, for a flat.
* How much?
  Croupier: Seven years. It makes a very small pile.
* At your own table?
  Croupier: It is not allowed. I went round the corner, in my break.
* ...
  Croupier: That's my face you're doing. I do that one at them.
- Croupier: Fifteen years I have watched people do that. I know exactly how stupid it is.
* Did you lose?
  ... 2 #hold
  Croupier: No. #scared
* I'm sorry.
  Croupier: Why? It was red. #scared
* ...
  Croupier: You think I lost. ...No. #scared
- ... 4 #hold
-> the_shoe

=== the_shoe ===
Croupier: And I said, "Again." Out loud. Like a customer.
... 1
Croupier: The girl looked at my waistcoat. Then she dropped the ball on the floor.
* Butterfingers.
  Croupier: What is this? ...No. Nobody drops the ball.
* So get another ball.
  Croupier: For a new ball there is a form. Two signatures. They closed the table.
* ...
  Croupier: Nobody drops it. The trainees don't drop it.
- Croupier: She was a long time on her knees, looking. It was under her shoe.
... 75% 45
Croupier: She said, "I'm sorry, madam, this table is closed." Then she said it in Polish. It was shorter.
-> kerb

=== her_turn ===
Croupier: Home, please. I've got one. It came with a table.
* You bought the flat?
  Croupier: Fourth floor. It has a view. You can see the casino.
* Did you ever go back?
  Croupier: Every night. I work there.
* ...
  Croupier: You've still got my chip. Don't tell me. I can see it on you.
- ... 30% 30
Croupier: Tonight a man says to me, "Again." He's got his wedding ring in his hand.
... 2
* What did you do?
  Croupier: Butterfingers. #smug
* It's his ring.
  Croupier: It was only half off.
* ...
  Croupier: I looked at the ring. I looked at the ball.
- Croupier: I dropped it. It goes a long way, that ball.
... 65% 40
Croupier: The boss looked at me. Six cameras looked at me. I said, "Whoops."
-> kerb

=== kerb ===
{ croupier_ball: -> his_hand | -> one_chip }

=== one_chip ===
~ croupier_ball = true
Croupier: I kept one chip. If I have a chip, I will go back. You have it.
~ leaves("one fifty-pound chip, Mayfair")
... 2
* What do I do with it?
  ... 2
  Croupier: Red.
* Double or quits?
  Croupier: ... 4 #scared
  Croupier: No more bets. #whisper
* ...
  Croupier: Don't play it.
  ... 3
  Croupier: Red, if you play it.
- -> END

=== his_hand ===
Croupier: Then the man gets down on the floor to help me. He's very kind. He finds it.
* Oh, no.
  Croupier: He holds it up. He's so pleased.
* That was nice of him.
  Croupier: He's got lovely manners. He's going to lose his house.
* ...
  Croupier: Yes. That's what I thought.
- ... 2 #hold
Croupier: So I stood on his hand. #happy
~ tip(10, "no more bets")
-> END

=== on_hard_brake ===
{ the_shoe: Croupier: Careful. That's a kitchen and half a bathroom. }
-> DONE

=== on_red_light ===
Croupier: Red. Of course.
-> DONE

=== on_stuck ===
{ once:
  - Croupier: Nobody moves. It is like this at the table when somebody's wife comes in.
  - Croupier: A man wanted to bet on his age. I had to say, sir, it stops at thirty-six.
}
-> DONE

=== lull ===
{ once:
  - Croupier: We are not allowed a clock at work. Is it Tuesday?
  - Croupier: Somebody said thank you to me once. A woman. I think about her.
}
-> DONE
