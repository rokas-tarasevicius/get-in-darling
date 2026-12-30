# title: On the Other Side
# about: Since June a priest and a rabbi have been trying to tell somebody how Maxie Gold went. It is one line, and neither of them can get to it.
# month: 10
# shift: night
# order: 2
# time: 01:05
# passengers: priest, rabbi
# pickup: strand
# via: glass-theatre
# dropoff: great-russell-street
# weather: fog
# setpiece: hat
# minutes: 7
# keeps: stopped_for_hat
# off: stopped_for_hat = false

// Fast, warm, and hopeless. They have told this so often that each of them has the other one's lines. The laughing is real and it is catching.
// Nothing in here is a clue out loud. The old man in the very good hat, sitting in the Charing Cross Road by the glass theatre at twenty-four
// minutes past one, is Mr Prewitt. Father Moy has admired everybody's costume all the way up, and he admires that one too. Then the punchline.
// Nobody in this cab ever mentions him again, unless the driver does. The driver gets it in about forty minutes, in the next ride.
// You can stop. Nobody suggests it. If you do, two vampires have already helped him to the kerb, and they think you have stopped for laughing.
// The curtain, the light, the oil, the coat and the tune are all there before the last line. Do not play them as if they were anything.
// He is four hundred metres from the end. The joke has to be there when the cab is, so whatever is not the joke is only for people with road to spare.
// "The driver's gone very quiet" is what they tell Bilal in November (not-my-department). They think it is the joke.

VAR stopped_for_hat = false      // true if you stopped for the man in the hat
VAR gone_by = false              // this ride only: the hat was behind you before the joke got there. In front, it is "look at that". Behind, it is "did you see"
VAR seen_him = false             // this ride only: Father Moy has admired him already
VAR at_hat = 0                   // this ride only: metres to go when he came out of the fog

~ cue("hat-car", false)          // it has not got there yet
Rabbi: It's the cab! Declan! It's the same cab! #laugh
Priest: We never told the cab. #shocked
~ sound("cab-door-shuts")
* Never told it what?
  Rabbi: It's asking! Finally! #happy
* Good night, was it?
  Priest: Two sherries.
  Rabbi: Each.
* ...
  Rabbi: Look at that. Four months, and not one question.
- Priest: How Maxie Gold went. We were in the back of this, the three of us. In June.
Rabbi: Great Russell Street, please. We're going to tell you the end.
Priest: We're going to try.
-> the_do

=== the_do ===
... 3
Rabbi: We've been at his memorial. Forty comedians, and not one of them would get off.
Priest: There was a man did eleven minutes on Maxie's shoes.
Rabbi: They don't laugh, you know, comedians. They nod. "That's funny," they go. Like plumbers.
... 2
Priest: That fella's carrying his own head, look. That's good, that is.
Rabbi: Declan.
Priest: They had us up, to say how he went.
Rabbi: We got as far as the eye.
Priest: Don't say "eye" to me. #laugh
Rabbi: We stood on a stage and cried. For six minutes.
Priest: They clapped us off. They thought it was grief.
... 3
Rabbi: Bilal should have been there. He's got a wedding in the morning.
Priest: He's gone home to bed like a Christian.
-> from_the_top

=== from_the_top ===
... 4
Priest: Right. From the top. There's a man dying.
Rabbi: He wrote jokes.
Priest: I'm telling it, Miriam.
Rabbi: Well, you've left out the jokes!
Priest: He wrote jokes. For everybody. Fifty years. And he's dying, and he has the ward ring for a priest.
Rabbi: And a rabbi.
Priest: And an imam. And there's not one of us knows about the others.
Rabbi: And there's one cab.
* This one.
  Rabbi: This one! It's following! #happy
* Get to the end!
  Rabbi: You're as bad as the comedians.
* ...
  Rabbi: Don't look so innocent. It was you.
- -> the_ward

=== the_ward ===
... 2
Priest: So the three of us get to the door of the ward. And I say, "After you."
Rabbi: And I say, "No, after you."
Priest: And then we all went.
... 1
Rabbi: They had to get a porter.
... 3
Rabbi: Four floors, we'd run up. The lift was stuck. I'd got my coat off.
Priest: I'd the oil out.
Rabbi: Why did you have the oil out?
Priest: To save time!
{ time_for(8):
  ... 2
  Priest: Would you look at that zombie. She's giving way to a bus. That's very good.
  Rabbi: Declan. The curtain.
}
... 1
Priest: The nurse draws back the curtain. There's a little light on over him, and there he is.
... 1
Priest: There was nothing of him. You could have posted him.
Rabbi: Eyes shut. Not moving.
... 3 #hold
Priest: And I thought, we've missed him. #hold
... 4 #hold
Priest: And he opened one eye. #hold
... 1 #hold
~ sound("father-moy-laughing-without-making-a-noise")
... 4 #hold
~ sound("father-moy-making-a-noise")
... 2
Rabbi: Every time. Every time, he gets to the eye. #laugh
{ metres_left() > 800: -> breathe }          // he is four hundred from the end, and it is four hundred metres of talk from here to him
-> give_it_here

=== breathe ===
* Breathe, Father.
  Priest: I can't. It's in there waiting for me. #laugh
* [Pass him the tissues.]
  Priest: God bless you. It isn't grief. #laugh
* ...
  Rabbi: It's all right, driver. That's him laughing. It's when he goes quiet you ring somebody.
- ... 4
-> give_it_here

=== give_it_here ===
Rabbi: Give it here. You're no good after the eye.
Priest: Take it. Take it off me. #laugh
Rabbi: One eye. All right? And he looks at me.
Priest: No. That was at me.
{ metres_left() > 700: -> whose_eye }       // any nearer to him than that, and there is no time for a row
-> all_in_a_row

=== whose_eye ===
Rabbi: I was in the middle, Declan.
Priest: I was in front of you!
Rabbi: You were in front of the light. I had to come round you.
Priest: He did me first, and then he did you.
Rabbi: I was not second! #shocked
Priest: He'd only the one eye open. He was sharing it out.
{ metres_left() > 900: -> whose_joke }
-> all_in_a_row

=== whose_joke ===
* Whose joke is this?
  Priest: It's his. We're only minding it.
* And then what?
  Rabbi: Don't rush it. He'd five days left, and he didn't rush it.
* ...
  Rabbi: Thank you, driver. Never help a person with a joke.
- ... last 640 60
-> all_in_a_row

=== all_in_a_row ===
... 1
Rabbi: So that's us. End of the bed. All in a row.
Priest: Her with the coat off. Me with the oil.
Rabbi: And Bilal's phone goes. He has it play a tune.
Priest: And the eye's going along the row. #laugh
Rabbi: Don't. I've never got this far. #laugh
~ sound_on("a-rabbi-trying-to-breathe")
{ not seen_him:
  ... near glass-theatre 100
}
Rabbi: And he got to Bilal. And he said— #laugh #hold
{ not seen_him and not did("hat"):
  ... hat 12 #hold
}
{ not seen_him and not did("hat"):          // the lights are against us. Nobody says "did you see" about a man who is still in front
  Priest: Breathe, Miriam. #laugh #hold
  ... hat 40 #hold
}
~ at_hat = metres_left()         // stopping counts within thirty-five metres of him. The traffic lights are fifty on, and her door is four hundred
~ gone_by = did("hat") and at_hat < 395
~ sound_off("a-rabbi-trying-to-breathe")
{
- seen_him:
  Priest: Say it, Miriam. #laugh #hold
- did("hat") and not gone_by:
  Priest: Look at that, sat in the road. In the hat! That's good, that is. #laugh #hold
- else:
  Priest: Did you see that one, sat in the road? In the hat? That's good, that is. #laugh #hold
}
{ did("hat") and not gone_by and not seen_him and stopped() and at_hat > 60 and at_hat - metres_left() < 35:
  ~ stopped_for_hat = true
}
{ not seen_him:
  Priest: That's very realistic. #laugh #hold
}
{ did("hat") and not gone_by and not seen_him and stopped() and at_hat > 60 and at_hat - metres_left() < 35:
  ~ stopped_for_hat = true
}
Rabbi: He said, "Oh, good. The strippers." #laugh #hold
{ stopped_for_hat:
  ~ sound("a-priest-and-a-rabbi-howling")
- else:
  ~ sound("everybody-in-the-cab-howling-and-that-includes-you")
}
... 3 #hold
... stopped 4 #hold
{ (did("stopped-for-hat") and not gone_by and not seen_him) or (did("hat") and not gone_by and not seen_him and stopped() and at_hat > 60 and at_hat - metres_left() < 35):
  ~ stopped_for_hat = true
}
... 2 #hold
{ stopped_for_hat: -> you_stopped }
-> past_the_lights

=== you_stopped ===
~ sound("a-cab-door-in-the-fog")
... 3 #hold
~ sound("two-vampires-saying-up-you-come")
... 4 #hold
~ sound("a-cab-door-in-the-fog")
Rabbi: Look, Declan. We've broken the driver. #laugh
Priest: I had to get out and walk about, the first time. #laugh
-> past_the_lights

=== past_the_lights ===
{ did("stopped-for-hat"):
  ~ stopped_for_hat = true
}
... 3
Priest: "The strippers." #laugh
... 1 #hold
~ sound("father-moy-making-a-noise")
... 5 #hold
Rabbi: Bilal was on the floor. We could only see his hat. #laugh
Priest: The nurse came running. She thought it was the end. #laugh
* { stopped_for_hat } There was a man in the road.
  Priest: There was! Wasn't he good? #laugh
* What did Maxie do?
  Rabbi: He didn't laugh.
* [Wipe your eyes.]
  Rabbi: Now, that's laughing. That's an amateur. Lovely. #happy
* ...
  Rabbi: The driver can't speak. Look at those shoulders. #happy
- ... 2
Rabbi: Maxie just nodded.
Priest: "That's funny," he said.
... 11
Priest: The driver's gone very quiet.
Rabbi: It's gone in. Leave it.
-> arriving

=== arriving ===
Rabbi: Anywhere here. By the bicycle with no wheels.
-> kerb

=== kerb ===
... 2
Priest: He lasted till the Thursday.
Rabbi: We went in every night. He gave us notes.
Priest: "Slower on the door."
Rabbi: He wanted to see it in a different order.
... 4 #hold
Rabbi: And Thursday, he didn't open the eye. #hold
... 5 #hold
Priest: So Bilal said it. #hold
... 5 #hold
Rabbi: We nodded. #hold
... 8 #hold
Priest: God forgive me, it was better with me last.
... 2
* You got to the end.
  Rabbi: We did, didn't we? In a cab! Forty comedians, and it's in a cab. #happy
* I'm having that.
  Rabbi: You can have it. Slower on the door.
* ... #10s
  Rabbi: Look. It's nodding. #happy
- ~ tip(8, "you let them get to the end")
{ gives_up: -> from_here }
Rabbi: Come up and have a coffee, Declan. You've Mass at eight. You can't go in with that face on.
~ gets_out("rabbi")
~ gets_out("priest")
... 2
Priest: After you. #outside
Rabbi: No, after you. #outside
~ sound("two-people-stuck-in-a-front-door")
... 3
Rabbi: Breathe in, Declan. #outside
~ sound("a-front-door-shutting")
... 8 #hold
~ leaves("an order of service. Somebody has timed the shoes")
-> END

=== from_here ===               // they have had enough of you, and her front door is somewhere else
Rabbi: It's only up there, Declan. We can laugh on the way.
~ gets_out("rabbi")
~ gets_out("priest")
... 2
Priest: After you. #outside #again
Rabbi: No, after you. #outside #again
... 5 #hold
~ leaves("an order of service. Somebody has timed the shoes")
-> END

// ---- When the drive butts in. They are telling a joke, and you are trying to kill them.

=== on_progress_85 ===              // a hundred metres past him, and the joke is late
{ aboard("priest") and did("hat") and not all_in_a_row:
  { once:
    - ~ seen_him = true
      Priest: Did you see that one, sat in the road? In the hat? That's good, that is.
      Priest: That's very realistic.
  }
}
-> DONE

=== on_hard_brake ===
{ aboard("rabbi") and not past_the_lights:
  { once:
    - { the_ward: Rabbi: Not now! He's got to the door! #shout | Rabbi: Careful! We haven't told anybody yet! #shout }
    - { give_it_here: Priest: Go back to the eye. No. Don't go back to the eye. #laugh }
  }
}
-> DONE

=== on_bump ===
{ aboard("rabbi") and not past_the_lights:
  { once:
    - Priest: Mind my ribs, driver. I'm using them. #laugh
  }
}
-> DONE

=== on_hard_corner ===
{ aboard("rabbi") and not past_the_lights:
  { once:
    - Rabbi: That's my beret, Declan. You're sitting in my beret.
  }
}
-> DONE

=== on_near_miss ===
{ aboard("rabbi") and not all_in_a_row:
  { once:
    - Rabbi: If you kill us now, nobody will ever know the end! #shout
  }
}
-> DONE

=== on_crash ===
{ aboard("rabbi") and not past_the_lights:
  { once:
    - { the_ward: Priest: Are we alive? Good. So he's in the bed. | Priest: Are we alive? You'd think one of us would know. }
  }
}
-> DONE

=== on_red_light ===
{ aboard("rabbi") and not all_in_a_row:
  { once:
    - Rabbi: The comedians had a red light. That didn't stop them either.
  }
}
-> DONE

=== on_speeding ===
{ aboard("rabbi") and not all_in_a_row:
  { once:
    - Rabbi: Don't rush, driver! We haven't got to the end!
  }
}
-> DONE

=== on_savoy ===
{ aboard("rabbi") and not all_in_a_row:
  { once:
    - Priest: Did we go round? Or was that the sherry?
  }
}
-> DONE

=== on_airborne ===
{ aboard("rabbi") and not all_in_a_row:
  { once:
    - Priest: We were very nearly at work there, Miriam.
  }
}
-> DONE

=== on_lost ===
{ aboard("rabbi") and not all_in_a_row:
  { once:
    - Rabbi: Now you're putting things in the middle as well.
  }
}
-> DONE

=== on_stuck ===
{ aboard("rabbi") and not all_in_a_row:
  { once:
    - Rabbi: Take your time. God knows we are.
  }
}
-> DONE

=== on_street_st_martins_place ===
{ aboard("rabbi") and not all_in_a_row:
  { once:
    - Rabbi: There's a zebra on that crossing.
      Priest: There should be.
  }
}
-> DONE

=== resume ===
{ from_the_top and not past_the_lights:
  { once:
    - Priest: Where was I? #laugh
      Rabbi: Dying.
    - Rabbi: Go on, Declan. Quick, while you're calm.
  }
}
-> DONE

=== lull ===
{ not aboard("rabbi"): -> DONE }
{ past_the_lights:
  { once:
    - ~ sound("father-moy-making-a-noise")
      Rabbi: Declan. #again
      Priest: I'm grand. I'm grand. #laugh
    - Rabbi: Oh, dear.
      Priest: Oh, dear, oh, dear. #laugh
  }
}
{ not all_in_a_row:
  { once:
    - Rabbi: I told it to my sister on the phone. She rang an ambulance.
    - Priest: I tried it in the confessional. I had to give myself something for it.
    - Rabbi: My husband says he doesn't want to know now. He says it can't be worth it.
  }
}
-> DONE

=== gives_up ===
{ aboard("rabbi"): Rabbi: Here will do. We've been trying to get somewhere since June. }
-> DONE
