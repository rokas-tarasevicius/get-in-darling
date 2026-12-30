# title: Shaking Hands
# about: Wilf can't see, can't stand cabbies, and has been catching them out by ear for years. Tonight something catches him.
# month: 7
# shift: night
# order: 1
# time: 21:15
# passengers: wilf
# pickup: wigmore-street
# via: wells-street, berwick-street
# dropoff: maisies-door
# minutes: 7
# nav: off
# weather: heat
# goal: scenic berwick-street Wells Street, then Berwick Street. He'll know
# satnav: By the right way.

// He is right about every road and wrong about every person, and he never finds out about the second half.
// He wants to be cheated. An honest driver ruins his evening. Every street knot below is a real street, so he is right whatever they do.
// The man in 1988 was Terry. Wilf's facts about him are right (the wheeze, the story told twice). What he "looked like" is not.
// What the two on the stairs were doing there is as much as he knows. He has worked out who they were. Do not put him right.
// Clues other rides lean on: shake hands with the door; New Year's Eve 1979; a laugh like a dropped tray; a voice like a bank manager; one E flat.
// "Some bastard had it away" is Sidney (the-hand), who put it back at half past three this afternoon. The driver can see it from the cab.
// The rule for the beard: he is wrong, and he stays wrong. He never finds out.

VAR caught = 0             // this ride only: how many times he has got us in the book
VAR named = false          // this ride only: you told him it was Terry

Wilf: Get them windows down. All of them. I can't see a thing in here.
~ sound("every-window-in-the-cab-going-down")
~ sound_on("a-hot-friday-night-through-four-windows")
* Where to?
  Wilf: That's how the last one started.
* Evening.
  Wilf: We'll see.
* ...
  Wilf: Don't you smirk at me.
- Wilf: Greek Street. Down Wells Street, down Berwick Street, and round. And I'll know.
... 6
Wilf: I've just touched up the piano in that hall. In the interval.
Wilf: I never stop for the second half. They only knock it out again.
... 10
-> paddington

=== paddington ===
Wilf: Nineteen eighty-eight, I got in a cab on that same corner. "Greek Street," I said.
Wilf: He took me by way of Paddington. He thought I'd not know.
* How did you know?
  Wilf: I could smell it.
* Maybe there was a road up.
  Wilf: There was. It went up to Paddington.
* ...
  Wilf: I could smell Paddington!
- Wilf: Four pound twenty. And I tipped him. #angry
... 3
* What did he look like?
  Wilf: Tall. Ginger.
* Did you get his badge number?
  Wilf: I got his breathing.
* ...
  Wilf: You want to know who it was. So do I.
- Wilf: He wheezed. And he told me one story twice, and it were better the second time.
* That sounds like Terry.
  ~ named = true
  Wilf: Terry what? I've had this page ready for years. #happy
  ~ sound("dots-being-pricked-in-a-little-book")
* That could be anybody.
  Wilf: They all say that. You've all heard of him, and none of you's met him.
* ...
  Wilf: I can hear you knowing who it is.
- ... 4
Wilf: So I learned the lot, by ear. I've been catching you out ever—
~ sound("a-pelican-crossing-beeping")
Wilf: That's flat. #hold
... 2 #hold
Wilf: That crossing. It's been flat since March. I've written to them.
-> the_beard

=== the_beard ===
{ gives_up: -> arriving }
... 8
Wilf: You've got a beard.
* I haven't.
  Wilf: You want to look in a mirror.
* [Stroke your chin.]
  Wilf: I can hear you stroking it.
* ...
  Wilf: It's nowt to be ashamed of.
- -> by_ear

=== by_ear ===
{ gives_up: -> arriving }
... 8
{ not been_past("berwick-street"):
  Wilf: Now. Not a word till Berwick Street. I'm listening for you to try something.
  ~ goal("avoid horn Not a sound. He's listening")
  ... near berwick-street 110
  { not winning("horn"):
    Wilf: Was that you? That were a B flat.
  }
  ~ no_goal("horn")
}
{
- near("berwick-street") or on_road("Berwick Street"):
  Wilf: Berwick Street. That's the fish. They went home at five, and it didn't.
- been_past("berwick-street"):
  Wilf: That were Berwick Street, back there. That were the fish.
- not lost():
  Wilf: We're not there yet. I've tuned pianos quicker than this.
  -> cheshire
- else:
  ~ caught = caught + 1
  Wilf: This is never Berwick Street. There's no fish. #happy
  ~ sound("dots-being-pricked-in-a-little-book")
}
... 3
{ caught == 0:
  -> the_right_way
- else:
  -> got_you
}

=== the_right_way ===
Wilf: You've come the right way. #sad
* Sorry.
  Wilf: No, no. It's not your fault.
* You sound disappointed.
  Wilf: I'd got my book out and everything.
* ...
  Wilf: Not so much as a wiggle.
- -> cheshire

=== got_you ===
Wilf: I've got you in the book. I've got you in dots. #happy
* It was a short cut.
  Wilf: They're all short cuts. I've twelve pages of short cuts.
* I was testing you.
  Wilf: How did I do? #smug
* ...
  Wilf: Not even a sorry. Oh, you're good. #happy
- -> cheshire

=== cheshire ===
{ gives_up: -> arriving }
... 8
Wilf: My daughter wants me in Cheshire. She's got a garden.
... 3
Wilf: I've been and listened to it. There's nothing in it.
... stopped 25
Wilf: Barrister. #whisper
* It's a lad with a kebab.
  Wilf: They've got to eat.
* Spot on.
  Wilf: Criminal law. You can smell the wig.
* ...
  Wilf: It's the aftershave. I'm never wrong.
- ... 3
Wilf: Liar. #whisper
* Me?
  Wilf: Him. On your left.
* How can you smell a liar?
* ...
  Wilf: Not you. You've only got the beard.
- Wilf: That aftershave used to come home on my wife.
-> two_flights

=== two_flights ===
{ gives_up: -> arriving }
... 64% 45
Wilf: I had the piano at a club in Greek Street. Two flights up. No sign on the door.
Wilf: If you knocked, they knew you were police.
* So how did you get in?
* What if you were police?
  Wilf: Then you knocked.
* ...
  Wilf: You'd have knocked.
- Wilf: There were a brass hand on it. You shook hands with the door.
... 3
Wilf: It were always warm, that hand. There were always somebody just gone up.
... 2
Wilf: Some bastard had it away in 'eighty-six. #clean Somebody had it away in 'eighty-six.
... 5
-> the_tray

=== the_tray ===
Wilf: New Year's Eve, nineteen seventy-nine. I'm halfway through a number. #hold
Wilf: And there's a laugh comes up the stairs. Like somebody's dropped a tray. #hold
... exactly 4 #hold
Wilf: Are you still there?
* I'm listening.
  Wilf: That's my job.
* I know that laugh.
  Wilf: You don't. You're thinking of a tray.
* ...
  Wilf: I can hear you not saying anything. It's very off-putting.
- Wilf: Only nobody's let me past the tray since nineteen eighty-one. And he'd missed his stop. #hold
... exactly 3 #hold
Wilf: Then there's a voice, like a bank manager. He says, "I beg your pardon." To the door. #hold
... exactly 2 #hold
Wilf: And I hit an E flat.
* What's wrong with an E flat?
  Wilf: It were a D.
* It happens.
  Wilf: It does not.
* ...
  Wilf: It's still up there, for all I know. That E flat.
- Wilf: Only wrong note I ever played. #hold
... exactly 4 #hold
Wilf: They came up, the pair of them. They stood by the piano. They only stopped for the one. #hold
Wilf: One of them had a stopwatch going. So I took the time off that. #hold
... exactly 3 #hold
Wilf: I could hear them not dancing. #hold
... exactly 6 #hold
Wilf: It's took me years to work out who they were. #hold
Wilf: A waiter, and a bank manager. He'll have come about the tray. #smug
* I don't think he was a waiter.
  Wilf: Who's telling this?
* That'll be it.
  Wilf: He'd the feet for it.
* ...
  Wilf: You're smiling. I can hear the beard.
- -> the_end_of_it

=== the_end_of_it ===
... 3
Wilf: That's it. That's the end. It's shorter than I thought.
-> arriving

=== arriving ===
Wilf: Just here. It's the door there's nobody coming out of.
-> kerb

=== kerb ===
{
- caught == 0 and named:
  Wilf: One word, I've wrote. "Terry." Not a single street. #sad
  ~ tip(4.2, "not one wrong turning. It's ruined his night")
- caught == 0:
  Wilf: I've not wrote a thing. Feel that. It's smooth. #sad
  ~ tip(4.2, "not one wrong turning. It's ruined his night")
- caught == 1:
  Wilf: One wrong turning. I'll read that again when I'm in bed. #happy
  ~ tip(5, "one wrong turning")
- else:
  Wilf: I've had to turn over! I've not had to turn over in years! #happy
  ~ tip(8, "two pages of wrong turnings")
}
{ named:
  Wilf: And I'm four pound twenty short. You can get it off Terry.
  ~ tip(-4.2, "Terry owes you four pounds twenty")
}
{ gives_up: -> his_own_way }
... 3
Wilf: Hang on. There's four screw holes. I put my palm on them, going past.
* There's something on that door.
  Wilf: Four holes. I've just told you.
* It's dark in that doorway.
  Wilf: Is it? You be careful, then.
* ...
  Wilf: My daughter says I'm to wash my hands after.
- ~ gets_out("wilf")
~ sound("cab-door")
... 2
~ sound("a-hand-feeling-its-way-along-a-wall")
... 3
Wilf: Drainpipe. #outside
... 2
Wilf: Door. #outside #hold
... 3 #hold
~ sound("a-scream-they-can-hear-on-shaftesbury-avenue")
... 4 #hold
Wilf: Some bastard's put it back! #outside #shout #clean Somebody's only gone and put it back!
... 3 #hold
Wilf: It's warm. #outside #whisper
... 3 #hold
* [Get out and shake it.]
  ~ sound("cab-door")
  ... 4 #hold
  Wilf: That's me you've got. #outside
  ... 3 #hold
  Wilf: You've shaved! #outside #shocked
* Who put it back?
  Wilf: I don't know. He's put it on straight. #outside
  ... 2 #hold
  Wilf: It were never straight. #outside
  ... 3 #hold
  Wilf: Cowboys. #outside
* ... #12s
  ~ sound("somebody-shaking-hands-with-a-door")
  ... 3 #hold
  Wilf: Go on, get off home. And not by Paddington. #outside
- ~ sound_off("a-hot-friday-night-through-four-windows")
~ leaves("a page of a little book, all dots")
-> END

=== his_own_way ===
// He gave up on us somewhere else, so there is no door here. He finds it later, without us.
~ gets_out("wilf")
~ sound("a-white-stick-tapping-along-the-pavement")
... 3
Wilf: If I'm not in Greek Street by Christmas, try Paddington. #outside
~ sound_off("a-hot-friday-night-through-four-windows")
~ leaves("a page of a little book, all dots")
-> END

// ---- When the drive butts in. First the right way, which upsets him.

=== on_street_cavendish_square ===
{ not two_flights:
  { once:
    - Wilf: It's hollow, is this. There's a car park under it.
  }
}
-> DONE

=== on_street_mortimer_street ===
{ not two_flights:
  { once:
    - Wilf: Mortimer Street. It were all sewing machines. Now it's all coffee machines. It's the same note.
  }
}
-> DONE

=== on_street_wells_street ===
{ not two_flights:
  { once:
    - Wilf: Wells Street. They've resurfaced it. I'd only just learned it.
  }
}
-> DONE

=== on_street_wardour_street ===
{ not the_tray:
  { once:
    - Wilf: Wardour Street. That's a hen party. That's another hen party. They've met.
  }
}
-> DONE

=== on_street_dean_street ===
{ not the_tray:
  { once:
    - Wilf: Dean Street. That's four hundred people telling each other they can't hear.
  }
}
-> DONE

=== on_street_soho_square ===
{ not the_tray:
  { once:
    - Wilf: Soho Square. It's a hot night. You can hear them lying down.
  }
}
-> DONE

// ---- And the wrong way, which makes his evening.

=== on_street_poland_street ===
{ not the_tray:
  { once:
    - ~ caught = caught + 1
      Wilf: Poland Street. You went down Poland Street to see if I'd notice. #happy
      ~ sound("dots-being-pricked-in-a-little-book")
  }
}
-> DONE

=== on_street_harley_street ===
{ not the_tray:
  { once:
    - ~ caught = caught + 1
      Wilf: Harley Street. You can tell what it costs. There's nobody coughing.
      ~ sound("dots-being-pricked-in-a-little-book")
  }
}
-> DONE

=== on_street_great_portland_street ===
{ not the_tray:
  { once:
    - ~ caught = caught + 1
      Wilf: Great Portland Street. That's one man, hoovering a showroom. That's not on the way. #happy
      ~ sound("dots-being-pricked-in-a-little-book")
  }
}
-> DONE

=== on_street_regent_street ===
{ not the_tray:
  { once:
    - ~ caught = caught + 1
      Wilf: Regent Street. They've shut, and they've left the music on. #happy
      ~ sound("dots-being-pricked-in-a-little-book")
  }
}
-> DONE

=== on_street_oxford_street ===
{ not the_tray:
  { once:
    - ~ caught = caught + 1
      Wilf: Oxford Street! It's half shut, and you've gone and found the half that isn't. #happy
      ~ sound("dots-being-pricked-in-a-little-book")
  }
}
-> DONE

=== on_street_great_marlborough_street ===
{ not the_tray:
  { once:
    - ~ caught = caught + 1
      Wilf: That's Liberty's. They built it out of two ships. It creaks. What are we doing at Liberty's? #happy
      ~ sound("dots-being-pricked-in-a-little-book")
  }
}
-> DONE

=== on_street_tottenham_court_road ===
{ not the_tray:
  { once:
    - ~ caught = caught + 1
      Wilf: Tottenham Court Road. It's all glass now. You come back at yourself. #happy
      ~ sound("dots-being-pricked-in-a-little-book")
  }
}
-> DONE

=== on_street_brewer_street ===
{ not the_tray:
  { once:
    - ~ caught = caught + 1
      Wilf: Brewer Street. That's a man on a door, changing feet. That's not on the way. #happy
      ~ sound("dots-being-pricked-in-a-little-book")
  }
}
-> DONE

=== on_street_old_compton_street ===
{ not the_tray:
  { once:
    - ~ caught = caught + 1
      Wilf: Old Compton Street. That's the wrong end. I come in from the top. #happy
      ~ sound("dots-being-pricked-in-a-little-book")
  }
}
-> DONE

=== on_street_frith_street ===
{ not the_tray:
  { once:
    - Wilf: Frith Street. One short. I'll let you off. It hurts me to say it. #sad
  }
}
-> DONE

=== on_street_shaftesbury_avenue ===
{ not the_tray:
  { once:
    - ~ caught = caught + 1
      Wilf: Shaftesbury Avenue. That's the smokers. The second half's gone up without them.
      ~ sound("dots-being-pricked-in-a-little-book")
  }
}
-> DONE

=== on_street_charing_cross_road ===
{ not the_tray:
  { once:
    - ~ caught = caught + 1
      Wilf: Charing Cross Road? You've gone clean past it! That's very nearly rude! #happy
      ~ sound("dots-being-pricked-in-a-little-book")
  }
}
-> DONE

=== on_street_marylebone_road ===
{ not the_tray:
  { once:
    - ~ caught = caught + 1
      Wilf: That's six lanes. That's the Marylebone Road. Are we going to Paddington? #happy
  }
}
-> DONE

=== on_street_edgware_road ===
{ not the_tray:
  { once:
    - ~ caught = caught + 1
      Wilf: Edgware Road! That's apple tobacco! Oh, keep going. Keep going. #happy
  }
}
-> DONE

=== on_near_paddington ===
~ reroute("maisies-door")          // where he is going anyway. It gives him the patience to get back from Paddington
{ once:
  - ~ caught = caught + 3
    ~ tip(20, "Paddington. He could smell it")
    Wilf: That's Paddington! I can smell it! I can smell Paddington! I knew it! #happy #shout
    ~ sound("dots-being-pricked-in-a-little-book")
}
-> DONE

=== on_lost ===
{ not the_tray:
  ~ reroute("maisies-door")        // where he is going anyway. The more lost we are the happier he is, so he must not give up on it
}
{ the_tray or not the_beard: -> DONE }
Wilf: This is wrong. Or it's clever. Which?
+ It's wrong.
  Wilf: Now, that's what he should have said.
+ It's clever.
  ~ caught = caught + 1
  Wilf: He said that. He said that in Paddington. #happy
  ~ sound("dots-being-pricked-in-a-little-book")
+ ...
  ~ caught = caught + 1
  Wilf: I'll put "clever".
  ~ sound("dots-being-pricked-in-a-little-book")
- -> DONE

=== on_bump ===
{ once:
  - Wilf: Manhole. Gas.
  - Wilf: Manhole. Water.
  - Wilf: That's not a manhole. What was that? #shocked
}
-> DONE

=== on_hard_brake ===
{ once:
  - Wilf: Don't tell me. Cyclist.
  - Wilf: Don't tell me. Another one.
}
-> DONE

=== on_near_miss ===
{ once:
  - Wilf: I felt the draught off that.
}
-> DONE

=== on_crash ===
{ once:
  - Wilf: That were a bollard. Plastic.
  - Wilf: That weren't plastic. #shocked
}
-> DONE

=== on_savoy ===
{ once:
  - Wilf: We've gone round. Don't tell me we've not gone round. My ears have changed over.
}
-> DONE

=== on_red_light ===
{ not the_tray:
  { once:
    - Wilf: That were still beeping. You went through it beeping. #shocked
  }
}
-> DONE

=== on_wrong_way ===
{ not the_tray:
  { once:
    - Wilf: That's the front of a van. I should be hearing the back. #happy
  }
}
-> DONE

=== on_stuck ===
{ not the_tray:
  { once:
    - Wilf: Lorry, bus, bus, van. You want to be behind the van.
  }
}
-> DONE

=== resume ===
{ once:
  - Wilf: You did that on purpose.
}
-> DONE

=== lull ===
{ the_end_of_it:
  { once:
    - Wilf: You can put the radio on now, if you want.
    - Wilf: I've got another one. It's only got a beginning.
  }
}
{ not the_tray:
  { once:
    - Wilf: What was that? ...That were me. That's my knee.
    - Wilf: That's a party. That's a party. That's a row.
    - Wilf: There's a fridge on that corner wants looking at. It's been labouring since Easter.
  }
}
-> DONE

=== gives_up ===
Wilf: Let us out. I know where I am. I don't think you do.
-> DONE
