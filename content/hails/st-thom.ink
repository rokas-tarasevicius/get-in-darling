# title: St Thom—
# about: Kofi is asleep before the first corner, and does his rounds anyway. You are on them.
# passengers: kofi
# from: street, station
# to: st-thomas
# when: jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec
# weight: 2
# keeps: kofi_long_way, kofi_monday

// He comes round every month. From January to August he is really asleep, and really thinks you are a patient.
// From September he is awake with his eyes shut, because of the notebooks at the hut. He never says so till December.
// What he asks then is off Dave's list: the left arm, the pillows, the shoes. Nobody says Dave. It has to be funny if you do not know.
// The questions go by the month, so nobody gets the same one twice running.
// The kindest thing the driver can do is take too long, and nobody in the cab ever says that out loud.

VAR kofi_long_way = false      // true once you have taken so long about it that he got some sleep
VAR kofi_monday = false        // true once he has booked you in for Monday, nine o'clock. You never go
VAR ward = "nothing"           // this fare only: "pain", "bowels", "name" or "where", what he asked you in his sleep
VAR let_him = false            // this fare only: you were there, and you did not say so
VAR clinic = false             // this fare only: he has booked you in for Monday

{
- month() == 3:
  -> the_night_bus
- month() == 5:
  -> before_the_door
- month() == 8:
  -> arm_out
- month() == 12:
  -> wide_awake
- month() > 8:
  -> eyes_shut
- else:
  -> first_corner
}

=== first_corner ===
{ dark():
  Kofi: Good evening. St Thom— #tired
- else:
  Kofi: Hello. St Thom— #tired
}
... 6 #asleep
-> rounds

=== the_night_bus ===
Kofi: I took the night bus home. I fell asleep. Somebody rang 999. #angry
* Who turned up?
  Kofi: My colleagues.
* That was kind of them.
  Kofi: They sent me an ambulance. They brought me back to work. #angry
* ...
  Kofi: They were very quick. They brought me back to work. #angry
- ... 2
Kofi: I had only just left. I said to them, I am not ill, I am from St Thom— #tired
... 6 #asleep
-> rounds

=== before_the_door ===
Kofi: St— #asleep
~ sound("a-cab-door-not-quite-shutting")
... 3
* You've not shut the door.
  Kofi: No, no. You lie down. I'll do it. #asleep
* St Thomas', is it?
  Kofi: Visiting is until eight. #asleep
* ...
  Kofi: Thom— #asleep
- ... 5
-> rounds

=== arm_out ===
... 4 #asleep
* You had your arm out, mate.
  Kofi: That's for the blood pressure. #asleep
* You asleep, or do you want a cab?
  Kofi: One at a time, please. #asleep
* ...
  Kofi: Sharp scratch. #asleep
- ... 6
-> rounds

=== rounds ===
{
- month() == 1 or month() == 5:
  -> where
- month() == 2 or month() == 6:
  -> pain
- month() == 3 or month() == 7:
  -> bowels
- else:
  -> name
}

=== pain ===
~ ward = "pain"
Kofi: And the pain, out of ten? #asleep
* Four.
  Kofi: Four. Lovely. You were a seven. #asleep
* It's more of an ache.
  Kofi: That's all the sitting. #asleep
* ...
  Kofi: Fast asleep. Good. #asleep
- -> parking

=== bowels ===
~ ward = "bowels"
Kofi: Have we opened our bowels today? #asleep
* Yes, thank you.
  Kofi: Well done. #asleep
* That's private.
  Kofi: It's on the chart. #asleep
* ...
  Kofi: Not to worry. No pressure. #asleep
- -> parking

=== name ===
~ ward = "name"
Kofi: Can I just take your name? #asleep
* You first.
  Kofi: Kofi. I'm your nurse. Don't get up. #asleep
* I'd rather not say.
  Kofi: Yes. That's what it says on your chart. #asleep
* ...
  Kofi: I'll just put "Bed Nine". #asleep
- -> parking

=== where ===
~ ward = "where"
Kofi: Can you tell me where you are? #asleep
* I'm in my cab.
  Kofi: In your cab. And who's driving? #asleep
* St Thomas'?
  Kofi: Very good. You nearly are. #asleep
* ...
  Kofi: That's all right. Nobody knows, at night. #asleep
- -> parking

=== parking ===
... 45% 60
{ shuffle:
  - Kofi: She's coming. She rang. She's only parking. #asleep #whisper
  - Kofi: No, I'm not going anywhere. I'll just sit here. #asleep #whisper
  - Kofi: Mr Okoro, that is not your bed. That is not your wife. #asleep
}
... 75% 60
-> kerb

=== eyes_shut ===
{ dark():
  Kofi: Good evening. St Thom— #tired
- else:
  Kofi: Hello. St Thom— #tired
}
... 8 #asleep
* You asleep?
  Kofi: Yes. #asleep
* I've gone and missed the turning.
  Kofi: I didn't see anything. #asleep
* ...
  ~ sound("a-very-polite-snore")
  ... 3
- ... 40% 60
{
- kofi_monday and month() > 9:
  -> nobody_came
- else:
  -> questions
}

=== nobody_came ===
Kofi: I had a nine o'clock on Monday. Nobody came. #asleep
* I was working.
  Kofi: So was the last one. #asleep
* I did come. You were asleep.
  Kofi: That does sound like me. #asleep
* ...
  Kofi: It's a good chair. I slept in it till eleven. #asleep
- ... 4
-> questions

=== questions ===
{
- month() == 9:
  -> left_arm
- month() == 10:
  -> pillows
- else:
  -> shoes
}

=== left_arm ===
Kofi: Any pain in the left arm? #asleep
* No.
  Kofi: That's what they all put. #asleep
* Now and then.
  ~ clinic = true
  Kofi: Monday. Nine o'clock. Ask for me. #asleep
* ...
  ~ clinic = true
  Kofi: That isn't a no. Monday, nine o'clock. #asleep
- -> the_quick_way

=== pillows ===
Kofi: How many pillows do you sleep on? #asleep
* One.
  Kofi: One. I'd love to sleep on one. #asleep
* Three.
  ~ clinic = true
  Kofi: Monday, nine o'clock. Bring the pillows. #asleep
* ...
  ~ clinic = true
  Kofi: You're counting. Monday, nine o'clock. #asleep
- -> the_quick_way

=== shoes ===
Kofi: Do your shoes feel any smaller? #asleep
* No.
  Kofi: Good. There was a man who thought somebody was doing it. #asleep
* Now you mention it.
  ~ clinic = true
  Kofi: Monday, nine o'clock. Come in your slippers. #asleep
* ...
  ~ clinic = true
  Kofi: You're looking at them. Monday, nine o'clock. #asleep
- -> the_quick_way

=== the_quick_way ===
{ clinic:
  ~ kofi_monday = true
}
... 75% 60
{
- month() == 9:
  Kofi: I expect there's traffic, the quick way. #asleep
- month() == 10:
  Kofi: If you missed the bridge, I'd be none the wiser. #asleep
- else:
  Kofi: I heard they'd moved the hospital. Further away. #asleep
}
... 4
-> kerb

=== wide_awake ===
{ dark():
  Kofi: Good evening. St Thomas' Hospital, please.
- else:
  Kofi: Hello. St Thomas' Hospital, please.
}
* You finished it.
  Kofi: I am awake.
* Say that again?
  Kofi: I am awake. I know. I'm sorry.
* ...
  Kofi: You can go. That was all of it.
- ... 25%
Kofi: I've been awake since September.
* You were snoring.
  Kofi: I was being polite.
* You had your eyes shut.
  Kofi: You were being so quiet. I didn't like to spoil it.
* ...
  Kofi: You sing, you know. When you think I'm gone.
- ... 60% 75
Kofi: I hear everything. You said a very bad word to a bus.
-> kerb

=== kerb ===
{
- wide_awake:
  -> december
- eyes_shut:
  -> still_shut
- else:
  -> wakes
}

=== wakes ===
... 2 #asleep
* We're here, mate.
  Kofi: Thomas', please. #tired
* [Let him have another minute.]
  ~ let_him = true
  ... 14 #asleep
  Kofi: Thomas', please. #tired
* ... #12s
  ~ let_him = true
  Kofi: Thomas', please. #tired
- ... 2
{
- late():
  ~ kofi_long_way = true
  Kofi: It gets longer every time, this road. #happy
  ~ tip(4, "the scenic route, with his eyes shut")
- let_him:
  ~ kofi_long_way = true
  { shuffle:
    - Kofi: Have we stopped? I thought it was a very long traffic light. #happy
    - Kofi: That was a whole dream. It had an interval. #happy
  }
  ~ tip(4, "a very long traffic light")
- else:
  { shuffle:
    - Kofi: Oh. Already. #sad
    - Kofi: Oh. You found it. #sad
  }
  ~ tip(1, "being very prompt")
}
... 2
{
- ward == "pain":
  Kofi: I dreamed you were on my ward. You were lovely. Your brother was a nightmare.
- ward == "bowels":
  Kofi: Are you drinking enough water? I don't know why I ask.
- ward == "name":
  Kofi: I dreamed you were on my ward. Nobody knew your name. We were all very fond of you.
- else:
  Kofi: I dreamed you were on my ward. You thought you were driving a taxi.
}
-> END

=== still_shut ===
{ late():
  ~ kofi_long_way = true
}
... 3 #asleep
* We're here, mate.
  Kofi: Thomas', please. Oh, look. We're here.
* You can open your eyes now.
  Kofi: Where am I. Goodness.
* ... #10s
  Kofi: You're supposed to wake me. #asleep
- ~ tip(4, "not asking")
... 2
{ clinic:
  Kofi: I was asleep, so I don't know what I said. But it was Monday, nine o'clock.
- else:
  Kofi: I was asleep the whole way. If my wife rings.
}
-> END

=== december ===
{ kofi_long_way or late():
  ~ tip(8, "a very bad driver")
  Kofi: My wife says, why does this journey take forty minutes?
  ... 2
  Kofi: I say, I have a very bad driver. #happy
- else:
  ~ tip(5, "all the short cuts")
  Kofi: My wife says, do you not sleep in the cab? I say, this driver knows all the short cuts.
  ... 2
  Kofi: She was very sorry for me. #happy
}
... 3
Kofi: Thank you.
{ kofi_monday: Kofi: And it's still Monday, nine o'clock. I'm awake, so that one counts. }
... 3
Kofi: Well. In I go. Twelve hours. I'm completely awa— #tired
... 5 #asleep
-> END

// ---- When the drive butts in. Asleep, everything that happens is happening on the ward.

=== on_hard_brake ===
{ wide_awake:
  Kofi: I felt that one. Normally I would only dream it.
- else:
  { shuffle once:
    - Kofi: Mind the wet floor, please. #asleep
    - Kofi: Put the trolley down, Dennis. #asleep
  }
}
-> DONE

=== on_bump ===
{ not wide_awake:
  { once:
    - Kofi: That's only the lift. #asleep
  }
}
-> DONE

=== on_savoy ===
{ not wide_awake:
  { once:
    - Kofi: We're just going to turn you over. #asleep
  }
}
-> DONE

=== on_crash ===
{ wide_awake:
  Kofi: I start in ten minutes. You could have waited. #shocked
- else:
  Kofi: Nobody panic. I'm a nurse. #asleep
}
-> DONE

=== on_stuck ===
{ not wide_awake:
  { once:
    - Kofi: There's a bed coming. I promise you there's a bed. #asleep
  }
}
-> DONE

=== on_lost ===
{ wide_awake:
  Kofi: Yes. Like that. That's how you do it. #happy
}
-> DONE

=== lull ===
{
- wide_awake:
  { once:
    - Kofi: So this is Lambeth. I've never seen it from this side of my eyelids.
  }
- eyes_shut:
  { once:
    - { shuffle:
        - Kofi: I'm having a lovely dream. No hurry. #asleep
        - Kofi: Snore. #asleep
      }
  }
- else:
  { once:
    - { shuffle:
        - Kofi: If you want me, press the button. #asleep
        - Kofi: That was Dennis's yoghurt. It had a label on. #asleep
        - Kofi: Who's got my pen? It's a good pen. It's on a string. #asleep
      }
  }
}
-> DONE
