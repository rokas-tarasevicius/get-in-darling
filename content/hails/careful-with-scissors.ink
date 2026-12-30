# title: Careful with scissors
# about: Alice is having her gallbladder out, and she used to teach the surgeon.
# passengers: alice
# to: hospital
# when: day
# keeps: alice_daniel

VAR alice_daniel = false    // true once Daniel has had his go

Alice: Please don't offer me a mint. I'll say yes, and I'm not allowed.
* Nil by mouth?
  Alice: Since midnight. I've been very good.
* What are you in for?
  Alice: Gallbladder. It turns out you don't need one.
* ...
  ~ tip(2, "not offering her a mint")
  Alice: Thank you. I know you wanted to.
- ... 2
Alice: I know the surgeon. Daniel. I had him in Year Six, in Bermondsey.
... 20%
{ shuffle:
  - Alice: He once glued himself to the deputy head.
  - Alice: He used to faint at nosebleeds. Other people's.
  - Alice: It's keyhole surgery. He couldn't do his own buttons.
}
* He'll have grown out of it.
  Alice: There'll be a grown-up in with him. I checked.
* What was he like?
  Alice: Slow. I put it in his report. "Daniel is slow."
* ...
  Alice: I've done this year's reports. In case. Everybody got "excellent". #sad
- ... 14
Alice: The anaesthetist rang to say hello. I woke up on the stairs.
... 65%
Alice: We made paper snowflakes. Everybody cut out ten. Daniel cut out one.
Alice: He finished it in February.
-> kerb

=== kerb ===
Alice: They offered me somebody quicker. I said I'd wait for Daniel.
* After all that?
  Alice: He only did the one. I know.
* Good luck, miss.
  Alice: I shan't need it.
* ...
  Alice: You can put your hand up, you know.
- ~ alice_daniel = true
... 2
Alice: You haven't seen the snowflake. #happy
-> END

=== on_hard_brake ===
Alice: Hands in laps, everybody. Sorry.
-> DONE

=== on_stuck ===
{ once:
  - Alice: We'll go when everybody's sitting nicely. ...You are, dear. It's only you.
  - Alice: Daniel won't mind. He'll still be doing his gloves.
}
-> DONE
