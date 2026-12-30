# title: This isn't my stop
# about: He is not being funny. He would like that understood.
# passengers: red-trousers
# cast: Man = red-trousers
# from: restaurant, club
# to: station
# when: night, rain
# keeps: red_trousers_out, red_trousers_met

// Warm, confiding, all reason. He never gets to the end of the sentence, and nobody ever finds out which people.
// He is wet through because he was choosing. Nobody points that out.
// If you keep him he tips twenty pounds, and that is the worse of the two endings.
// What goes politely round the puddle is another cabbie. He would know that face anywhere.

VAR red_trousers_out = false   // true once you have put him out in the rain, in this month or another
VAR red_trousers_met = false   // true once you have had him in the cab at all. The next time he does not know you from Adam
VAR out_now = false            // this ride only: you have just done it
VAR got_there = false          // this ride only: you did it at the very place he was going

{ red_trousers_met or red_trousers_out: -> cant_tell_you_apart | -> through_the_window }

=== through_the_window ===
Man: I let four of you go by first. One likes a look through the window.
* What are you looking for?
  Man: Oh, one just knows.
* You're soaked.
  Man: To the skin. It's the principle of the thing.
* ...
  Man: You don't say much. That's rare, in one of you.
- ... 2
Man: I asked my last driver where he was from. He said, "Barnes."
Man: I said, "No, where are you from?" He said, "Barnes Bridge."
... 35% 35
{ shuffle:
  - Man: I rang the wireless about it. They let me get as far as "Good morning".
  - Man: My daughter made me do a course. On the computer. I got nine per cent. #smug
  - Man: The golf club's put up a sign about it. It's got my name on it. #smug
}
... 55% 45
Man: Now, I'm not being funny.
* No. You're not.
  Man: Exactly. I'm being reasonable.
* Here we go.
  Man: You'll agree with me. You've got that sort of neck.
* ...
  Man: I said it at dinner. You could have heard a pin drop. They were all agreeing with me.
- -> you_people

=== cant_tell_you_apart ===
Man: Have I had you before? One can't tell you apart.
* You're hard to forget.
  Man: How very kind. #happy
* Never seen you in my life.
  Man: That's what the last one said.
* ...
  Man: You wouldn't say, of course. None of you would.
- ... 2
Man: One of you put me out, you know. In a puddle. Halfway through a word.
Man: I rang up to complain. They said, "Can you describe the driver?" #hold
... 2 #hold
Man: So I did. They put the phone down. #shocked
... 35% 35
Man: Where are you from? And don't say Barnes.
* Barnes.
  Man: It must be absolutely packed.
* Where are you from?
  Man: Me? I'm not from anywhere. I'm from here.
* ...
  Man: There, you see. And one asked so nicely.
- ... 60% 45
-> you_people

=== you_people ===
Man: I'm not being funny, but you people— #hold
* [Pull over.]
  -> pulling_over
* Which people?
  Man: Oh, not you. Don't be like that. You're one of the good ones.
* ...
  Man: No, hear me out.
- ... 5
Man: All I've ever said is, you people—
* [Pull over.]
  -> pulling_over
* ...
  Man: You see? You know what I'm going to say.
- -> kerb

=== pulling_over ===
~ out_now = true
~ red_trousers_out = true
~ got_there = progress() > 95
{ not got_there:
  ~ reroute("here")
  Man: Why are we slowing down?
}
-> kerb

=== kerb ===
~ red_trousers_met = true
{ out_now: -> not_his_stop | -> one_of_the_good_ones }

=== not_his_stop ===
{ got_there:
  Man: I was getting out here anyway.
- else:
  Man: This isn't my stop.
}
* { not got_there } It is now.
  { cant_tell_you_apart:
    Man: Why is it always a puddle? #shocked
  - else:
    Man: But it's a puddle! #shocked
  }
* { got_there } Not like this, you weren't.
  Man: I hadn't even got to it! #shocked
* [Unlock the door.]
  Man: So one can't say anything now.
* ...
  Man: I hadn't even said it yet! #shocked
- ~ no_charge("worth every penny")
~ gets_out("red-trousers")
~ sound("very-good-shoes-going-into-a-puddle")
... 4
~ sound("another-taxi-going-politely-round-a-puddle")
... 2
{ cant_tell_you_apart: -> same_chap | -> breeding }

=== breeding ===
Man: Did you see that? Slowed right down. Not a drop on me. #outside #happy
Man: That's breeding. Where's he from, d'you suppose? #outside
* Barnes.
  ... 2
  Man: They all say that. #outside
* He's one of us people.
  ... 2
  Man: Nonsense. One can always tell. #outside #happy
* ...
  Man: No. You won't tell me either. #outside
- -> END

=== same_chap ===
Man: There he is! Same chap! Slowed right down for me again! #outside #happy
... 2
Man: I'd know that face anywhere. #outside
-> END

=== one_of_the_good_ones ===
Man: There's twenty for you. You're not like the rest of you.
* [Take it.]
  ~ tip(20, "not being like the rest of you")
  Man: You see? One only has to be civil. #happy
* [Hand it back.]
  Man: Good Lord. And they say you're only after the money. #happy
* ...
  ~ tip(20, "not being like the rest of you")
  Man: Not a word. If only they were all like you. #happy
- -> END

=== on_hard_brake ===
Man: Steady on. Is that how they do it where you're from?
-> DONE

=== on_near_miss ===
Man: Did you see who was driving? No. One never does.
-> DONE

=== on_stuck ===
{ once:
  - Man: Look at them all. Where are they all going?
  - Man: I've got a house here. I don't know what their excuse is.
}
-> DONE

=== lull ===
{ once:
  - Man: I've nothing against anybody. I've told them so.
  - Man: I asked the waiter where the fish was from. "Grimsby," he said. You see? Straight out with it.
}
-> DONE
