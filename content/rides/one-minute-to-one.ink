# title: One minute to one
# about: Helen has a cat in a box and an hour that nobody will be able to account for.
# month: 3
# shift: night
# order: 2
# time: 00:59
# passengers: helen
# pickup: thurloe-square
# via: beauchamp-place
# dropoff: coach-station
# minutes: 7
# satnav: And a record of it.

// There is no cat, no sister and no coach. She has rehearsed all of it for ten months except the cat's name,
// so she reads that off the street signs: Thurloe Square, Beauchamp Place and, too late, Elizabeth Street.
// Everything about lemons is true. Thirty pounds a lemon, so the thirty she pays up front is one lemon.
// Nobody ever says where she is going, and nobody asks twice. Do not add it.
// In April a very nice man called Simon has a photograph. Anything we give away about him here has to be this small.
// Only the lady at the bus stop says "love". The driver does not.
// The one behind is another black cab with its light on, looking for a fare. She does not know what the light means, so she says what she sees: a little hat, and nobody in the back.
// At the kerb she says the same three words about you. Nobody points at that.

VAR surname = "brompton"      // this ride only: what the cat is called the second time. It is whichever sign she could see
VAR let_it_by = false         // this ride only: you would sooner let the one behind come past
VAR parked = false            // this ride only: you got there before she had noticed the one behind

Helen: Victoria Coach Station, please, and isn't it blowy! Is that clock right?
Helen: I'll just do my belt. I'm terribly slow at belts.
... 3
{ clock() < 60:
  ... 3
}
{ clock() < 60:
  Helen: Nearly.
  ... 5
}
~ sound("seat-belt-click")
{ clock() > 130:                       // we picked her up late, and missed it
  Helen: There. Gone two. Did you see it go? #happy
- else:
  Helen: There. Two o'clock. Did you see it go? #happy
}
* Where does it go?
  Helen: Nobody knows! Isn't it marvellous?
* That's an hour's money I've lost.
  Helen: Oh, I am sorry. I've been looking forward to it since October.
* ...
  Helen: I know. One feels one ought to say something.
- -> chat

=== chat ===
Helen: It was a builder who thought of it. On a horse. He'd just finished Chelsea.
Helen: He rode past everybody's curtains, and he took it personally.
... 4
Helen: Can I give you this now? There's thirty. It's all tens, I'm afraid.
~ sound("three-tens-being-counted-out")
... 4
-> thurloe

=== thurloe ===
Helen: I'm off to my sister's. And this is Thurloe. He's a cat.
* Evening, Thurloe.
  Helen: He's shy.
* After the square?
  Helen: After the... yes! Goodness, you're quick.
* ...
  Helen: You won't even know he's there.
- ... 8
Helen: She's got a garden, my sister, so he'll be in his element. There's a pond.
* There's no coaches till the morning.
  ... 2
  Helen: I know.
* What time's your coach?
  ... 2
  Helen: Oh. I didn't do that bit.
* ...
  ... 2
  Helen: You're going to tell me there aren't any coaches. I know.
- ... near beauchamp-place 70
-> the_slip

=== the_slip ===
{ near("beauchamp-place") or been_past("beauchamp-place"):
  ~ surname = "beauchamp"
  Helen: Anyway! We'll have a nice sit down, won't we, Beauchamp? #spoken Anyway! We'll have a nice sit down, won't we, Beecham?
- else:
  Helen: Anyway! We'll have a nice sit down, won't we, Brompton?
}
* He was Thurloe a minute ago.
  Helen: He's double-barrelled.
* That's off a street sign.
  Helen: Yes. He's very local.
* ...
  { surname == "beauchamp":
    Helen: Thurloe Beauchamp. It's a family name. #spoken Thurloe Beecham. It's a family name.
  - else:
    Helen: Thurloe Brompton. It's a family name.
  }
- Helen: My sister's done him a cushion, with his name on, and a little—
... 5 #hold
-> the_car

=== the_car ===
{
- stopped() and metres_left() < 80:    // they beat her to the coach station
  ~ parked = true
  Helen: That car's stopped behind us. #whisper
- been_past("beauchamp-place"):
  Helen: That car's been behind us since Beauchamp Place. #whisper #spoken That car's been behind us since Beecham Place.
  ~ goal("lose-tail cab There's been a car behind you since Beauchamp Place")
- else:
  Helen: That car's been behind us since the museum. #whisper
  ~ goal("lose-tail cab There's been a car behind you since the museum")
}
* Hold on to the cat.
  Helen: What? Oh. Yes. #whisper
* I'll let it come past.
  ~ let_it_by = true
  Helen: Yes. No, you're right. That's what a normal person would do. #whisper
* ...
  Helen: Don't look round. No. You can't, can you? You're driving. #whisper
- ... 1
Helen: I'll just be behind the cat. #whisper
~ sound("something-heavy-changing-ends-in-a-box")
{
- parked:
  ... 4
- let_it_by:
  ... pull over 20
- else:
  ... 10
  Helen: You're supposed to go all the way round something. I read about it. #whisper
  ... 16
  { not winning("lose-tail"):
    ... stopped 20
  }
}
{ winning("lose-tail") and not let_it_by and not parked: -> ran_away | -> right_next_to_us }

=== ran_away ===
Helen: Has he gone? #whisper
* There was nobody in the back.
  Helen: What do you mean, nobody? #whisper
* It was one of ours. Light on.
  Helen: One of your what? #whisper
* ...
  Helen: Say something. I've got a cat to think of. #whisper
- ~ sound("another-cab-going-by-the-other-way")
... 3
Helen: That's him! He's coming the other way! With the little hat on! #whisper
... 2 #hold
Helen: There's nobody in the back. #shocked
... 1
{ rough():
  Helen: You drove like that, and he's empty! #laugh
- else:
  Helen: He's not looking for me. He's looking for anybody! #laugh
}
-> still_laughing

=== right_next_to_us ===
~ no_goal("lose-tail")
Helen: He's right next to us. Is he looking? #whisper
* There's nobody in the back.
  Helen: What do you mean, nobody? #whisper
* It's one of ours. Light on.
  Helen: Does he know you? #whisper
* ...
  Helen: I'm going to look. I'm looking. #whisper
- ... 2
Helen: Oh! There's nobody in the back. #shocked
... 1
~ sound("another-cabbie-saying-hello-with-his-horn")
... 1
Helen: He's waving. I'm hiding behind a cat, and he's waving! #laugh
-> still_laughing

=== still_laughing ===
~ sound("still-laughing")
... 7 #hold
-> the_cat

=== the_cat ===
* How's the cat?
  ... 2
  Helen: Quiet.
* You've got him upside down.
  ... 2
  Helen: He doesn't like to make a fuss.
* ... #10s
  Helen: You and the cat would get on.
- ... 4
Helen: I did practise. Round the loft, with two bags of sugar in here. #hold
Helen: I wanted to walk like a person with a cat.
... 4
~ sound("a-cat-carrier-being-opened")
... 2
Helen: Two passports. One of them isn't mine. #hold
Helen: That's his hard drive. He'll miss that first. #hold
... 4
Helen: The rest is lemons.
* Lemons?
  Helen: You've got one in your pocket.
* How many lemons?
  Helen: Three thousand, one hundred and eighty pounds.
* ...
  Helen: You were very good about the cat. I'll do you the lemons.
- Helen: You buy a lemon, and you ask for thirty pounds cashback. On the statement it only says the shop.
... 2
Helen: Ten months. I've bought a lot of single lemons.
... 3
-> everybody_loves_simon

=== everybody_loves_simon ===
Helen: He's had it on everything since June. He tells people I've got into cooking.
Helen: He tells it terribly well. Everybody loves Simon.
* I've never met him.
  Helen: You'd like him. He's marvellous with drivers.
* Do you?
  ... 2
  Helen: I've got his passport.
* ...
  Helen: That's where people generally say, "Oh, he's lovely."
- ... 10
Helen: There's no pond, either.
... 8
-> one_o_clock_twice

=== one_o_clock_twice ===
Helen: When the clocks went back, in October, we had one o'clock twice.
... 3 #hold
Helen: I'd only just got through the first one. #hold
... 8 #hold
Helen: My feet are freezing. I've got boots. He'd have noticed boots.
... 8 #hold
-> bus_stop

=== bus_stop ===
Helen: There was a lady at my bus stop. Navy coat, big handbag. #hold
Helen: She looked at my wrist, and then she looked at the timetable. #hold
... 3 #hold
Helen: "Get a cab, love," she said. "They don't write it down." #hold
... 2 #hold
Helen: And she gave me a mint.
... 3
-> after_the_mint

=== after_the_mint ===
... near elizabeth-street 60
{ near("elizabeth-street"):
  Helen: Elizabeth Street. I never thought of a girl.
}
-> arriving

=== arriving ===
Helen: Just here. By the doors.
-> kerb

=== kerb ===
{ gives_up: Helen: Where's this? No, don't tell me. #happy | Helen: Locked. Nobody about. Oh, that's perfect. #happy }
{ smooth(): Helen: And the cat never woke up once. | Helen: The cat would sooner have walked. He won't say. }
* So where are you off to?
  Helen: Victoria Coach Station.
  ... 2
  Helen: That's what I said, wasn't it?
* Do you want a receipt?
  Helen: No. Thank you. #laugh
  Helen: I had to eat one once. In the car park.
* You going to be all right?
  Helen: I'm starving. Isn't that funny? I'm absolutely starving. #happy
* ... #10s
  Helen: You're very good at that.
- ... 3
{ gives_up: Helen: He'll try the coach station first. He'll want to know what time I left. | Helen: He'll come here first. He'll want to know what time I left. }
... 3
Helen: There isn't one. #hold
... 4
Helen: And he can't do the oven clock. He'll be an hour out till October. #happy
{
- smooth():
  ~ tip(10, "he slept right through")
- else:
  ~ tip(10, "one lemon")
}
~ gets_out("helen")
~ sound("cab-door-shuts")
... 3
Helen: Would you go first? Then you haven't seen which way. #outside
* Night, Thurloe.
  Helen: Who? #outside
* [Put your light on.]
  ~ sound("taxi-light-clicking-on")
  Helen: There. There's nobody in the back. #outside
* ... #12s
  Helen: Shoo. #outside
- ... 2
~ sound("plimsolls-going-the-other-way")
~ leaves("one lemon")
... 4
-> END

// ---- When the drive butts in. The carrier has a hard drive in it, and it slides.
// From October to the mint nothing does except a crash. Leave her that.

=== on_bump ===
{ thurloe and (not one_o_clock_twice or after_the_mint):
  ~ sound("something-sliding-about-in-a-cat-carrier")
  { the_cat:
    { once:
      - Helen: Mind the cat! Sorry. Habit.
    }
  - else:
    { once:
      - Helen: That's his bowl.
      - Helen: He's big-boned.
    }
  }
}
-> DONE

=== on_hard_corner ===
{ the_car and not the_cat:
  { once:
    - Helen: He's changed ends. #whisper
  }
}
-> DONE

=== on_hard_brake ===
{ not one_o_clock_twice:
  { once:
    - Helen: Sorry! Sorry. Was that me?
    - Helen: Sorry. I'll sit still.
  }
}
-> DONE

=== on_crash ===
{ once:
  - Helen: Don't get out. Please don't get out. You can have a tenner. Have two. #scared
}
-> DONE

=== on_speeding ===
{ not one_o_clock_twice:
  { once:
    - Helen: Did that take our picture? #scared
  }
}
-> DONE

=== on_red_light ===
{ not one_o_clock_twice:
  { once:
    - Helen: That was red! And nothing happened! #happy
  }
}
-> DONE

=== on_savoy ===
{
- one_o_clock_twice:
  -> DONE
- the_car and not the_cat:
  { once:
    - Helen: He won't have been expecting that! #happy
  }
- else:
  { once:
    - Helen: We're not going back, are we? #scared
  }
}
-> DONE

=== on_stuck ===
{ once:
  - Helen: Why have we stopped? Is it a light? It's just a light. #scared
}
-> DONE

=== on_lost ===
{
- the_cat:
  { once:
    - Helen: Are we lost? Could we stay lost for a minute?
  }
- else:
  { once:
    - Helen: This isn't the way. Is it? You'd say, wouldn't you? #scared
  }
}
-> DONE

=== on_smooth ===
{ the_cat and not one_o_clock_twice:
  { once:
    - Helen: You don't sigh at the lights. I keep waiting for it.
  }
}
-> DONE

=== resume ===
{ not the_car:
  { once:
    - Helen: It's gone. I had it all in order.
  }
}
-> DONE

=== lull ===
{
- after_the_mint:
  { once:
    - Helen: I've run out. What do people usually talk about?
  }
- one_o_clock_twice:
  -> DONE
- the_cat:
  { once:
    - Helen: Next door have got a real one. I watched how they hold him.
    - Helen: I'd give you the five stars. Only then it's in writing.
  }
- thurloe and not the_slip:
  { once:
    - Helen: I won't let him out, if that's all right. He'd only want to drive.
    - Helen: He never got one, you know, the builder. He died the year before they brought it in.
  }
}
-> DONE

=== gives_up ===
Helen: Would you stop? Anywhere. I'm not fussy, it turns out.
-> DONE
