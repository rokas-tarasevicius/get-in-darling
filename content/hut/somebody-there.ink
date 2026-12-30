# title: Somebody there
# about: Imogen is not supposed to play this to anybody. It is Dave, teaching a traffic light.
# passengers: imogen, sol, reet, terry, yusuf
# doing: Outside the hatch, with a laptop
# months: nov
# order: 1

// Bonfire Night, eleven o'clock, either shift. If you were on nights you have had Sol in the back already. Nobody at the hut has met her.
// By night she has told you about the king's head, and the number on the pole, and what he said to it. So the tape goes by them, and you get what she never could do: him.
// He asks her what she is called. She has told you that as well. She could not do the voice.
// He is driving himself home, with the phone on the dashboard, and he thinks he has got Alan. He saw this cab go by, at four that morning, from his own. He always waved to the spies. Nobody says which of you was driving: they go halves.
// The woman on the line does everything right and does it quickly, and all you hear of it is a siren.
// "Is there somebody there?" is what he said into a walkie-talkie every night at nine o'clock. He told them in February, and what they were to say. What stops him is Sol, laughing at Terry.
// He would not have them give it a name, in February. He calls it Alan. Nobody points at that.
// Who rang, and who did it up, and what he was doing in it: that is the red wool, and Terry takes it down.
// The tea was got at. He told Sol as well.

VAR teach_lights = false            // from April: you said you would teach them
VAR dave_tunnel = "his tunnel"    // from July: "leon" if you told him what is on that crossing
VAR owned_up = false              // from October: false if you went round the old man, and drank your tea
VAR sol_crossing = false          // from look-left: true if she has told you already what he said about the crossing

{ not owned_up:
  Imogen: Butter. I still haven't said anything. #outside #whisper
  ... 1
}
Reet: Cabbies only past there. You can lean.
Sol: Thank you, ma'am. #outside
Terry: Who's this?
Imogen: This is Sol. She's my night desk. She was on, that night. #outside
... 3
Imogen: I'm not supposed to play you this. Jackie said you should hear it. #outside
~ sound("a-laptop-on-a-wooden-shelf")
... 1
~ sound_on("the-inside-of-a-cab-at-four-in-the-morning")
... 2
Dave: Look left, Alan. No. Up. #phone
... 4 #hold
Reet: That's Dave. #whisper
{ day_shift():
  Dave: That's where the king's head come off. See that window? Shut. Always shut. Ask yourself why. #phone
  Terry: What's he doing? #whisper
  Imogen: He'd rung the number on the pole. She asked him, did he need any help? #outside #whisper
  Sol: He said, "No, love. I'm helping you." #outside #whisper
- else:
  ... 2
  Terry: What's he doing? #whisper
  Imogen: He'd rung the number on the pole. He's teaching Alan. #outside #whisper
}
... 1
Dave: Now, you won't have this one. There was a chip shop. They still cross there. #phone
Dave: See him? Don't you worry about him. Her. Worry about her. #phone
{ teach_lights:
  ... 1
  Dave: Somebody's had a go at you already. It's not bad. #phone
}
... 1
{ not sol_crossing:
  { dave_tunnel == "leon":
    Dave: That's Leon's, that is. Slow. #phone
  - else:
    Dave: That's a tunnel, Alan. Don't let on. #phone
  }
}
~ sound("a-taxi-going-by-on-a-recording")
... 2
Dave: That's Terry's cab. #phone
Dave: He snores. #phone #again
... 2 #hold
Terry: Go back a bit. #whisper
~ sound("a-recording-going-back-a-bit")
... 1 #hold
Dave: He snores. #phone #again #hold
... 1 #hold
~ sound("somebody-laughing-out-loud-a-long-way-off")
... 4 #hold
Dave: Is there somebody there? #phone #hold
... 2 #hold
Sol: Yes, sir. There's me. #phone #hold
... 4 #hold
Dave: Well, I'm blowed. There is somebody. #phone #hold
... 4 #hold
Dave: What do they call you, love? #phone #hold
... 1 #hold
Sol: Sol, sir. #phone #hold
... 2 #hold
Dave: Look left, Sol. #phone #hold
... 5 #hold
Dave: This is me. That's my door. #phone #hold
... 2 #hold
Dave: Be lucky, Alan. #phone #hold
... 7 #hold
Sol: Dave? #phone #hold
... 5 #hold
Sol: I'm getting somebody, love. I'm not going anywhere. #phone #hold
~ sound("a-siren-a-long-way-off-getting-nearer")
... 7 #hold
~ sound_off("the-inside-of-a-cab-at-four-in-the-morning")
~ sound("a-laptop-being-shut")
... 5 #hold
{ not day_shift():
  Terry: Which of us was that, going by? #whisper #hold
  ... 3 #hold
  Reet: He'd have waved. #whisper #hold
  ... 4 #hold
}
~ sound("a-lot-of-wool-coming-off-a-lot-of-pins")
... 3
Yusuf: Who did his belt up, then?
Sol: I asked him to. #outside
... 4
Reet: You'll have a tea.
Sol: He told me not to, ma'am. #outside
... 1
Reet: He what?
Sol: It's in my notes. "If you ever get here, love, don't touch the tea. She's been got at." #outside
... 4
Reet: How many sugars? #cry #laugh
Sol: Three, please. #outside
~ sound("two-mugs-on-a-wooden-shelf")
... 2
Imogen: That's my mug. #outside #cry
-> END
