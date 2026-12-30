# title: The Slow Corner
# about: Nine sets of traffic lights have gone red for the rain and stayed red, and Imogen wants to go home by way of one crossing.
# month: 7
# shift: night
# order: 3
# time: 01:30
# passengers: imogen
# pickup: york-road
# via: leons-crossing
# dropoff: kennington-lane
# weather: storm
# minutes: 7
# goal: slow 20 It's a swimming pool under the railway
# satnav: Water on the road. Turn around when possible.

// Two halves. The first is a joke about a bin. In the second hardly anybody speaks. Do not fill the silences.
// Facts shared with the day's version (nineteen): Leon, the crossing on the Kennington Road, by Black Prince Road, four seconds, nineteen, sixteen years, a bike,
// "It's not a rule. It's a note." He always says it was eleven. Only the day finds out why. She had dinner with him this evening.
// The red there is longer by exactly as long as she looked down. She counts it on the pavement, and in the_note the same four seconds go by in silence.
// Nobody ever puts the two together out loud. Do not let anybody say "four seconds" in this one.
// She gets out to watch. It is the picture, and it is also what keeps the cab there: with nobody aboard the game will not let it go.
// The shoe is Leon's. In January she had a size eleven on, and she lives alone, and she left it in this cab, whoever was driving. Nobody says what it was doing at hers.
// It is still under your seat, unless you handed it in. It works for somebody who has never heard of it. She goes home in it: a five and an eleven.
// Her phone stays on your back seat. It buzzes once with only you to hear it, and once when she is back in, and she lets it. Nobody mentions it until she does.
// The parked scene is all "exactly", because there is hardly any road left after it and an ordinary silence would shrink.
// Do not let on that he is alive before she does. She has no idea what the driver is thinking. Nobody says why she drew the box.
// leons-crossing is the kerb where they wait. The crossing itself is about 150 metres further on, so there are 200 left once we are over it.

VAR returned_dead_end = false   // from the game: you handed in the shoe she left in January
VAR slowly = false         // this ride only: you went over it at a walk, or near enough
VAR shod = false           // this ride only: you found it, and she has got it on

~ sound_on("rain-hammering-on-a-cab-roof")
Imogen: Stay. Stay there. Good.
* Me?
  Imogen: The light. You're fine.
* [Stay there.]
  Imogen: Not you. The light.
* ...
  Imogen: That was to the light. You can go.
- Imogen: Kennington Lane, please. Slowly. I'm sorry about your seat.
... 3
Imogen: I've lost a shoe. It's gone on ahead.
... 6
-> nine_of_them

=== nine_of_them ===
* That's a lot of red in my mirror. All yours?
  Imogen: All nine. It started raining, and they went red, and they've stayed red.
* All those reds, behind us. What are they waiting for?
  Imogen: For it to stop.
* ...
  Imogen: All nine of them. I'm trying not to look proud. #smug
- Imogen: They can't see in the wet. And I told them, if you can't see, stop.
Imogen: It's what everybody tells you to do. Nobody's ever done it before.
... 5
Imogen: The end one's not red for the rain. A wheelie bin came floating out from under the railway.
... 2
Imogen: It's giving way to it. It's got it down as a cyclist.
... 2
Imogen: It's been twenty minutes.
* Who's got priority?
  Imogen: I've got a team on it.
* Does it know it's a bin?
  Imogen: It knows it's got two wheels.
* ...
  Imogen: It's given it a green, twice. The bin won't have it.
- ... 28% 60
-> under_the_railway

=== under_the_railway ===
~ sound("water-coming-up-to-the-doors")
Imogen: Stay in the middle. The middle's always higher.
... 3
Imogen: That's in the manual. I wrote that page. I've never done it.
... 8
~ sound("something-hollow-bumping-along-the-side-of-the-cab")
Imogen: That's it. That's the bin. #shocked
* After you.
  Imogen: Don't start. #laugh
* [Flash your lights at it.]
  Imogen: Not you as well.
* ...
  Imogen: It didn't even look round. #whisper
- ... 4
~ sound("a-wet-phone-dialling")
... 2
Imogen: It's me. You can stand the team down. The bin went first. #tired
... 40% 60
-> your_foot

=== your_foot ===
{ gives_up: -> arriving }
Imogen: I listen to people's feet. You can hear them make their mind up.
* What's mine doing?
  { winning("slow"): Imogen: It's been off since the railway. I like it off. | Imogen: It's not keen on twenty. }
* Sorry.
  { winning("slow"): Imogen: No, I like it. It's a careful one. | Imogen: Don't tell me. Tell the pedal. }
* ...
  { winning("slow"): Imogen: That was you, thinking about the brake. #happy | Imogen: I'm still waiting to hear yours think about the brake. }
- ... 66% 240                    // the kerb is at 83%. On paper it is half way, so "play" sits there and hears her late
{ gives_up: -> arriving }
Imogen: There's a crossing, by Black Prince Road. Could you pull in this side of it?
... at leons-crossing 480
{ winning("slow"):
  ~ tip(4, "keeping to the middle")
}
~ no_goal("slow")
-> lights_out

// ---- She is on the pavement from here to "Don't go yet", so the cab cannot leave.

=== lights_out ===
Imogen: That one's mine. Turn your lights off. It'll see them, and think somebody's waiting.
Imogen: I've got to get out for this.
~ goal("slow 2 Wait here. Lights off")
~ gets_out("imogen")
~ sound("one-shoe-and-one-bare-foot-in-the-rain")
... lights-off 12
{ not did("lights-off"):
  Imogen: Then try and look as if you've nowhere to go. #outside
}
* What are we doing?
  Imogen: Nothing. You're a parked car. You're doing it very well. #outside
* You'll get wet.
  Imogen: I'll what? #outside
* ... #6s
  Imogen: That's it. You're a parked car. #outside
- Imogen: And if it sees me, it'll think I want to cross. So I'm behind your cab. #outside
... exactly 3 #hold
~ sound("phone-buzzing-on-the-back-seat")
... exactly 6 #hold
~ sound("a-car-coming-through-the-rain")
Imogen: Here. Behind us. #outside #whisper #hold
... exactly 3 #hold
Imogen: And it's gone red. #outside #whisper #hold
~ sound("a-car-pulling-up-in-the-rain")
... exactly 3 #hold
Imogen: There's nobody on the crossing. #outside #whisper #hold
... exactly 3 #hold
Imogen: Now it should go green. #outside #whisper #hold
... exactly 1 #hold
Imogen: One. #outside #whisper #hold
Imogen: Two. #outside #whisper #hold
Imogen: Three. #outside #whisper #hold
Imogen: Four. #outside #whisper #hold
... exactly 1 #hold
~ sound("a-car-pulling-away-in-the-rain")
Imogen: And off it goes. #outside #whisper
... exactly 3 #hold
* Is that a fault?
  Imogen: No. That's me. #outside
* Dave still says it's a tunnel.
  Imogen: Does he like it being a tunnel? #outside
* ... #6s
- Imogen: It's not a rule. It's a note. #outside
... exactly 2
~ gets_in("imogen")
~ sound("a-cab-door-and-a-lot-of-water")
... exactly 2
Imogen: Don't go yet.
-> the_note

=== the_note ===
... exactly 4 #hold
{ not stopped():
  Imogen: Stay. Stay there. #again
  ... pull over 20
}
Imogen: The week I got the job, I drew a little box on the map, over that crossing.
Imogen: It asks you for a name. #hold
... exactly 4 #hold
Imogen: "Leon." #hold
... exactly 5 #hold
Imogen: Sixteen years ago tonight. It was dry. He was on a bike. #hold
... exactly 2 #hold
Imogen: I was doing nineteen miles an hour. #hold
... exactly 3 #hold
Imogen: I looked down at the radio. #hold
... exactly 4 #hold
Imogen: That long. #hold
... exactly 4 #hold
~ sound("phone-buzzing-on-the-back-seat")
... exactly 6 #hold
* How long did he live?
  Imogen: Who?
* I'm sorry.
  Imogen: What for?
* ... #10s
  Imogen: What? Why've you gone like that?
- ... exactly 2 #hold
Imogen: Leon? God, no. He's a nightmare. #hold
... exactly 1 #hold
Imogen: He's texted me twice since we parked.
* What does he want?
* [Breathe out.]
  ~ sound("you-breathing-out")
  ... exactly 2
  Imogen: He had two puddings tonight. One of them was mine.
* ... #6s
  Imogen: I've just bought him dinner. He had my pudding.
- ... exactly 2
Imogen: "Is it raining where you are?" He lives round the corner.
... exactly 2
Imogen: And, "Have you still got my shoe?" #tired
... exactly 2
Imogen: I left it in a cab. In January.
* { not returned_dead_end } [Feel about under your seat.]
  ~ shod = true
  ~ sound("rummaging-under-a-seat-and-finding-a-size-eleven-shoe")
  ... exactly 3
  Imogen: It was this cab! #shocked
  ... exactly 2
  Imogen: It's dry. #happy
* { returned_dead_end } I handed it in. Reet's got it.
  Imogen: She'll have washed it. He'll never know it.
* Tell him you lost it.
  Imogen: I've already run him over.
* ... #6s
  Imogen: I'll tell him it's gone on ahead.
- -> your_turn

=== your_turn ===
... exactly 2
~ no_goal("slow")
Imogen: You can put your lights back on.
{ gives_up: -> heres_fine }
... lights-on 8
{ metres_left() < 200:
  -> arriving
}
Imogen: You've got to go over it now.
~ goal("slow 10 Your turn. Gently")
... last 195 120
~ slowly = winning("slow")
~ no_goal("slow")
{ slowly:
  ~ tip(8, "going over it gently")
  Imogen: Thank you.
- else:
  Imogen: It's all right. Everybody does. It doesn't look like anywhere.
}
-> arriving

=== heres_fine ===
// We have stood there longer than the game allows. She waits until she has finished, and then she gets out where she is.
Imogen: Here's fine. I only live round there.
-> arriving

=== arriving ===
Imogen: Just here. By the puddle.
-> kerb

=== kerb ===
~ sound("phone-buzzing-in-a-wet-coat")
... 2
Imogen: "Are you home?" #tired
~ sound("typing-with-one-wet-thumb")
... 1
Imogen: "In a cab."
... 2
~ sound("phone-buzzing-in-a-wet-coat")
... 1
Imogen: "What speed?"
* Tell him eight.
  { slowly:
    Imogen: "Eight." #happy
  - else:
    Imogen: That wasn't eight. I'll put eight.
  }
* Tell him nineteen.
  Imogen: He won't have nineteen. He tells everybody it was eleven. I'll put eight.
* ...
  Imogen: I'll put eight.
- ~ sound("typing-with-one-wet-thumb")
... 3
~ sound("phone-buzzing-in-a-wet-coat")
... 2 #hold
Imogen: He says, "I'd have got out of the way of that." #hold
... 2 #hold
~ gets_out("imogen")
{ shod:
  ~ sound("a-five-and-an-eleven-going-off-through-the-rain")
- else:
  ~ sound("one-shoe-and-one-bare-foot-in-the-rain")
}
~ sound_off("rain-hammering-on-a-cab-roof")
~ leaves("an umbrella, dead")
-> END

// ---- When the drive butts in. Nothing does once the lights are out.

=== on_thunder ===
{ not lights_out:
  { once:
    - Imogen: They don't mind that. It's only the wet.
  }
}
-> DONE

=== on_bump ===
{ not lights_out:
  { once:
    - Imogen: That was the kerb. They're still down there somewhere.
    - Imogen: That was the other kerb.
  }
}
-> DONE

=== on_hard_brake ===
{ not lights_out:
  { once:
    - Imogen: What was it? ...Nothing? No, no. I'd rather you did.
  }
}
-> DONE

=== on_near_miss ===
{ not lights_out:
  { once:
    - Imogen: He's got no lights on. He's got no lights on! #scared
  }
}
-> DONE

=== on_crash ===
{ not lights_out or your_turn:
  { once:
    - Imogen: Is there anybody there? Look properly. Please. #scared
  }
}
-> DONE

=== on_speeding ===
{ not lights_out:
  { once:
    - Imogen: It's a twenty. That's when it's dry.
  }
}
-> DONE

=== on_red_light ===
{ not lights_out:
  { once:
    - Imogen: It's still red when it's wet.
  }
}
-> DONE

=== on_wrong_way ===
{ not lights_out:
  { once:
    - Imogen: This is one-way. I'm not being funny. All my lights face the other way.
  }
}
-> DONE

=== on_savoy ===
{ not lights_out:
  { once:
    - Imogen: You're making waves.
  }
}
-> DONE

=== on_lost ===
{ not lights_out:
  { once:
    - Imogen: Is that the river, or is that Lambeth?
  }
}
-> DONE

=== on_stuck ===
{ not lights_out:
  { once:
    - Imogen: This is how it starts. One stops, and then they all stop.
  }
}
-> DONE

=== on_smooth ===
{ not lights_out:
  { once:
    - Imogen: How do you know which puddle's got a hole in it? No. Don't. I haven't got a pen.
  }
}
-> DONE

=== resume ===
{ not lights_out:
  { once:
    - Imogen: Rain. We were on rain.
  }
}
-> DONE

=== lull ===
{ not lights_out:
  { once:
    - Imogen: There's one opposite a car wash. It kept stopping the traffic to let the brushes across.
    - Imogen: I said to the bin, "Go on, then." I looked round to see if anybody'd heard.
    - Imogen: I press the button twice. I know what it's wired to, and I still press it twice.
  }
}
-> DONE

=== gives_up ===
{
- not lights_out:
  Imogen: Let me out. I'll swim it.
- your_turn:
  Imogen: This'll do. I'll hop it from here.
}
-> DONE
