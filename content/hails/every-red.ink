# title: Every red
# about: Paul has his daughter till the station, and would like it to take as long as possible.
# passengers: paul, edie
# to: paddington
# when: aug, day
# once: yes

// They are each letting the other one get away with it. Only the driver knows both halves.
// No "from": the museums are all too far from Paddington for a street fare. Ten minutes' walk is always about right.
// It turns up at any time of day, so nobody says what time it is.

Paul: Could you hit every red? I've only got her till the station. #whisper
* Every one?
  Paul: If there's a green, just sort of admire it. #whisper
* You're the first who's ever asked.
  Paul: I'll pay for the standing about. #whisper
* ...
  Paul: Thank you. Don't say anything. She doesn't miss much. #whisper
- Edie: It's ten minutes' walk, Dad.
Paul: It's my knee. #happy
Edie: Which knee?
Paul: The left.
... 15% 15
... stopped 40
{ stopped():
  Paul: Red. Oh, no. What a shame. #happy
- else:
  Paul: Is that all the lights there are? #sad
}
... 45% 60
Paul: Shall we play I spy?
Edie: Is it a traffic light?
... 2 #hold
Paul: Your go.
... 75% 60
Paul: Shall we have a look at the back of the station? People never see the back.
Edie: ... 2
Edie: OK, Dad.
-> kerb

=== kerb ===
Paul: Right. Rucksack. Hat. I'll come round and get your door. Don't rush.
~ gets_out("paul")
~ sound("cab-door-shuts")
... 2
Edie: I told Mum the wrong train. She's not coming for an hour. #whisper
* Does your dad know?
  Edie: No. He thinks he's being clever. #whisper
* Shall I tell him?
  Edie: No! He's worked really hard. #whisper
* ...
  Edie: Don't say. He thinks he's being clever. #whisper
- ... 3
Edie: Look at him.
... 2 #hold
Edie: That's the wrong knee.
{ times("stop") > 2:
  ~ tip(6, "every red")
- else:
  ~ tip(3, "admiring the greens")
}
-> END

=== on_red_light ===
{ once:
  - Paul: That was a good one! You went through it! #shocked
}
-> DONE

=== on_airborne ===
{ once:
  - Paul: That was quicker! Don't do quicker! #whisper
}
-> DONE

=== on_savoy ===
{ once:
  - Edie: We were going the right way.
    Paul: Were we? #happy
}
-> DONE

=== on_stuck ===
{ once:
  - Paul: Traffic. Gutted. #happy
}
-> DONE

=== on_lost ===
{ once:
  - Edie: The station's behind us.
    Paul: Is it? #happy
}
-> DONE

=== lull ===
{ once:
  - Edie: It says here the fastest snail in the world did thirteen inches in two minutes.
    ... 1
    Paul: What was his hurry?
  - Paul: This is a famous road, this.
    Edie: What for?
    ... 2
    Paul: Its lights.
}
-> DONE
