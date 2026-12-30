# title: Good title
# about: Frank has been with his husband for thirty-two years, and the paperwork has never been right.
# passengers: frank
# to: restaurant
# when: night

VAR frank_vase = false    // from lot-forty: his sister has the vase, half the time

Frank: Four hundred door knobs I've sold tonight. One at a time.
... 1
Frank: Thirty-two years today, and my husband's alone with the bread.
* What's the secret?
  Frank: Bad paperwork.
* What's thirty-two? Is it a metal?
  Frank: Conveyances. I looked it up. So strictly speaking, it's you.
* ...
  Frank: You're right. I shouldn't say it out loud.
- ... 25%
Frank: We met at Bermondsey Market. Four in the morning, with torches.
{ shuffle:
  - Frank: I'd gone for a barometer. I've still not got one.
  - Frank: I had my torch on a barometer. It said "Change". I looked up.
}
... 60%
Frank: Old market law. Anything bought in the dark, the owner could take back.
* You're making that up.
  Frank: Till 1995. A man lost a pair of candlesticks by twenty minutes.
* Who sells in the dark?
  Frank: Burglars. Marvellous on silver.
* ...
  Frank: Why? What did you buy?
- -> kerb

=== kerb ===
Frank: That's him in the window. He's had all the bread. #happy
... 2
Frank: He was with somebody else when I met him. A gentleman in rugs.
* And you pinched him?
  Frank: I'd call it a private sale.
* What about the rug man?
  Frank: Still trading. We don't go down Portobello.
* ...
  Frank: There was no red dot on him. I did look.
- Frank: And it was pitch dark.
... 2
Frank: So I've always been very nice to him. Just in case. #whisper
~ tip(4, "not mentioning it to anyone in rugs")
-> END

=== on_bump ===
Frank: Some wear to the suspension. Otherwise sound.
-> DONE

=== on_stuck ===
Frank: Any advance? #smug
-> DONE

=== lull ===
{ frank_vase: Frank: My sister and I do a fortnight each with that vase. Very civilised. }
-> DONE
