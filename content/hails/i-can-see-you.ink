# title: You do know I can see you?
# about: Two men with a babysitter for two hours, and a driver with a mirror.
# passengers: hand-holder-one, hand-holder-two
# cast: Top = hand-holder-one, Other = hand-holder-two
# from: club, restaurant
# to: street
# when: feb, day
# weight: 3
# once: yes

// This is where the driver learns the mirror goes up. It matters a great deal on the last night, so it is a joke here.
// They have a baby. Neither of them has had a night's sleep since October. Nobody says "baby": the nappy cream does it.
// At the kerb the last two lines are said by two men who are fast asleep. Leave the silence in front of them alone.

VAR mirror_went = false        // this fare only: you tipped it up when they asked

~ sound("kissing-and-a-coat-button-coming-off")
... 3
* You do know I can see you?
  Top: Yeah.
  ... 2
  Top: Oh, God. Sorry. #shocked
* Where to, gents?
  Other: Home! Hello! Sorry! Home, please! #happy
* ...
  Top: Has it gone quiet? #whisper
  Other: There's a driver, babe. #whisper
- Other: We've got his mum for two hours. We were meant to be having a meal.
Top: We had some bread.
... 2
Other: It's only your eyes. They're very big in that mirror. Does it go up? #happy
... mirror-up 12
{ did("mirror-up"):
  ~ mirror_went = true
  Other: Cheers, mate. Now we're only a noise. #happy
- else:
  Other: No, you're all right. We normally get watched through bars.
}
... 25%
Top: What's that on your neck? #whisper
Other: Nappy cream. #whisper
... 2
Top: Leave it on. #whisper
... 40%
-> nothing_to_see

=== nothing_to_see ===
~ sound("one-man-snoring")
... 5
~ sound("two-men-snoring")
... 75% 50
-> kerb

=== kerb ===
... 2
* We're here, gents.
  Top: I'm up! I'll go! You did the last one! #shocked
* [Cough.]
  Other: Is that her? Is that her chest? #scared
* ... #8s
  Other: Whose turn is it? #asleep
- ... 3
Top: Did we—
Other: No.
... 2
Other: We've still got forty minutes. Can we stop here? Leave the meter on. #whisper
~ tip(8, "forty minutes with nobody crying")
{ mirror_went:
  Top: You can have your mirror back. We're decent. #tired
}
~ sound("two-men-snoring")
... 5
Top: Was it nice, though? #asleep
... 2
Other: It was amazing. #asleep
-> END

=== on_hard_brake ===
{ nothing_to_see:
  Other: Shh, shh, shh. Daddy's here. #asleep
- else:
  Top: That was my lip. #shocked
}
-> DONE

=== on_bump ===
{ nothing_to_see:
  Top: She's off. Don't stop. Keep going round. #asleep
}
-> DONE

=== lull ===
{
- nothing_to_see:
  { once:
    - Other: The wheels on the bus. Go round. And round. #asleep
  }
- else:
  { once:
    - Other: Do I smell of milk? #whisper
      Top: Everything smells of milk. #whisper
  }
}
-> DONE

=== on_stuck ===
{
- nothing_to_see:
  { once:
    - Top: Why's it stopped? She'll wake up. #asleep
  }
- else:
  { once:
    - Other: Are we home? #whisper
      Top: No. Don't look. It's only a road. #whisper
  }
}
-> DONE
