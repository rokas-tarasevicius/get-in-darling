# title: Circle back
# about: A man on a call that nobody has ever explained to him. Do what he says.
# passengers: circle-back
# cast: Man = circle-back
# from: station, bank
# to: street
# when: day, rush
# goal: do savoy 2 Do what he says
# keeps: circle_team

// Bright meeting English to them. A helpless whisper to you. We never hear the other end.
// He does not work there. He clicked on the wrong link. Whatever he says, they write it down.
// He is not doing meeting jokes. He is covering up for a cab, politely, in front of nine people, and it keeps going well.

VAR circle_team = false        // true once you have had him. By the next time he has been promoted

{ circle_team:
  Man: Hi, team. I'm just in a cab. No, no, you go first. #happy
- else:
  Man: Sorry, all. Just jumping in a cab. No, go ahead, I'm all ears. #happy
}
... 2
Man: Mm. Mm-hm. Yeah, no, let's circle back on that.
... savoy 14
{ did("savoy"):
  Man: Great. So we're back where we started. Love that.
- else:
  Man: Great. No, let's keep going in this direction.
}
... 25% 20
{ circle_team: -> make_some_noise | -> park_that }

=== park_that ===
Man: Okay, let's park that.
... stopped 12
{ stopped():
  Man: Perfect. So that's parked.
- else:
  Man: Or we can just drive it forward. Also great.
}
-> happy_to

=== make_some_noise ===
Man: Honestly? I think we need to make some noise about this.
... horn 12
{ did("horn"):
  Man: Thank you. That's exactly the energy. #happy
- else:
  Man: Or we sit with it. Also great.
}
-> happy_to

=== happy_to ===
... 45% 25
Man: Yeah, no. Happy to circle back.
... savoy 14
{ times("savoy") > 0: -> why_round | -> muted }

=== why_round ===
Man: Sorry, driver. Why are we going round again?
* You said circle back.
  ... 2
  { circle_team:
    Man: You're the only person who's ever actioned anything I've said. #happy
  - else:
    Man: Nobody's ever actually done it before. #happy
  }
* It's on the agenda.
  Man: Is there an agenda? Could you send it to me? #scared #whisper
* ...
  Man: No, that's fair. I say it when I don't know what's going on. #whisper
- -> confession

=== muted ===
Man: Driver, I'm on mute. Do you know anything about flow? #whisper
* Traffic flow?
  Man: Is it traffic? #scared #whisper
* What sort of flow?
  Man: I can't ask that. It's been ten weeks. #scared #whisper
* ...
  Man: No. Nor does Marcus, and it's his slide. #whisper
- -> confession

=== confession ===
... 2
{ circle_team: -> head_of_it | -> wrong_link }

=== wrong_link ===
Man: I don't work there. I clicked on the wrong link. #whisper
Man: My own lot had just let me go. This lot said, "Great to have you on board." #whisper #sad
... 3
* What do they do?
  Man: I think it's pipes. There's a lot about flow. It could be feelings. #whisper
* You've got to tell them.
  Man: I did. They said, "Great point." I think it's pipes. #whisper
* ...
  Man: They sent me a mug. I think it's pipes. #whisper
- -> kerb

=== head_of_it ===
Man: They've made me head of it. I've got a team of nine. #whisper
Man: I think one of them's doing what I'm doing. #scared #whisper
* How can you tell?
  Man: I said, "Any questions?" and we both looked at the floor. #whisper
* Head of what?
  Man: It isn't pipes. That's as far as I've got. #whisper
* ...
  Man: He's got a plant behind him. It's the same plant. It's a picture of a plant. #whisper
- -> kerb

=== kerb ===
{ circle_team: -> find_him | -> the_sign }

=== the_sign ===
~ circle_team = true
Man: It's my first time in the building. They want to put a face to the name. #scared
* It says what they do on the door.
  Man: Don't tell me. Let me go in thinking it's pipes.
* Good luck.
  Man: What with? ...Do you know something? #scared
* ...
  Man: I've got a lanyard. It's from a swimming pool.
- ~ tip(5, "taking it forward")
~ gets_out("circle-back")
... 3
Man: Hello, all! Great to be here! #outside #happy
... 3
Man: It's not pipes. #outside #whisper
-> END

=== find_him ===
Man: HR have been on. There's somebody on our calls who doesn't work there. #scared
... 2
Man: They've asked me to find him.
* So hand yourself in.
  Man: I'd have to do my own exit interview. I'd be very fair.
* What did you say?
  Man: What do you think I said?
* ...
  Man: It could be anybody. It could be nine of us.
- ... 2
Man: I said I'd circle back.
~ tip(5, "taking it forward")
-> END

// ---- He does what they do, and the cab does what he says. These are all said brightly, to the call.

=== on_hard_brake ===
Man: No, I'm agreeing. That was me agreeing. #happy
-> DONE

=== on_bump ===
Man: Ooh. That landed.
-> DONE

=== on_crash ===
Man: Sorry, that was this end. #scared
-> DONE

=== on_stuck ===
{ once:
  - Man: Nothing's flowing at this end, either! #happy
    ... 2
    Man: They've all written that down. #scared #whisper
}
-> DONE

=== on_wrong_way ===
Man: I love that we're challenging the direction.
-> DONE

=== lull ===
{ once:
  - Man: Mm. Mm-hm. Mmm. You've got to mix them up, or they ask if you've frozen. #whisper
  - Man: I had my camera off for a month. They said I was a calming presence. #whisper
}
-> DONE
