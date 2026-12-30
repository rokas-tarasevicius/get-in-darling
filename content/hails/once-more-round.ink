# title: Once more round
# about: He left her a nineteen-minute message last night and cannot remember any of it. She has asked him to come round.
# passengers: chair-man
# cast: Man = chair-man
# from: street
# to: street
# when: may, jun, jul, aug
# once: yes

// Her text says "come round", and round is where he has been, all evening. Nobody points it out.
// He will not look at the pavement, so the driver has to look for him.
// The last voice is his own, off her phone, last night, extremely happy.

VAR message = false           // this ride only: we know what he left on her phone

Man: I was just there. Could you take me back?
* Did you forget something?
  Man: I did. I forgot to get out.
* Nice flowers.
  Man: They were taller when I got here.
* ...
  Man: I got as far as the door handle.
- Man: The last fella took me round her square five times. Then he'd to go and charge.
... 22% 30
Man: I left her a message last night, after a christening. It's nineteen minutes long. #scared
~ message = true
* Saying what?
  Man: I've no idea. There's singing in it. My throat's at me.
* Nineteen?
  Man: It cut me off. I'd say I'd more.
* ...
  Man: That's what I got back. Nothing. The whole night.
- ... 45% 35
Man: Then today, a text. "I think you'd better come round."
... 2
Man: So I've been round.
... 74% 50
* What do you hope you said?
  Man: All of it. Only shorter.
* Can't you just ask her?
  Man: I did. She said, "It was very thorough." #scared
* ...
  Man: You think I've said it. So do I.
- -> kerb

=== kerb ===
Man: Once more round. #whisper
... 1
~ sound("a-kitchen-chair-being-put-down-on-a-pavement")
... 3
Man: What was that? I'm not looking. #scared
* She's brought a chair out.
  Man: Is it for me? #scared
  ... 1
  Man: She's sat in it.
* Have a look.
  Man: She's brought a chair out. She's sat in it. #shocked
* ...
  Man: That's a kitchen chair. She's settling in. #scared
- ... 2
Man: And your elbows. Nobody's ever said it to you about your elbows— #phone #outside #drunk
Man: That's me! She's got me on the speaker! #scared
~ tip(4, "going round")
~ leaves("one sunflower, looking the other way")
~ gets_out("chair-man")
~ sound("cab-door-flung-open")
Man: Turn it off! I'm here! I'll say it myself! #outside #shout
... 2 #hold
Man: Anyway. That's not why I'm ringing. #phone #outside #drunk #hold
-> END

=== on_savoy ===
Man: That was a small one. Does that count?
-> DONE

=== on_hard_brake ===
Man: Are we there? Don't tell me. #scared
-> DONE

=== on_stuck ===
{ message: Man: She'll have got to the singing by now. }
-> DONE

=== on_lost ===
Man: You're grand. Take your time.
-> DONE

=== lull ===
{ once:
  - Man: The girl in the flower shop said, "What's the occasion?" I said, "I'd need to hear it back."
  - Man: I asked her for something between "sorry" and "marry me". She said, "That's sunflowers."
  - Man: Is there a square on the way? I'd do another square.
}
-> DONE
