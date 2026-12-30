# title: Going steady
# about: Scout's ex is behind them, so Toby is being her boyfriend. He wants to do it properly.
# passengers: scout, toby
# to: street, bridge, station
# from: club, pub
# when: night
# keeps: scout_ran

// There is no ex. She made him up nine minutes ago to talk to a tall boy, and she is making the rest up now.
// So if the driver says he is right behind them, she is the only one who knows it cannot be true.
// Cockfosters is the last stop on the Piccadilly line. The old man at the kerb is only trying to get home.

VAR scout_ran = false      // true once she and Toby have run away from a pensioner, holding hands

Scout: Just go. That's my ex back there. This is my boyfriend.
* How long have you been together?
  Toby: Nine minutes.
* Is he trouble, your ex?
  Scout: Who? Oh. Yeah. Massive.
* ...
  Toby: It's only pretend. I was getting my coat.
- ... 25%
Toby: What's he called? I'd know that, if I was your boyfriend.
{ shuffle:
  - Scout: Toby.
    Toby: I'm Toby.
    Scout: Different Toby. Toby Cockfosters.
  - Scout: Cockfosters.
    Toby: Is that his first name?
    Scout: He only needs the one.
}
... 60%
Toby: I think I've heard of Cockfosters. Is he still behind us? #scared
* Right behind us.
  Scout: Is he? #shocked
* There's nobody there, mate.
  Scout: He's dead good at it.
* ...
  Scout: The driver's scared to say.
- ... 2
Scout: You'd better hold my hand.
-> kerb

=== kerb ===
Toby: You wait there. I'll see if it's safe.
~ gets_out("toby")
... 2
Scout: I've never had an ex. How am I doing? #whisper
* You're a natural.
  Scout: ... 3 #happy
* You could just tell him.
  Scout: What, on a first date? #whisper
* ...
  Scout: No. Don't tell me. #whisper
- ... 2
Toby: There's a man! He's about eighty! I said, "Cockfosters?" He said, "Yes!" #outside #scared
Scout: ... 2 #shocked
Scout: That's him. Run! #happy
~ scout_ran = true
~ gets_out("scout")
~ tip(4, "he ran back to pay")
-> END

=== on_hard_brake ===
Toby: Sorry! That was my arm. Mum does it with the shopping.
-> DONE

=== on_stuck ===
{ once:
  - Toby: Should we get down? #scared
    Scout: Yeah. Right down. #happy
  - Toby: I could get out and have a word with him.
    Scout: No! ...He's got a sword. #shocked
}
-> DONE
