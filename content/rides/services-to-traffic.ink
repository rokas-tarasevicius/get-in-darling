# title: Services to Traffic
# about: A lollipop lady on her way to the Palace for a medal has let four cabs go by and picked yours.
# month: 3
# shift: day
# order: 2
# time: 13:00
# passengers: doreen
# pickup: westminster-bridge-road
# via: westminster-bridge, parliament-square
# dropoff: buckingham-palace
# minutes: 7
# goal: arrive-by 42 Investiture at a quarter to two
# goal: avoid red-light She is counting
# satnav: Delay ahead: one lollipop.
# keeps: doreen_let_off
# off: doreen_let_off = true

VAR doreen_let_off = true     // true if you stopped at every crossing for her. false: she has written this cab down a second time
VAR cut_one = false           // this ride only: you went over one, or jumped a light, or hit something, which is all the same thing to her
VAR standing = false          // this ride only: you stopped for the first one
VAR school = "not yet"         // this ride only: "waiting" once we can see them on the grass, "across" once she has got out to bring them over

// She picked this cab on purpose, for something Terry did in 2019. She is not cross about it. She is thorough.
// She sings what she tells children ("And we wait" goes up at the end) and speaks what she means.
// Nobody ever says whose the car with no number was, and she does not wonder about it out loud. She wrote it down. They wrote to her.

Doreen: There you are. I let four go by.
* Were you waiting for me?
  Doreen: I was being particular.
* Is that pole coming in?
  Doreen: It's going out of the window. It likes the air.
* ...
  Doreen: You can stare at the stick. It's had lorries stare at it.
- Doreen: Buckingham Palace. I'm to have a medal at a quarter to two.
~ sound("a-stiff-letter-being-unfolded")
... 2
Doreen: "For services to traffic." I stopped it! Twice a day, forty-four years. #laugh
... 3
Doreen: And then here, "No large items".
... 2
Doreen: It isn't large. It's long.
... 3
Doreen: They said, bring a guest. I said, which class?
-> first_one

=== first_one ===
... 8
Doreen: That's a crossing.
{ not stopped():
  ... stop 18
}
{
- did("stop") or stopped():
  ~ standing = true
  Doreen: And we wait.
- else:
  ~ cut_one = true
  Doreen: That was a crossing.
}
* I can't see anybody.
* { standing } [Wave nobody across.]
  Doreen: Slowly. That one's got a scooter.
* ...
  Doreen: Nobody, you'd say.
- Doreen: There's never nobody on it, darling. There's somebody you haven't seen.
{ standing:
  ... 2
  Doreen: And off we go.
}
-> second_one

=== second_one ===
... 12
Doreen: Here's another.
{ stopped():
  Doreen: That's it. Let the little ones go first.
  -> before_the_bridge
}
... stop 18
{ did("stop"): -> hooting }
~ cut_one = true
Doreen: I saw that.
-> before_the_bridge

=== hooting ===
~ sound("a-van-hooting-behind-you")
... 2
Doreen: And we wait! #shout
Doreen: Don't mind him. I've got him already.
* You'll be late for your medal.
  Doreen: It's a medal. It won't go off.
* Got him where?
  Doreen: Eyes front.
* ...
  Doreen: I've got his mother, as well.
- -> before_the_bridge

=== before_the_bridge ===
... 10
Doreen: They wanted to give me a new stick. I said, there's people on this one.
-> the_bridge

=== the_bridge ===
... near westminster-bridge 75
{
- near("westminster-bridge") or been_past("westminster-bridge"):
  Doreen: No crossings on a bridge. So now we can talk.
- else:
  Doreen: No crossings along here. So now we can talk.
}
... 3
Doreen: You drive this cab every day?
* Every day.
  Doreen: Hm.
* Half of them. It's Terry's as well.
  Doreen: Which one of you waves?
* ...
  Doreen: Take your time. I've got the date.
- ~ sound("tape-peeling-off-a-pole")
... 4
Doreen: Fourteenth of May, 2019. Twenty to nine in the morning. #hold
... 3 #hold
Doreen: This cab. Straight through me. And waved.
* That'll have been Terry.
  Doreen: The children waved back.
* I'm so sorry.
  Doreen: Say it to the brake.
* ...
  Doreen: There was a sausage roll in that hand.
- ... 3
Doreen: Everything that ever went through me, I write it down. Six hundred and four, I've got, under this tape.
* Anybody I'd know?
  Doreen: Two bishops. Not together.
* Who's the worst?
  Doreen: A hearse. And then he came back.
* ...
  Doreen: One was an ice-cream van. With the tune going.
- ... 6
Doreen: I brought a little girl across in 1984. I brought her grandson on Monday. #hold
... 3 #hold
* Did you ever lose one?
  Doreen: One mitten. And they were on a string.
* That's a lot of children.
  Doreen: It's only ever two at a time.
* ... #10s
  Doreen: You want to ask me, and you don't like to. One mitten.
- ... 8
-> the_square

=== the_square ===
... last 1110 120             // the end of the bridge: any sooner and they pull in for nothing
~ school = "waiting"
Doreen: Pull in here. Look at that. #hold
... at parliament-square 180
{ gives_up: -> arriving }
{ not stopped():
  ... stopped 60
}
Doreen: Somebody's left a whole school on the grass.
* You'll miss your medal.
  Doreen: They'll miss their coach.
* [Put the hazards on.]
  Doreen: Now you're learning.
* ...
  Doreen: Hold my letter.
- ~ gets_out("doreen")
~ school = "across"
~ sound("cab-door-shuts")
... 3
~ sound("a-lollipop-tapped-twice-on-the-road")
... 3
~ sound("five-lanes-of-traffic-stopping")
... 3
~ sound("one-cyclist-not-stopping")
... 1
Doreen: I can see you! #outside #shout
~ sound("one-cyclist-stopping")
... 2
Doreen: And we walk! I said we walk! #outside #shout
~ sound("thirty-small-children-running")
... 6
~ gets_in("doreen")
~ sound("cab-door-shuts")
... 2
Doreen: One had stopped before I'd lifted it. That moped. The boy with the map on the front.
~ sound("tape-peeling-off-a-pole")
... 4 #hold
Doreen: And he's not on here. #hold
Doreen: Now that is a well brought-up boy. #happy
* I've met his mum.
  Doreen: Is she tired?
* He's after my job, him.
  Doreen: Does he wave?
* ...
  Doreen: Look at him. Both feet on the floor.
- -> no_number

=== no_number ===
... 12
Doreen: There's one on here I never got. #hold
... 3 #hold
Doreen: Nineteen ninety-six. Great big maroon car. Little flag on the roof. #hold
Doreen: I had thirty infants waving at it. Straight through. #hold
... 2 #hold
Doreen: I went to take the number. It hadn't got one. #hold
* Everybody's got a number.
  Doreen: Not on the front. Not on the back. I ran after it.
* A flag? On the roof?
  Doreen: Like on a sandcastle.
* ...
  Doreen: No. I couldn't work it out either.
- ... 6
Doreen: And then they wrote to me.
... 4
* What are you going to say to them?
  Doreen: So far I've got "Excuse me".
* You can't tell the Palace off.
  Doreen: It was a crossing.
* ...
  Doreen: I've got it written on my glove.
- -> last_one

=== last_one ===
... 85% 60
Doreen: Now I'm not going to say a word. #hold
{ not stopped():
  ... stop 24 #hold
}
{
- did("stop") or stopped():
  Doreen: And I never said a word. #happy
- else:
  ~ cut_one = true
  Doreen: I said I wouldn't, and I haven't.
}
-> arriving

=== arriving ===
Doreen: Just by the gate. Mind my hat.
-> kerb

=== kerb ===
{ late() and not gives_up:
  Doreen: Let them wait. They've kept me since 1996.
}
~ sound("a-pen-lid-coming-off")
... 2
{ cut_one:
  ~ doreen_let_off = false
  Doreen: Fifth of March.
  ... 3
  Doreen: That's twice.
- else:
  ~ doreen_let_off = true
  ~ tip(6, "stopping for nobody")
  Doreen: Nobody comes off here in a day. I'll look at you again at Christmas.
}
{ gives_up: -> the_rest_of_the_way }
* [Get out and stop the traffic for her.]
  ~ gets_out("doreen")
  ~ sound("cab-door-shuts")
  ~ tip(4, "seeing her across")
  ... 2
  Doreen: Arm up. Higher. #outside
  ... 5
  Doreen: You never said "And we walk". #outside
* [Wave.]
  ~ gets_out("doreen")
  ~ sound("cab-door-shuts")
  Doreen: Don't you wave at me. #outside
* ...
  ~ gets_out("doreen")
  ~ sound("cab-door-shuts")
  Doreen: And you wait. #outside
- ... 4
Footman: Is that a large item, madam? #outside
Doreen: It's long. #outside
... 1
Footman: Who shall I say it's for, madam? #outside
... 1
Doreen: They never left a number. #outside #hold
~ leaves("the end of a roll of tape")
-> END

=== the_rest_of_the_way ===               // the traffic never moved, so there is no gate and no footman
~ gets_out("doreen")
~ sound("cab-door-shuts")
... 2
~ sound("a-lollipop-tapped-twice-on-the-road")
... 2
Doreen: And they'll all wait for me. #outside
-> END

// ---- When the drive butts in. She may be out on the road when it does.

=== on_hard_brake ===
{ aboard("doreen"):
  { once:
    - Doreen: Was that a stop, or did you change your mind?
    - Doreen: My hat's in the front with you.
    - Doreen: You'd have had the ice cream out of her hand.
  }
}
-> DONE

=== on_near_miss ===
{ aboard("doreen"):
  { once:
    - Doreen: That one was real! #shocked
  }
}
-> DONE

=== on_crash ===
{ aboard("doreen"):
  ~ cut_one = true
  { once:
    - Doreen: Where's my pen?
    - Doreen: Don't move. I'm writing.
  }
}
-> DONE

=== on_bump ===
{ aboard("doreen"):
  { once:
    - Doreen: We don't go over things, either.
  }
}
-> DONE

=== on_red_light ===
{ aboard("doreen"):
  ~ cut_one = true
  { once:
    - Doreen: I'm going to want more tape.
  }
}
-> DONE

=== on_speeding ===
{ aboard("doreen"):
  { once:
    - Doreen: What does that sign say? Read it out to me.
  }
}
-> DONE

=== on_stuck ===
{ aboard("doreen"):
  { once:
    - Doreen: Don't look at me. I'm not on till ten past three.
  }
}
-> DONE

=== on_lost ===
{ aboard("doreen"):
  { once:
    - Doreen: When you're lost, you stand still and hold somebody's hand.
  }
}
-> DONE

=== on_late ===
{ aboard("doreen"):
  { once:
    - Doreen: You're looking at the clock. Nobody ever ran out from behind a clock.
  }
}
-> DONE

=== on_smooth ===
{ aboard("doreen"):
  { once:
    - Doreen: If I'd brought the stickers, you'd have had one.
  }
}
-> DONE

=== on_savoy ===
{ aboard("doreen"):
  { once:
    - Doreen: Don't do that in front of infants. They'll all want one.
  }
}
-> DONE

=== resume ===
{ aboard("doreen"):
  { once:
    - Doreen: Are we all here? Good.
    - Doreen: Now then.
  }
}
-> DONE

=== lull ===
{
- school == "waiting":               // stuck in the queue for the square, with the school in sight
  { once:
    - Doreen: There's a teacher there, counting heads. She keeps getting twenty-nine.
    - Doreen: There's the other one. He's up a statue.
  }
- aboard("doreen") and (school == "not yet" or no_number) and not last_one:
  { once:
    - Doreen: Twenty past three's the worst. They've been good all day.
    - Doreen: Can you see out of the back? Not past this hat, you can't.
    - Doreen: The man at the bank asked me what I do. I said, "I stop."
  }
}
-> DONE

=== gives_up ===
{ cut_one:
  ~ doreen_let_off = false
}
{ aboard("doreen"): Doreen: I'll walk. I'm good at it. }
-> DONE
