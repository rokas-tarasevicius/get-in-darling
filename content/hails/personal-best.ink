# title: Personal best
# about: Huw is a paramedic. He ran the Marathon on his day off, and could not get past anybody.
# passengers: paramedic
# cast: Huw = paramedic
# to: pub
# when: apr, night
# weight: 3
# keeps: huw_ran

// "Them" is everybody he stopped for. They have been in that pub since three. Mile Six is still in the rhino.

VAR huw_ran = false            // true if you drove him from the Marathon, when his legs had stopped

Huw: Pub, please. I told them three o'clock, only my legs have stopped.
* How did you get on?
  Huw: Nine hours twelve. The winner's in bed. #tired
* Did you finish?
  Huw: They'd taken it down. A man with a broom gave me my medal.
* ...
  Huw: The left one's not been in touch since the Cutty Sark.
- ... 25% 40
Huw: I'm a paramedic, see. Day off. I kept stopping.
Huw: Mile six, a rhino couldn't get its breath. We never found the zip. #hold
{ shuffle:
  - Huw: Mile nineteen wasn't even running. He'd come out for milk.
  - Huw: Mile twenty-one was a proposal. She'd said no. You can't run past that.
}
* What do you do for a rhino?
  Huw: Recovery position. It took four of us.
* You could have kept running.
  Huw: I did, once. Then I went back. It was twenty-nine miles, all in.
* ...
  Huw: Fifty thousand people ran past that rhino. You'd think they'd notice.
- ... 60% 75
Huw: You say, "All right, my lovely? I'm Huw, and I'm not going anywhere." #hold
Huw: The rest is plasters.
-> kerb

=== kerb ===
Huw: Right, legs. Up we get. ...No. #tired
* Need a hand?
  Huw: No, no. I'm fine. ...They all say that.
* Nearly there, mate.
  Huw: They were shouting that at mile four.
* ...
  Huw: You're right. Give them a minute.
- ... 2
Mile Six: All right, my lovely? I'm Sandra, and I'm not going anywhere. #outside
Huw: Mile six! You're still a rhino! #shocked
Mile Six: It's the zip, pet. They've all had a go. #outside
... 3
~ gets_out("paramedic")
~ sound("a-whole-pub-cheering")
... 3
Huw: Not a word to the legs, mind. #outside #whisper
~ huw_ran = true
~ tip(10, "from a rhino")
-> END

=== on_hard_brake ===
Huw: Steady. I'm off duty.
-> DONE

=== lull ===
Huw: By mile ten the brass band was one lad with a trombone.
-> DONE

=== on_stuck ===
{ once:
  - Huw: Not too long, now. If the legs set, we'll want a crane.
  - Huw: I had this at mile twelve. That was a man dressed as a fridge.
}
-> DONE
