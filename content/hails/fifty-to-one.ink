# title: Fifty to one
# about: Stan has a bet on that he will be on time for a funeral. The other man is in the hearse.
# passengers: stan
# to: street
# when: day

Stan: Quick as you can. There's five hundred quid on this.
* What's running?
  Stan: Me.
* I'll do my best.
  Stan: I've heard that about horses.
* ...
  Stan: That's all right. It's the quiet ones that come in.
- ... 18% 20
-> lens_bet

=== lens_bet ===
Stan: It's Len's funeral. He bet me I'd be late for it.
* He bet you?
  Stan: Tenner, at fifty to one. 1991. I've got the slip here.
* Sorry about Len.
  Stan: Don't be. He got fifty to one.
* ...
  Stan: Fifty to one, I gave him. I always gave him silly prices.
- ... 45% 45
Stan: Thirty years he came in my shop. He never won once.
{ shuffle:
  - Stan: He backed a dog at Catford that stopped to say hello to him.
  - Stan: He's left me three thousand little pens. I did wonder.
}
... 75% 50
// Never shuffle this one away: it is what he is about to do again.
Stan: We rigged the Christmas raffle for him. He lost the ticket.
-> kerb

=== kerb ===
{ on_late: -> without_him }                // you have already heard who was winning
Stan: They've not left yet. We've done it.
... 2
Stan: So I've won. #sad
* Better go in, then.
  Stan: In a minute.
* We could just sit here a bit.
  Stan: Could we?
* ...
  Stan: Leave the meter on.
- ... 6 #hold
~ sound("a-hearse-pulling-away")
... 3
Stan: Oh dear. I'm late.
~ tip(10, "sitting still")
-> hear_the_end

=== without_him ===
Stan: They've gone. They've gone without me.
... 3
Stan: He's won. The jammy bastard. #laugh #clean He's won. The jammy so-and-so.
~ tip(10, "being late")
-> hear_the_end

=== hear_the_end ===
... 2
Stan: I'll never hear the end of it. #laugh #cry
~ leaves("a betting slip from 1991, marked paid")
-> END

=== on_late ===
{ once:
  - Stan: Len's got his nose in front.
  - Stan: He's pulling away. He won't know what to do with himself.
}
-> DONE

=== on_stuck ===
{ lens_bet: Stan: This is him, this is. He's got hold of the lights. }
-> DONE
