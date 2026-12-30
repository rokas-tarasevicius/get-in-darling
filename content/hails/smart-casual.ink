# title: Smart casual
# about: The man on the door does not like Toby's shoes. Toby has been looking at yours.
# passengers: toby
# to: club
# when: night
# keeps: toby_shirt

VAR toby_shirt = false     // true while he has your shirt: lent in smart-casual, returned in party-of-two
VAR went_in = "socks"      // this ride only: "shoes", "name" or "socks", what he tried on the doorman

Toby: Sorry. What size are you?
* Size of what?
  Toby: Feet. Sorry. I should have opened with feet.
* Nine. Why?
  Toby: I'm an eleven. That's fine. I'll think small.
* ...
  Toby: Your feet. Sorry. That's worse, isn't it?
- ... 3
Toby: The doorman took one look at my shoes. He said, "Oh, mate."
... 25%
Toby: I asked his name. He said, "Goodluck." I said, "Thanks."
... 45%
Toby: It's my birthday. They're all in there. They say it's going really well.
* Happy birthday.
  Toby: Thanks. They've done the singing. I joined in from the pavement.
* They went in without you?
  Toby: Well, they had the shoes.
* ...
  Toby: It's fine. My face is on the cake, so I'm sort of in.
- ... 65%
-> only_chicken

=== only_chicken ===
Toby: I tried to buy some shoes. There's only chicken open.
* I need mine for the pedals.
  Toby: Of course. Only while we're moving, though?
* Mine are orthopaedic.
  Toby: That's medical. He'd have to let me in. #happy
* ...
  Toby: You have a think. I'll look out of the window.
- -> kerb

=== kerb ===
Toby: That's Goodluck, on the door.
* [Hand him your shoes.]
  ~ went_in = "shoes"
  Toby: They're still warm. Thank you. #happy
* Good luck.
  ~ went_in = "name"
  Toby: You know him? I'll say you sent me! #happy
* ...
  Toby: I'll go in my socks. It shows willing.
- ~ gets_out("toby")
~ sound("a-club-door-opening-and-shutting")
... 6
{
- went_in == "shoes":
  Toby: He says they're lovely shoes. #outside
- went_in == "name":
  Toby: He's never heard of you. But he'll let the shoes go. #outside
- else:
  Toby: He doesn't mind the socks. #outside
}
... 2
Toby: It's the shirt. #outside
... 3
Toby: Sorry. What size are you? #outside #again
~ toby_shirt = true
~ tip(5, "the shirt off your back")
{ went_in == "shoes":
  ~ leaves("a stripy polo shirt and some size eleven trainers")
- else:
  ~ leaves("a stripy polo shirt, still warm")
}
-> END

// He has only as good as asked. The next time the cab stands still, he notices.
=== on_stop ===
{ only_chicken: Toby: You're not using them now, look. #whisper }
-> DONE

=== on_stuck ===
{ only_chicken:
  { once:
    - Toby: I could just see if they fit. While we're stopped. #whisper
    - Toby: No, you're right. You might need to brake.
  }
- else:
  { once:
    - Toby: It's all right. It's warmer than the pavement.
    - Toby: They said they'd save me a seat. It's got the coats on.
  }
}
-> DONE
