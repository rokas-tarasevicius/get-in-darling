# title: We can't ask
# about: Four people in suits are late for a speed awareness course, and cannot possibly ask you to hurry.
# passengers: speed-course
# cast: Woman = speed-course
# from: station
# to: street
# when: day, rush
# goal: arrive-by 10 We can't ask
# keeps: speed_course

// She does all the talking. The three men cough. Everything she says could be read out at an inquiry.
// You are meant to think they have been sent on it. Every line has to be true both ways.

VAR speed_course = "never"  // "met" once you have driven them. "booked" if a camera saw you, and so did they
VAR sped = false            // this ride only: a camera went off, and all four of them did not see it

{ speed_course == "never": -> nine_minutes | -> same_again }

=== nine_minutes ===
Woman: We're rather late. We can't ask you to do anything about it.
~ sound("three-men-looking-at-their-watches")
* I can put my foot down.
  Woman: We didn't hear that.
* Late for what?
  Woman: A course. #scared
* ...
  Woman: Thank you. That's all we can ask.
- ... 1
Woman: It starts in nine minutes. I'm only telling you the time.
... 26% 25
* What's the course?
  ~ sound("three-men-coughing")
  ... 2
  Woman: Speed awareness.
* You've got your badges on back to front.
  ~ sound("three-men-coughing")
  ... 2
  Woman: Yes. It's speed awareness.
* ...
  Woman: You haven't asked. It's speed awareness. #whisper
- ... 2
Woman: We can't ask you to. That's all I'm saying. We can't ask.
-> my_colleague

=== same_again ===
{ speed_course == "booked":
  Woman: Oh, good, it's you. You did so well on the Thursday.
- else:
  Woman: Oh, good, it's you. We can't say why that's good.
}
* How long have we got?
  Woman: Nine minutes. It's always nine minutes.
* You could set off earlier.
  Woman: We've all got a certificate that says so.
* ...
  Woman: You're smiling. We can't smile back.
- ... 26% 25
Woman: We held a meeting about setting off earlier.
... 2 #hold
Woman: It overran.
-> my_colleague

=== my_colleague ===
... 50% 30
{ shuffle:
  - Woman: My colleague's just remarking that the bus lane's empty. He's not suggesting anything. He likes them.
  - Woman: My colleague says that was amber. He says it was a very long amber.
  - Woman: My colleague's admiring your accelerator. He'd just like it noted that you've got one.
}
* What happens if you're late?
  { speed_course == "never":
    Woman: The doors are locked on the dot. There was a man last week with a note from his wife.
  - else:
    Woman: Twenty-four people go home cross. By car.
  }
* How fast were you going?
  Woman: Today? Nothing like fast enough. I didn't say that.
* ...
  ~ sound("three-men-looking-at-their-watches")
  Woman: They're only looking. They're allowed to look.
- ... 78% 40
Woman: My colleague says two minutes. He's not saying it in any particular way.
-> kerb

=== kerb ===
Woman: Oh, God, look at them. Twenty-four of them, on the pavement.
{ speed_course == "never": -> the_key | -> the_other_jacket }

=== the_key ===
* They've locked you out.
  Woman: They can't. I've got the key.
* Who are they waiting for?
  Woman: I've got the key.
* ...
  Woman: It's locked. I know it's locked. I've got the key.
- ~ sound("four-name-badges-being-turned-the-right-way-round")
... 2
~ gets_out("speed-course")
Woman: So sorry, everybody! Twenty the whole way! #outside #shout
... 2
~ speed_course = "met"
{
- sped or did("speeding"):
  ~ speed_course = "booked"
  ~ tip(9, "we can't say")
  ~ leaves("a letter about Thursday week")
  Woman: That was wonderful, by the way. We've a space on Thursday week. #outside #whisper
- late():
  ~ tip(2, "nobody asked you to")
  Woman: It's all right. Slide one. "It is always better to arrive late." #outside
- else:
  ~ tip(5, "we didn't ask")
  Woman: Slide one. "Always set off in good time." #outside
  ~ sound("three-men-coughing")
  ... 2
  Woman: We can't thank you. That's all I'm saying. #outside
}
-> END

=== the_other_jacket ===
* Go on, then. Let them in.
  Woman: Yes. Yes. Hang on.
* You've got the key, haven't you?
  Woman: Of course we've got the key.
* ...
  Woman: Don't look at me. I'm looking.
- ~ sound("four-people-patting-their-pockets")
... 3
Woman: It's in my other jacket.
... 2
Woman: That's in Croydon. #whisper
~ sound("three-men-looking-at-their-watches")
... 3 #hold
~ tip(5, "we can't ask")
Woman: We can't ask. #whisper
-> END

=== on_speeding ===
~ sped = true
{ once:
  - ~ sound("three-men-breathing-in")
    ... 1
    Woman: We didn't see that. All four of us didn't see it. #happy
  - Woman: Nor that.
}
-> DONE

=== on_red_light ===
Woman: That's a different course.
-> DONE

=== on_hard_brake ===
Woman: Thinking distance, six metres. I do it in the bath.
-> DONE

=== on_stuck ===
Woman: There's a film about this. It ends with him being patient. #tired
-> DONE

=== lull ===
{ once:
  - Woman: It's a good course. There's a biscuit at half time.
  - Woman: It's twenty along here. That's not a criticism. You're lovely at twenty. #sad
}
-> DONE
