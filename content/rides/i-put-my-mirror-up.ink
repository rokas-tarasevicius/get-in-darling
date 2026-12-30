# title: I Put My Mirror Up
# about: Reet has fetched her mum to see the fireworks. Her mum is ninety-two, has a badge, and can see up your nose.
# month: 11
# shift: night
# order: 1
# time: 18:10
# passengers: joy, reet
# pickup: cornwall-road
# via: lower-robert-street
# dropoff: hut
# minutes: 7

// Joy has never kept anything back in her life. She told Reet, and Reet told the hut in February, and it got a laugh. Nobody asked.
// She is not being mysterious, she is not moved, and she does not see what the fuss is. Play her as somebody giving directions.
// What she wants is a go. She has got her gloves on for it, and she asks after your health.
// Reet has had a wall of clues up since January. Her own mum was on it the whole time.
// The two men are Mr Prewitt and Laurie, New Year's Eve 1979. Joy never got their names. Reet has had them on the wall since January.
// What other rides need: Joy drove. Her light was on. She went through eleven red lights after Holborn. Lights off, mirror up, in Lower Robert Street.
// The run is "Right, Adam Street", from the other end of the Strand. Tonight you come over the bridge, so it is left. From John Adam Street on it is the same for both.
// The hearse is Mr Tull (Great Costume). He met a taxi in there, he put his own lights out, and somebody laughed. You could come up it, then.
// The tall one coughed. That is how she knew when to go. It is how the man with the gate knows tonight, and he looks the other way as well.
// The gate is what keeps the cab in the dark, so it stays shut until somebody has coughed. Nothing butts in from York Buildings to Savoy Place.
// It ends at the hut: set down on right, two teas in two Jubilee mugs, the ship's horn at midnight, one mug in the river. Then they got back in, and it is Reet's story from February (A legal).
// "We're home" is Reet, saying more than she means to. Nobody stops on it.
// She was fourteen, and at that sink. She has not thought of it yet. Joy tells them indoors tonight (the-same-two).

VAR jubilee_found = false     // from percy: true if the mug came out of the river and you handed it in
VAR in_there = false          // this ride only: we are in Lower Robert Street. Otherwise it is wherever you pulled in
VAR waits = 0                 // this ride only

~ sound("a-banger-in-a-dustbin")
Joy: Hm. #outside
Reet: They're only tyres, Mum. #outside
Joy: They were. #outside
~ sound("cab-door")
Reet: Door! You're letting the bangs in. Back to ours, Butter. She's come to see the fireworks.
* What's wrong with my tyres?
  Joy: I'm ninety-two. I haven't got time to go into it.
* You must be Joy.
  Joy: Green badge, 1978. You?
  Reet: January, Mum.
  Joy: That'd be about right.
* ...
  Joy: Don't it speak?
  Reet: It's thinking, Mum.
- Reet: What've you got your driving gloves on for?
Joy: In case.
Reet: In case of what?
Joy: In case Butter's took ill.
-> waterloo

=== waterloo ===
{ not on_road("Waterloo Bridge"):
  ... junction tenison-way 40
}
{ on_road("Waterloo Bridge"):
  Reet: You wanted to go left there, Butter. It's quicker.
- else:
  Reet: You want to go left here, Butter. It's quicker.
}
Joy: It's a roundabout, Rita.
Reet: I know what it is. I've been round it.
Joy: All one afternoon. I had to send a cab in for her.
Reet: They'd moved the exit!
-> your_mirror

=== your_mirror ===
... 3
Joy: Your mirror's wrong. I can see up your nose.
* What should you be able to see?
  Joy: Nothing. I'm a passenger.
* It's how Terry has it. We share.
  Joy: Then I've been up the pair of you.
* ...
  Joy: Both sides.
- Reet: She does this to the bus driver.
Joy: He wants telling.
... 1
Joy: And what's that in front?
Reet: That's a gap, Mum. That's for safety.
Joy: That's a parking space.
... near waterloo-bridge 30
~ sound("rockets-going-up-both-sides-of-the-river")
Reet: Oh, look at that one, Mum! Look at it go!
Joy: I don't care for fireworks. They're not going anywhere.
Reet: Well, what have I brought you out for?
Joy: Egg and chips.
-> new_years_eve

=== new_years_eve ===
... 2
* Did you work New Year's Eve, 1979?
  Reet: Here we go. Butter asks everybody that. We've had the gas man in tears.
* Anybody ever throw a sandwich at you?
  Reet: Don't start. It's all I hear in there, Mum. New Year's Eve, 1979.
* ...
  Reet: Go on, Butter, ask her. You've asked everybody else. New Year's Eve, 1979.
- Joy: I was working.
Reet: You never said!
Joy: I told you. I had a couple of fellas in the back.
Reet: You said a courting couple.
... 2 #hold
Joy: Well, they were. #hold
... 4 #hold
Reet: What did they look like? #whisper
Joy: Tall one, with an umbrella. Little one in a yellow scarf, and he can't stop laughing.
Reet: That's Mr Prewitt! That's Laurie! Mum, I told you about the wall! #shout #hold
Joy: You said you'd got trouble with a wall. I thought it was damp.
-> which_of_us

=== which_of_us ===
... 3
Joy: Caledonian Road. The tall one gets in, and he starts a stopwatch.
Joy: And he tells me how to drive. Every turn. From the back seat!
Reet: That must have been awful for you.
Joy: It was.
... 1
Joy: Shocking route. I've took people round the houses. I'd never had one do it to me. #hold
Joy: I'm looking at the meter, and I'm thinking, which of us is being robbed?
... 2
Joy: So I put me light on.
* With people in?
  Joy: That's what it was for.
* I know. You wouldn't stop.
  Joy: I had people in.
* ...
  Joy: You've gone all over the road, look.
- Reet: What did you want your light on for?
Joy: They had hold of each other's hands. #hold
... 3 #hold
Joy: Nobody looks in an empty cab. #hold
... 3 #hold
Joy: Every bugger in London had his arm out. I had a sandwich thrown at me. #hold #clean Every so-and-so in London had his arm out. I had a sandwich thrown at me.
Reet: Cheese and pickle!
Joy: How d'you know that? #hold
Reet: It's on the wall! How do you know? #hold
Joy: I had it with me tea.
-> he_said_right

=== he_said_right ===
{ on_road("Adam Street") or been_past("adam-street") or been_past("york-buildings"): -> then_right }
{ not on_road("Strand"):
  ... street-strand 60
}
Joy: And then it's, "Right, Adam Street."
Reet: Right, Butter! #shout
Joy: Left!
Reet: You said right!
Joy: He said right. He come in the other end.
Reet: Well, which is it?
Joy: It's right. Go left.
-> this_one

// The Strand can stand still for five minutes. Better to sit there and be told about your left foot than to put the lights out in a queue.
=== this_one ===
{ on_road("Adam Street") or been_past("adam-street") or been_past("york-buildings"): -> then_right }
~ waits = waits + 1
... junction adam-street 30
{ metres_left() > 985 and waits < 9 and not lost(): -> this_one }
Joy: Here. Left.
... turn adam-street 25
{ took("adam-street"):
  Joy: You're a yard late. He'd have clicked his tongue.
- else:
  Joy: That's not it. That's another ten pence on the clock.
}
-> then_right

=== then_right ===
~ waits = 0
{ on_road("York Buildings") or on_road("Lower Robert Street") or been_past("york-buildings"): -> down_there }
Joy: Now it's right. That's him.
-> the_next_one

=== the_next_one ===
{ on_road("York Buildings") or on_road("Lower Robert Street") or been_past("york-buildings"): -> down_there }
~ waits = waits + 1
... junction york-buildings 30
{ metres_left() > 815 and waits < 6 and not lost(): -> the_next_one }
-> down_there

=== down_there ===
{ been_past("lower-robert-street") and not on_road("Lower Robert Street"): -> missed_it }
{ not on_road("Lower Robert Street"):
  Joy: "Left, York Buildings. And left again, and down." I thought, he's going to do me in.
  ... turn lower-robert-street 40
}
{ not near("lower-robert-street") and not on_road("Lower Robert Street"): -> missed_it }
~ in_there = true
~ cue("gate", true)
{ not on_road("Lower Robert Street"):       // York Buildings is thirty yards long, and uses up the first wait
  ... turn lower-robert-street 15
}
~ tunnel(true)
Reet: Oh, no. They've shut the gate.
Joy: Good.
{ not stopped():
  ... pull over 20
}
-> nobody_comes

=== missed_it ===
{
- stopped():
  Joy: You've missed it. Never mind. This'll do.
- been_past("lower-robert-street"):
  Joy: That was it, back there. Pull in. Anywhere dark.
- else:
  Joy: You've missed it. Pull in. Anywhere dark.
}
{ not stopped():
  ... pull over 25
}
-> nobody_comes

=== nobody_comes ===
Joy: "You may stop here," he says. "Nobody comes."
-> the_dark

=== the_dark ===
~ goal("do lights-off 1 She calls it, from memory")
Joy: Lights.
... lights-off 12
{ not did("lights-off"):
  Joy: They're the ones on the front.
}
~ goal("do mirror-up 1 To the roof")
Joy: Now your mirror.
Reet: What's wrong with it now?
Joy: Nothing. Up. To the roof.
... mirror-up 12
{ not did("mirror-up"):
  Joy: Then look at your feet.
}
{ not stopped():
  Joy: Did he say drive on?
  ... pull over 15
}
... exactly 5 #hold
{ in_there:
  ~ sound("a-drip-on-a-cab-roof")
  ... exactly 3 #hold
}
Reet: What are we doing? #whisper #hold
Joy: Minding our own business. #hold
... exactly 6 #hold
Joy: It went ever so quiet, behind me. #hold
... exactly 3 #hold
Joy: I didn't look. And I didn't not look loudly, neither. #hold
... exactly 5 #hold
Reet: What were they doing? #whisper #hold
Joy: I don't know. I had me mirror up. #hold
... exactly 5 #hold
Joy: And then a hearse come up the other way. #hold
... exactly 1 #hold
Reet: He said nobody comes! #whisper #hold
Joy: It's the only thing he got wrong. #hold
... exactly 1 #hold
Joy: He's seen I've no lights on. So he's put his out, and we've sat there, nose to nose. #hold
... exactly 2 #hold
Reet: Was there anybody in it? #whisper #hold
Joy: He was no trouble. #hold
... exactly 3 #hold
Joy: And the little one laughed. #hold
... exactly 4 #hold
Reet: That's beautiful, that is. #whisper #cry #hold
Joy: It was. He's backed it all the way down to the river, and never touched a wall. #hold
... exactly 3 #hold
Reet: So how d'you know when to go? #whisper
Joy: The tall one coughed.
... 3 #hold
* [Cough.]
  ~ sound("you-coughing-as-politely-as-you-can")
  ... 1
  Reet: Was that him? #scared
  Joy: That was the driver. The tall one did it better.
* ...
  ... exactly 3 #hold
  ~ sound("sixty-a-day-for-forty-years")
  ... 1
  Reet: Was that him? #scared
  Joy: That's me chest.
- ... 1 #hold
~ sound("somebody-in-the-dark-coughing-back")
... exactly 3 #hold
Reet: Then who's that? #whisper #scared
{ in_there:
  Joy: Man for the gate. He thinks we're courting.
- else:
  Joy: Some fella with a dog. He thinks we're courting.
}
Reet: I'm with my mum! #shout #shocked
{ in_there:
  ~ sound("an-iron-gate-being-opened-by-somebody-looking-the-other-way")
}
-> off_he_goes

=== off_he_goes ===
~ cue("gate", false)
... 1
Joy: Lights. And you can have your mirror back. #hold
~ no_goal("lights-off")
~ no_goal("mirror-up")
... lights-on 8
... mirror-down 6
{ did("mirror-down"):
  Joy: There. Now it's right.
}
~ tunnel(false)
{ in_there and not near("hut"):
  Joy: And off he goes. "Left, Savoy Place. Left, Embankment."
}
-> eleven

=== eleven ===
... 3
Joy: Every red light, all night, they'd let go. Looking out of the window, one each side.
Joy: It goes green, and I look round, and they're at it again.
... 3 #hold
Joy: So after Holborn, I stopped stopping.
... 1
Reet: Stopping for what?
Joy: The lights.
Reet: How many?
Joy: Eleven.
Reet: You took my bike away for that! #shocked #hold
Joy: You had nobody in the back.
-> last_left

=== last_left ===
{ near("hut"): -> arriving }
... junction temple-place 60
{ near("hut"): -> arriving }
Joy: "Left, Temple Place."
-> arriving

=== arriving ===
Joy: Slow. It's just along here.
-> kerb

=== kerb ===
{ gives_up: -> the_bus }
Joy: "Set down on right."
... 2
Reet: Yes, Mum. We're home. Where did they get out?
Joy: Here.
... 4 #hold
Reet: This is the hut. #whisper
Joy: I wanted me tea.
... 2
Reet: "So she pulls up here." I tell that! That's my story! #shocked
Reet: "Three teas, and she's dying for a wee!"
Joy: It was my wee.
... 2
Joy: I took them one each, first. They had it over there, by the wall.
Joy: Midnight, that ship's let its horn off. The tall one's gone about a yard in the air.
Joy: He's grabbed hold of the other one, and his tea's gone in the river. Mug and all.
... 2 #hold
Reet: What mug?
Joy: Jubilee.
... 3 #hold
Reet: That's what's on my hook! You said, "Not that one"! #shocked
Joy: Well, there was only the one left.
{ jubilee_found:
  Reet: There's two! It's come up out of the mud! It's in there now, with its brother! #shout
  Joy: Has it been washed?
}
Reet: Forty-eight years! I thought it was out of respect!
... 3 #hold
Joy: It was. #hold
... 6 #hold
~ sound("the-exact-fare-being-counted-out-twice")
... 3
Reet: Mum! You haven't left a tip!
Joy: I have. The gap's wrong.
{ smooth():
  ~ tip(10, "Reet, while her mum was getting out")
- else:
  ~ tip(6, "Reet, towards some tyres")
}
Reet: I'll do your egg. Mind that step.
~ gets_out("reet")
~ sound("cab-door")
... 3
Joy: How are you feeling?
* Never better, Joy.
  Joy: Pity.
* Bit peaky, now you ask.
  ~ sound("driving-gloves-being-pulled-up-tight")
  Reet: Mum! Out! #outside #shout
* ...
  Joy: No. You've got a good colour.
- ~ gets_out("joy")
~ leaves("a coral lipstick, worn down to the metal")
-> END

=== the_bus ===               // only if she has had enough of you, wherever that is
~ gets_out("joy")
~ gets_out("reet")
... 2
Reet: Which way is it? #outside
Joy: It's a straight road, Rita. #outside
-> END

// ---- When the drive butts in. She has seen it all from the front. Down in the dark, nobody says anything.

=== on_hard_brake ===
{ not down_there or eleven:
  { once:
    - Joy: I braked before you did.
    - Joy: That's where your gap goes. You've had it all in one go.
  }
}
-> DONE

=== on_bump ===
{ not down_there or eleven:
  { once:
    - Joy: That's been there since they had trams.
    - Reet: Ooh. That's my hip.
      Joy: It's my hip. You had it off me.
  }
}
-> DONE

=== on_hard_corner ===
{ not down_there or eleven:
  { once:
    - Joy: Feed it through your hands. You're wringing it out.
  }
}
-> DONE

=== on_red_light ===
{
- last_left:
  { once:
    - Joy: Twelve.
  }
- not down_there:
  { once:
    - Joy: What was your reason for that one?
  }
}
-> DONE

=== on_near_miss ===
{ not down_there or eleven:
  { once:
    - Joy: I saw him from the bridge.
  }
}
-> DONE

=== on_crash ===
{ not down_there or eleven:
  { once:
    - Reet: Mum! Are you all right?
      { your_mirror: Joy: What did I say about that gap? | Joy: There's no call to show off. }
  }
}
-> DONE

=== on_speeding ===
{ not down_there or eleven:
  { once:
    - Reet: There's a camera there, Butter.
      Joy: That used to be a policeman. You could take him an egg.
  }
}
-> DONE

=== on_savoy ===
{ not down_there or eleven:
  { once:
    - Joy: Twenty-five feet. I could do that in me nightie.
      Reet: She did.
  }
}
-> DONE

=== on_airborne ===
{ not down_there or eleven:
  { once:
    - Joy: We'd to find a bridge for that.
  }
}
-> DONE

=== on_lost ===
{ not down_there or eleven:
  { once:
    - Reet: Ooh, I know where this is!
      Joy: Then we're lost.
  }
}
-> DONE

=== on_stuck ===
{ not down_there or eleven:
  { once:
    - Joy: You want to be in the other lane. You wanted to be in it five minutes ago.
  }
}
-> DONE

=== on_smooth ===
{ your_mirror and (not down_there or eleven):
  { once:
    - Joy: That's more like it. Don't smile.
  }
}
-> DONE

=== resume ===
{ once:
  - Joy: As you were.
}
-> DONE

=== lull ===
{ not down_there or eleven:
  { once:
    - Joy: That left foot's looking for the clutch.
      Reet: There's no clutch, Mum. It's electric.
      Joy: I know there's not. Tell the foot.
    - Joy: Does it pull away all right, this?
      Reet: No, Mum.
      Joy: I only asked.
      Reet: You've got your gloves on.
    - Joy: Have you got your slippers on?
      Reet: I come out in a hurry.
      Joy: You had them on Sunday.
    - Joy: The form said, "Name of wife." I put, "Not at present."
    - Reet: She says I talk too much. I says, "Who to?" I says, "When?" I'm on me feet all day!
  }
}
-> DONE

=== gives_up ===
Joy: Pull over. We'll get the bus. At least he'll know where he's going.
-> DONE
