# title: Cash only
# about: Miss Verna has had nine hundred men up her stairs since yesterday, and cannot get up them herself.
# passengers: verna
# to: hotel
# when: aug
# weight: 3

// They are queuing for her toilet, and she cannot get into it either. Nobody says "toilet" or "queue" before the kerb.
// She knows exactly how it sounds and is enjoying herself. She is also in a hurry, and hopes you have not noticed.

~ sound("a-handbag-full-of-coins")
Verna: The nearest hotel, darling. I must lie down. Men all up my stairs.
* What are they after?
  Verna: Relief. #tired
* Good Carnival?
  Verna: Next door board up and go to Tuscany. I put a sign out.
* ...
  Verna: Don't you worry. My grandson's on the door. He's a solicitor.
- ... 25% 40
Verna: Nine hundred since yesterday. Three pounds standing, five pounds sitting. #tired #hold
* At your age, love?
  Verna: They trust me. They say I remind them of their nan.
* You want to be careful.
  Verna: Father Dominic keeps an eye. He's been twice today. I don't charge clergy.
* ...
  Verna: Don't you tut. It paid for the roof.
- ... 55% 70
Verna: The first Carnival was indoors, you know. St Pancras Town Hall, 1959.
... 2
Verna: Then they put it in the street, and nobody thought. I thought. #smug
* Thought what?
  Verna: A million people, darling. And one of me.
* How d'you manage them all?
  Verna: Thirty years on the number 7 bus. "Room for one more upstairs."
* ...
  Verna: I know what you're thinking. At eighty-three. I'm flattered. #laugh
- ... 80% 60
{ progress() < 95: Verna: Is it far now? ...No reason. #scared }
-> kerb

=== kerb ===
Verna: Do they have a toilet in there, darling? #scared
* What's wrong with yours?
  Verna: There's a queue.
* ...
  Verna: I have my own, thank you. ...There's a queue.
- ~ gets_out("verna")
~ sound("sensible-shoes-hurrying")
... 3
Feathers: Excuse me, love, is there a toilet in there? #outside #scared
... 2
Verna: Standing or sitting? #outside
~ tip(6, "all in pound coins")
-> END

=== on_hard_brake ===
Verna: Hold on, darling, hold on. I've been saying that since yesterday.
-> DONE

=== on_bump ===
~ sound("a-handbag-full-of-coins")
Verna: Gently. That's a new boiler you're bouncing.
-> DONE

=== on_speeding ===
Verna: I'll pay it, darling. Don't slow down.
-> DONE

=== lull ===
Verna: Some come as peacocks. You try getting a peacock round my landing.
-> DONE

=== on_stuck ===
{ once:
  - Verna: Don't stop, darling. Whatever you do. Not now. #scared
  - Verna: Keep it moving. It's the standing still that does it. #scared
}
-> DONE
