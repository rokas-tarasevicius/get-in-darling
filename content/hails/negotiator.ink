# title: Negotiator
# about: A police negotiator is talking somebody out, on the phone, from the back of your cab.
# passengers: negotiator
# cast: Man = negotiator
# to: street
# keeps: tilly_out

// We only ever hear his end. The voice does not change for anything: not Tilly, not you, not the end.
// It has to be a real siege until he says "bathroom".

VAR tilly_out = false        // she came out. The next time it is his mum who is in there

{ tilly_out:
  -> mum_in_there
- else:
  -> tilly_in_there
}

=== tilly_in_there ===
Man: Nobody's angry with you, Tilly. Nobody's coming in.
... 3
* Shall I put my foot down?
  Man: Nice and steady, driver. We've got all night.
* Everything all right?
  Man: You're doing really well, driver. Eyes front for me.
* ...
  Man: I'm hearing a lot of quiet, and that's fine.
- Man: You tell me what you need.
... 5
{ shuffle:
  - Man: A pizza. OK. I can get you a pizza.
  - Man: A helicopter. ...I'm going to be honest with you about the helicopter, Tilly.
  - Man: Half a million pounds. OK. And a pizza. Let's start with the pizza.
}
... 2
Man: But I need you to give me something.
... 38% 30
* Shall I call the police?
  Man: I am the police. #whisper
* Is anybody hurt?
  Man: Not yet. #whisper
* ...
  Man: I'm still here, Tilly. I'm not going anywhere.
- Man: There's an old lady the other side of that door. She hasn't got long. #hold
... 4 #hold
Man: Just unlock the bathroom, darling. Your nan's bursting. #hold
... 74% 50
Man: How much did you cut off? #hold
... 4 #hold
Man: Both sides. OK. Well, it'll match Dad's.
-> kerb

=== mum_in_there ===
Man: Nobody's angry with you, Mum. Nobody's coming in.
... 3
* Not Tilly, this time?
  Man: Tilly's got the landing. #whisper
* How long's she been in there?
  Man: Since lunch. She's got a radio and a sherry. She could do a week. #whisper
* ...
  Man: I'm hearing a lot of quiet, Mum. That's not like you.
- Man: Tell me what you need, Mum.
... 5
{ shuffle:
  - Man: 1974. OK. I can't get you 1974.
  - Man: Another sherry. OK. I can get you a sherry.
}
... 48% 40
Man: What leaflet?
... 4
* What's she found?
  Man: It's a home. It's got a minibus. #whisper
* Tell her you want her there.
  ... 2
  Man: The driver says I want you there, Mum. ...No. Well, I'm saying it as well.
* ...
  Man: It came through the door, Mum. Everybody got one.
- ... 3
Man: I was only reading it.
... 82% 50
Man: I'm putting it in the bin, Mum. ...Well, when I get in. You can watch.
-> kerb

=== kerb ===
{ mum_in_there:
  -> terms
- else:
  -> the_bolt
}

=== the_bolt ===
Man: That's me outside, Tilly. I'm on my own. You can see my hands.
... 3
Man: She'll only talk to the driver. Nice and slow. #whisper
* Tilly? Your nan needs a wee.
  ... 3
  Man: She says that's what they all say.
* What d'you want on this pizza?
  ... 3
  Man: Pineapple. I'd have to go upstairs for that.
* ...
  ... 3
  Man: She likes you. You don't go on.
- ... 2
~ sound("a-bathroom-bolt-down-the-phone")
... 2
Man: Good girl. Stand aside. Let Nan through.
... 3 #hold
~ sound("a-bathroom-bolt-down-the-phone")
... 2 #hold
Man: Mum?
... 4 #hold
Man: Nobody's angry with you, Mum. #hold
~ tilly_out = true
~ tip(5, "nice and steady")
-> END

=== terms ===
Man: Who's that talking? Is that Tilly?
... 4
~ sound("a-bathroom-bolt-down-the-phone")
... 2
Man: She's out. That's very good work, Tilly. What did you offer her?
... 4
Man: My room.
... 3
Man: OK. And where do I go?
... 4
Man: The bathroom. OK.
~ tip(5, "nice and steady")
-> END

=== on_hard_brake ===
Man: Let's all take a breath.
-> DONE

=== on_crash ===
Man: That's all right. Nobody's angry with you, driver.
-> DONE

=== on_speeding ===
Man: You don't want to do that, driver. Let's talk about why you want to do that.
-> DONE

=== on_stuck ===
{ once:
  - Man: I'm going to need ten yards from you, driver. Just ten. As a sign of good faith.
  - Man: We've stopped. That's fine. Nobody's rushing anybody. ...That was for the driver.
}
-> DONE
