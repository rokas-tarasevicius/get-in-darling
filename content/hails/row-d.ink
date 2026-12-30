# title: Row D
# about: The new manager wants to sell the seat Maureen keeps back for the theatre ghost. She is not telling him why he can't.
# passengers: jean
# cast: Maureen = jean
# to: station, street, pub
# from: theatre
# when: night
# weight: 2

VAR maureen_crumble = false      // from ten-past-eight: they got as far as pudding

Maureen: The new manager wants to sell the ghost's seat. #angry
* What ghost?
  Maureen: Ours. D fourteen, on the aisle. He likes to get his legs out.
* How much?
  Maureen: Hundred and ninety-five. Plus booking fee.
* ...
  Maureen: I did that. He took it as a yes.
- ... 25%
Maureen: Thirty years I've kept that seat. I've put a duke behind a pillar.
{ shuffle:
  - Maureen: The manager's from an airline. He asked would the ghost pay for legroom.
  - Maureen: Never rustles, our ghost. And he's behind the tall lad in row C.
}
* You've seen him, have you?
  Maureen: Not on a Monday. Nobody comes on a Monday.
* What did he die of?
  Maureen: Chekhov. Second half.
* ...
  Maureen: I get that look through glass all day. It's usually the prices.
- ... 70%
Maureen: So I said, the last man to sell it died within the year.
... 1 #hold
Maureen: He was ninety-one. I left that out.
-> kerb

=== kerb ===
Maureen: There's no ghost. I made him up in 1996.
... 2
{ raining():
  Maureen: There's always somebody stood out in the wet, looking at the photos.
- else:
  Maureen: There's always somebody stood outside, looking at the photos.
}
Maureen: So I knock on the glass.
* Who had it tonight?
  Maureen: Lad off the bins. Cried at the overture.
  Maureen: Best ghost we've ever had. #happy
* You'll get the sack.
  Maureen: Then they will have a ghost. #smug
* ...
  ~ leaves("one ticket for D14, made out to The Ghost")
  Maureen: You free Wednesday? You've got the quiet for it.
- -> END

=== on_savoy ===
Maureen: Ooh, a revolve. Ours stuck once, with six nuns on it. #happy
-> DONE

=== lull ===
{ once:
  - { maureen_crumble: Maureen: We had the crumble. No knife. And he still sat right forward. #happy | Maureen: I knit these scarves in the matinees. Half of London's got one. }
}
-> DONE

=== on_stuck ===
{ once:
  - Maureen: Thirty years I've told people it's about to start. It's about to start.
  - Maureen: It's like the interval, this. Only without the queue for the ladies.
}
-> DONE
