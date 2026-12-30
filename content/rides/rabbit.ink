# title: Rabbit
# about: Anil got off a bus with his bag, his coat and his phone. It is eighty yards ahead with Rabbit on the back seat, and it is nearly bedtime.
# month: 8
# shift: night
# order: 2
# time: 20:20
# passengers: anil
# pickup: prince-consort-road
# dropoff: sloane-square
# minutes: 7
# goal: follow bus-360 Follow that rabbit
# satnav: Recalculating. Recalculating. Recalculating.

// He talks about Rabbit exactly as he would about a patient. He never thinks it is funny. Sol does, and is not allowed to say so.
// Every time she puts him on hold it is to laugh. He never works that out, and nobody tells him but you.
// Rabbit was at work with him to have his ear sewn on. That is why he was on the bus, and why she wants to know if he can hear.
// Granny is asleep. Anoushka did her blanket. She is four, and she has been looking after everybody.
// Clue other rides lean on: Sol's voice, and "Nobody's ever asked. There's a vending machine."
// The bus in front has stops and red lights of its own, so nobody says that it has stopped. The man who was thinking about crossing was before we got in.
// Nobody has asked the driver of the bus his name. It is Wayne because Anil says so.

VAR thinks_its_wayne = false     // this ride only: you said nothing, so as far as she knows you are Wayne

Anil: Follow that bus! No. That one. The one with the ears. #shout
* What ears?
  Anil: Back window, on the left. Two. Grey.
* It's a bus.
  Anil: I know that. I've just got off it.
* ...
  Anil: Thank you. Nothing sudden. He's just had surgery.
- ... 1
Anil: Rabbit. Four years old. In for an ear. It went very well.
Anil: Left on a back seat at eighteen minutes past eight, by a responsible adult.
... 1
Anil: He's stable. He's sitting up.
... 2
Anil: I got my bag, my coat and my phone. I said thank you to the driver.
... 1
Anil: I said thank you to the driver! #angry
... 3
{ winning("follow"):
  Anil: There! THERE! #shout
- else:
  Anil: Where's he gone? There! THERE! #shout
}
Anil: I'm standing on your seat. I do apologise.
-> bedtime

=== bedtime ===
... 2
Anil: I'm in A&E. I've had two stabbings today. I had a yoghurt in between.
* And this is what's got you going?
  Anil: I know what to do with a stabbing.
* You took a rabbit to work?
  Anil: He was on the list. He had a sticker.
* ...
  Anil: They were fine. They'll be fine. This is bedtime.
- Anil: My daughter's four. Bed's half past eight. She won't go down without him.
... 3
Anil: I had him, outside the Albert Hall. There was a man thinking about crossing the road.
... 1
Anil: The driver let him think. #hold
... 2 #hold
Anil: I'd got my hand on the door! And he decided against it. #angry
... 4
-> the_help_line

=== the_help_line ===
Anil: There's a number on the bus stop. I'm ringing the number.
~ sound("a-phone-ringing-a-long-way-off")
... 3
Sol: This is Sol, on the night line. How can I help you tonight? #phone
Anil: I've left somebody on your 360. Right at the back.
Sol: I'm looking at it now, sir. He has a window seat. #phone
Anil: He's a rabbit.
... 2 #hold
Sol: May I put you on hold, sir? #phone #hold
~ sound_on("hold-music-on-a-very-small-speaker")
... 3 #hold
Anil: She's gone to get somebody senior. #hold
... 3 #hold
~ sound_off("hold-music-on-a-very-small-speaker")
Sol: Thank you for waiting, sir. Is the passenger in any distress? #phone #hold
Anil: He's always looked like that. #hold
... 1 #hold
Sol: One moment, sir. #phone
~ sound_on("hold-music-on-a-very-small-speaker")
* I think she's laughing.
  Anil: What at?
* Must be a busy night.
  Anil: Bank holiday. It's the same with us. It's all barbecues.
* ...
  Anil: They never tell the family anything. #angry
- ... 2
~ sound_off("hold-music-on-a-very-small-speaker")
Sol: The driver will wait for you at Sloane Square, sir. He says there's no hurry. #phone
Anil: You're short of breath. Are you all right? Can you tell me where you are?
... 3 #hold
Sol: Nobody's ever asked. #phone #hold
... 2 #hold
Sol: There's a vending machine. #phone
Anil: Is there anything left in it?
Sol: Only the soup, sir. #phone
Anil: It's always the soup.
~ sound("phone-hang-up")
-> he_wont_look

=== he_wont_look ===
{ gives_up: -> arriving }
{ not winning("follow"):                // a red light is no way to lose a rabbit. If he really has gone, he goes again in seven seconds
  ~ no_goal("follow")
  ~ goal("follow bus-360 Follow that rabbit")
  Anil: One ear. Right down there. I can see one ear.
- else:
  Anil: I can see him. I can see the back of his head.
}
... 3 #hold
Anil: He won't look at me. #sad
* He'll be looking out for his stop.
  Anil: You don't know him.
* [Wave at him.]
  Anil: Don't. He's embarrassed enough.
* ...
  Anil: No. I wouldn't look at me.
- ... 5
-> five

=== five ===
{ gives_up: -> arriving }
Anil: I ought to tell you something. That isn't Rabbit. #hold
* Does he know?
  ... 2
  Anil: I've never told him.
* So who have I been chasing?
  Anil: You weren't to know. You've been very good.
* ...
  Anil: You won't say anything in front of him.
- Anil: That's Number Five. One went off a pedalo, on the Serpentine. I was in up to here. #hold
Anil: I had her a new one by teatime. She smelled his head. She said, "Hello."
Anil: I had to go and sit on the stairs. #sad
... 2 #hold
Anil: Two's in a landfill in Portugal. I went. They lent me a stick. #hold
Anil: Three came the wrong grey. I was out till four in the morning, rubbing him on the pavement.
... 2 #hold
Anil: Four was perfect. I put him on the roof of the car while I found my keys. #sad
... 3
{ time_for(45): Anil: I get them from a shop in Harrogate. They think I'm a nursery. }
-> the_sleepover

=== the_sleepover ===
{ gives_up: -> arriving }
~ sound("phone-ringing")
... 2
Anoushka: Daddy, can Rabbit hear now? #phone
Anil: Noush! Where's Granny?
Anoushka: She's asleep. I did her blanket. Put Rabbit on. #phone
... 2 #hold
Anil: He's having a sleepover!
Anoushka: Whose house? #phone
Anil: A friend's.
Anoushka: What's his friend called? #phone
... 2 #hold
Anil: Wayne.
Anoushka: Is Wayne nice? #phone
Anil: He's very careful.
Anoushka: Is that Wayne driving? #phone
* Hello. This is Wayne.
  ... 1
  Anoushka: You sound like a taxi. #phone
* No. I'm the taxi.
  Anoushka: Hello, Taxi. Daddy's not allowed to stand up. #phone
* ...
  ~ thinks_its_wayne = true
  Anoushka: He's shy. Rabbit's shy as well. #phone
- Anoushka: I'll wait. #phone
... 3
-> she_waits

=== she_waits ===
{ gives_up: -> arriving }
{ not winning("follow"):
  ~ no_goal("follow")
  ~ goal("follow bus-360 Follow that rabbit")
}
... 5
Anoushka: Is it far, Wayne's house? #phone
Anil: No, no. It's just round the corner.
Anoushka: You could have walked. #phone
-> arriving

=== arriving ===
{ winning("follow"):
  Anil: It's pulling in. That's him. That's him! #happy
- else:
  Anil: There! He waited. He said he would, and he waited. #happy
}
-> kerb

=== kerb ===
{ gives_up: -> running_for_it }
~ sound("a-bus-waiting-with-its-doors-open")
Anil: He's opened the doors for me. Would you hold Noush?
~ gets_out("anil")
... 3
~ sound("a-consultant-running-down-a-bus")
... 2
Anil: Got him! Noush, he's here! He's had a lovely time at Wayne's! #outside #happy
... 2 #hold
Anoushka: It's all right, Daddy. That's only Number Five. #phone #hold
... 5 #hold
Anoushka: Two smelled of shop. #phone #hold
... 3 #hold
Anoushka: I didn't say, because you looked so sad. #phone #hold
... 2 #hold
~ sound("a-doctor-sitting-down-on-a-kerb")
... 6 #hold
{ thinks_its_wayne:
  Anoushka: Wayne? Has he gone quiet? #phone
- else:
  Anoushka: Taxi? Has he gone quiet? #phone
}
* He's fine. He's got something in his eye.
  Anoushka: He gets that. #phone
* He's sat on the kerb with Rabbit.
  Anoushka: Is it dirty? He's got his work trousers on. #phone
* ... #10s
  Anoushka: You're both doing it. #phone
- ... 2
{ winning("follow"):
  ~ tip(12, "never letting him out of your sight")
- else:
  ~ tip(8, "going after him")
}
Anoushka: Tell him Number Six can be a cat. #phone #hold
... 3
~ sound("two-bus-doors-closing-very-gently")
~ leaves("a stethoscope. He got everything else")
-> END

=== running_for_it ===              // only if he has had enough, wherever that is
~ gets_out("anil")
... 1
Anil: Thank you! Sorry about your seat! #outside #shout
~ sound("a-consultant-running-after-a-rabbit")
~ leaves("a stethoscope")
-> END

// ---- When the drive butts in. Blood would not bother him. Nothing gets in on the five of them.

=== on_hard_brake ===
{
- she_waits:
  { once:
    - Anoushka: Was that Wayne? #phone
  }
- five:
- else:
  { once:
    - Anil: That's how they come in.
    - Anil: That's whiplash. That's a four-hour wait, on a bank holiday.
  }
}
-> DONE

=== on_bump ===
{ not five:
  { once:
    - Anil: I'm fine. I've got hold of your ceiling.
  }
}
-> DONE

=== on_crash ===
{ aboard("anil"):
  { once:
    - Anil: Anybody hurt? Can everybody feel their feet? Good. Drive.
  }
}
-> DONE

=== on_red_light ===
{ not five:
  { once:
    - Anil: He saw that.
  }
}
-> DONE

=== on_speeding ===
{ not five:
  { once:
    - Anil: Don't get in front! It'll brake! He's got nothing to hold on to! #shocked
    - Anil: Don't overtake him! Then he's following us! #shocked
  }
}
-> DONE

=== on_savoy ===
{ not five:
  { once:
    - Anil: Don't turn round! He'll think we've gone home! #shocked
  }
}
-> DONE

=== on_lost ===
{ not five:
  { once:
    - Anil: That's not the way he went.
  }
}
-> DONE

=== on_stuck ===
{ not five:
  { once:
    - Anil: How long's the wait?
      ... 2
      Anil: God. That's what they say to me.
  }
}
-> DONE

=== on_smooth ===
{ not five:
  { once:
    - Anil: You've got very steady hands. I could use you on a Saturday.
  }
}
-> DONE

=== resume ===
{ not five:
  { once:
    - Anil: Go on. Stay on him.
  }
}
-> DONE

=== lull ===
{
- she_waits:
  { shuffle once:
    - Anoushka: What's Rabbit having for his tea? #phone
      Anil: Soup.
    - Anoushka: I'm not asleep. #phone
    - Anoushka: Is Wayne still being careful? #phone
    - Anoushka: Daddy, you're breathing on the phone. #phone
    - Anoushka: Granny's snoring. I've turned her over. #phone
  }
- not five:
  { once:
    - Anil: He didn't make a sound, for the ear. He just looked at the ceiling.
    - Anil: He can't have the window open. It's his ears.
  }
}
-> DONE

=== gives_up ===
Anil: I'll run. He's only doing nineteen.
-> DONE
