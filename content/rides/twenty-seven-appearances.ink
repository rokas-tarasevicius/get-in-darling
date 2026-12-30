# title: Twenty-Seven Appearances
# about: Mr Prewitt will not be driven by Terry, who has not passed. So Terry is in the back of his own cab, being examined.
# month: 11
# shift: day
# order: 3
# time: 16:40
# passengers: terry, prewitt
# pickup: gosh-hoarding
# dropoff: john-adam-street
# minutes: 7
# goal: do tunnel 1 The Adelphi. The shouting is not for you

// A duel, and then the dark. Terry is loud because he is losing. Mr Prewitt never needs to be.
// He does not know what year it is, and he knows Noakes. No contractions, ever, until three words in the dark, which are not for Terry.
// "I was learning the points" is Terry borrowing what Mr Prewitt has just lent him. He says it as if it were true. Shelley told the hut in July that he is appealing.
// Every run he sets goes by the front door of the children's hospital. They are real, the turns are right, and nobody points it out until Terry stops in the middle of one.
// The map takes everybody down Harpur Street, past the back of the police station. Terry looks after him there, before either of them has been nice, and neither of them mentions it.
// Terry's daughter Shelley was in there with a hole in her heart. Fifty-six days is eight weeks. Do not let anybody say so.
// Terry has seen the wall. He knows what "and then it goes dark" is. He does not know what it was for until it is happening to him.
// Nobody says what the hand is, or who it is meant for. The mirror goes up because Terry asks. He never calls him sir until the last kerb, and does not notice.
// Mr Prewitt is in 1984 from "How is the child?" on. Terry goes there with him, forgets, and has to get back.
// The tunnel is the end of the road until the van hoots: that is what keeps the cab standing in it. Then the drop-off moves to Savoy Place. Do not wait "at" the tunnel, or it lets go.
// What other rides need: twenty-seven appearances, twenty-one of them this man; March 1984; lights off, mirror up, in Lower Robert Street.
// "You may stop here. Nobody comes." is what he said to Joy there in 1979, word for word (I Put My Mirror Up).
// Fifty-six days from tonight is the thirty-first of December. It really is. Terry will be in Spain, and somebody else will be examined.

VAR terry_blamed = false       // from get-lost: you gave the House of Commons his name
VAR hush = true                // this ride only: the drive may not butt in just now
VAR in_there = false           // this ride only: we are in Lower Robert Street. Otherwise it is wherever you pulled in

Terry: Don't say nothing. I know I'm in the back.
* It's your cab, Terry.
  Terry: You tell him that! He won't get in if I'm driving!
* Where to, sir?
  Terry: Don't you start! He won't get in if I'm driving!
* ...
  Terry: He won't get in if I'm driving. All right?
- Prewitt: Mr Noakes has not passed.
Terry: Forty-one years! I showed him the badge. He asked me where I'd got it. #angry #hold
... 1 #hold
Prewitt: He did not say.
... 2
Terry: Laurie's having a lie-down. Two hours, we said. We drew straws for it. I never saw Reet's.
{ terry_blamed: -> the_commons | -> the_pavement }

=== the_commons ===
Terry: And I've had the House of Commons on the phone! They say I got lost! On the Embankment! #angry
... 1
Prewitt: You were always weak on the Embankment, Mr Noakes.
* Who'd tell them a thing like that?
  Terry: That's what I want to know! It's a straight road!
* That was me, Terry. Sorry.
  Terry: I know it was you! It's a straight road!
* It saved the hut, Terry.
  Terry: I've never been lost in my life! #angry
* ...
  Terry: What's so interesting about the meter?
- -> the_pavement

=== the_pavement ===
~ hush = false
... 2
Terry: And he'll only be picked up from here. Here! Outside that door. Of all the doors in London.
... 1
Terry: I know every inch of that pavement. There was a crack just there, like Italy. #hold
... 1 #hold
Terry: They've put a site office on Italy.
... near harpur-street 40
{ near("harpur-street"): -> his_shoes }
-> the_adelphi

=== his_shoes ===
~ hush = true
Prewitt: One does not go by Harpur Street. #scared #hold
Terry: I know. It's only a nick. Look at your shoes. I'll tell you when. #hold
... near lambs-conduit-street 40 #hold
~ sound("a-police-radio-through-an-open-door")
... exactly 5 #hold
Terry: There. You can look up now. #whisper
... 1 #hold
~ sound("a-waistcoat-being-pulled-straight")
... 1 #hold
-> the_adelphi

=== the_adelphi ===
Prewitt: The Adelphi, driver. Mr Noakes will say how.
~ hush = false
Terry: Mr Noakes won't.
Prewitt: You are breathing, Mr Noakes.
Terry: I've got a machine for it.
... exactly 3
~ hush = true
Prewitt: Mount Pleasant to the Italian Hospital. #hold
Terry: No. #angry #hold
... exactly 3 #hold
Prewitt: You may begin.
Terry: I'm sixty-seven! I'm not doing it!
* Down Rosebery Avenue, sir?
  Terry: Rosebery Avenue? What for, the scenery? #shocked
* Go on, Terry. Show us.
  Terry: I've done it! I did it in 1984, and he never said thank you!
* ... #12s
  Terry: Don't you look at me in that mirror.
- ... exactly 6 #hold
Terry: This isn't for you, Butter. You want Kingsway.
~ hush = false
Terry: Leave on left Mount Pleasant. Forward Elm Street. #whisper
Prewitt: I cannot hear you, Mr Noakes.
Terry: Right Gray's Inn Road! Left Guilford Street! Left Guilford Place! #angry
Terry: Forward Lamb's Conduit Street, right Great Ormond Street, left Queen Square, set down on left! #angry
... exactly 2
Prewitt: Sir.
Terry: I'm not calling you sir.
... exactly 2
Terry: And it's shut! The Italian Hospital shut in 1990!
Prewitt: It was open when I asked you.
-> two_pubs

=== two_pubs ===
... exactly 5
Prewitt: The Lamb to the Queen's Larder. #hold
Terry: That's two pubs!
Prewitt: It is a run.
Terry: It's three hundred yards! Forward Lamb's Conduit Street, right Great Ormond Street, left Queen Square. #hold
Terry: You could do it on your hands and knees! #hold
Prewitt: I believe that you have. #hold
... exactly 2 #hold
Terry: That was my stag night.
-> twenty_one_of_them

=== twenty_one_of_them ===
... exactly 3
Terry: Twenty-seven appearances, I did, and I had him for twenty-one of them. It's supposed to go round!
{ time_for(16):
  ... exactly 2
  Terry: He put me back once for saying good morning. It was four minutes past twelve. #hold
  ... exactly 1 #hold
  Prewitt: Six.
}
{ time_for(40):
  ... exactly 6
  Terry: I took a flask in. He asked me if it was part of the candidate. #hold
  Prewitt: It was the calmer of the two.
}
... exactly 3
-> a_hard_one

=== a_hard_one ===
Terry: Go on, then. Give us a hard one. #happy
~ hush = true
Prewitt: Lloyd Square to the Art Workers' Guild.
Terry: That's not hard! Forward Wharton Street, left King's Cross Road, right Calthorpe Street, forward Guilford Street. #happy
Terry: Left Guilford Place, forward Lamb's Conduit Street, right Great Ormond— #hold
... exactly 5 #hold
Prewitt: Street, Mr Noakes. #hold
... exactly 4 #hold
Terry: They all go that way. #hold
... exactly 3 #hold
Terry: Every one you ever give me. They all go by that hospital. #hold
... exactly 2 #hold
Prewitt: One has to learn the points. #hold
Terry: I thought you had it in for me! #hold
... exactly 3 #hold
Prewitt: You had seventeen parking tickets in your top pocket. #hold
... exactly 3 #hold
Prewitt: They were all for the one street. #hold
... exactly 5 #hold
Terry: I was going there every day. #whisper #hold
... exactly 3 #hold
Prewitt: One cannot learn the points unless one goes there every day. #hold
... exactly 5 #hold
Terry: And then you put me back! March 1984! I was down to twenty-eights! #hold
Prewitt: You required the days. #hold
... exactly 6 #hold
Terry: She was in eight weeks. #whisper #hold
... exactly 5 #hold
Terry: You might have said. #hold
Prewitt: You would have been grateful. #shocked #hold
-> the_child

=== the_child ===
... exactly 6 #hold
Prewitt: How is the child? #hold
... exactly 2 #hold
* She's forty-three, sir.
  Terry: Leave it, Butter. #whisper
* They're very pleased with her, sir.
  ... exactly 2 #hold
  Terry: They are. They're very pleased. #whisper #hold
* ... #10s
  Prewitt: I asked after the child, Mr Noakes. #hold
- ... exactly 3 #hold
Terry: It's Shelley. #whisper #hold
... exactly 1 #hold
Terry: They've let her home. #whisper #hold
... exactly 2 #hold
Prewitt: I understood that there was a hole. #hold
... exactly 2 #hold
Terry: In her heart. They filled it in. #whisper #hold
... exactly 2 #hold
Prewitt: Good. #hold
... exactly 5 #hold
Prewitt: They might do Theobalds Road. #hold
-> went_round

=== went_round ===
... exactly 6 #hold
Terry: It's supposed to go round, though. You're meant to get a different one.
Prewitt: It did go round.
... exactly 2 #hold
Prewitt: I went round with it. #hold
... exactly 9 #hold
Terry: I'm still appealing them tickets. #hold
Prewitt: On what grounds? #hold
... exactly 3 #hold
Terry: I was learning the points. #hold
... exactly 5 #hold
{ time_for(12):
  Terry: She does cabs now, Shelley. She's got her own ramp. #hold
  Prewitt: She is eight weeks old, Mr Noakes. #hold
  ... exactly 1 #hold
  Terry: She's very forward.
  ... exactly 2
}
-> because_it_is_dark

=== because_it_is_dark ===
~ hush = false
... near adam-street 150
~ hush = true
{ gives_up: -> arriving }
Prewitt: And now the last leg, Mr Noakes. Savoy Place, by way of Lower Robert Street.
~ reroute("lower-robert-street")
Terry: What for? There's nothing down there!
Prewitt: Because it is dark.
Terry: It's dark up here! It's November!
... exactly 3 #hold
Terry: That's off our wall, that is. #whisper
* That's the Bat Cave, sir.
  Prewitt: It is named for Robert Adam, driver. He was not a bat.
* You heard him, Terry. Call it.
  Terry: All right! I'm calling it!
* ...
  Terry: I know. I heard him. #whisper
- { gives_up: -> arriving }
{ on_road("York Buildings") or on_road("Lower Robert Street"): -> nobody_comes }
{ not on_road("Adam Street") and not on_road("John Adam Street"):
  ... junction adam-street 90
  { not on_road("Adam Street") and not on_road("John Adam Street"):
    Terry: Left, Adam Street.
  }
}
{ not on_road("John Adam Street"):
  ... junction john-adam-street 40
  Terry: Right, John Adam Street.
}
... junction york-buildings 45
Terry: Left, York Buildings. Then hard left, and down. Full lock. Mind my doors.
-> nobody_comes

=== nobody_comes ===
{ gives_up: -> arriving }
{ not on_road("Lower Robert Street"):
  ... near lower-robert-street 75
  { not near("lower-robert-street") and not on_road("Lower Robert Street"):
    { been_past("lower-robert-street") or lost(): Terry: Round again, Butter. He's writing. #whisper }
    ... near lower-robert-street 150
  }
  ... turn lower-robert-street 30
}
{ gives_up: -> no_tunnel }
{ not near("lower-robert-street") and not took("lower-robert-street"): -> somewhere_dark }
~ in_there = true
-> stop_here

=== somewhere_dark ===        // four minutes of looking for it. Terry would never say why he wants to stop
Prewitt: It is not here, Mr Noakes. #scared
Terry: No. All right. Pull in, Butter. Find him somewhere dark. #whisper
{ not stopped():
  ... pull over 25
}
{ gives_up or not stopped(): -> no_tunnel }
-> stop_here

=== stop_here ===
Prewitt: You may stop here. Nobody comes. #whisper
{ not stopped():
  ... pull over 20
}
{ in_there:
  ~ tunnel(true)
}
-> the_dark

=== the_dark ===
~ goal("do lights-off 1 Because it is dark")
Prewitt: Lights. #whisper
... lights-off 12
{ not did("lights-off"):
  Terry: He means off, Butter. #whisper
}
... exactly 4 #hold
{ in_there:
  ~ sound("a-drip-on-a-cab-roof")
}
... exactly 5 #hold
Terry: He's put his hand out. #whisper #hold
... exactly 2 #hold
Terry: On the seat. #whisper #hold
... exactly 3 #hold
Terry: What is it? D'you want your change? #whisper #hold
... exactly 5 #hold
* There's nobody there, sir.
  Terry: Shut up, Butter. #whisper #hold
* It's not money, Terry.
  Terry: I know it's not money. #whisper #hold
* ... #8s
  Terry: You're looking. #whisper #hold
- ... exactly 4 #hold
Terry: Put your mirror up. #whisper #hold
... mirror-up 12
{ did("mirror-up"):
  Terry: All the way. #whisper #hold
- else:
  Terry: Then shut your eyes. #whisper #hold
}
... exactly 8 #hold
Prewitt: You've been ages. #whisper #hold
... exactly 5 #hold
Terry: Traffic. #whisper #hold
... exactly 7 #hold
{ in_there:
  ~ sound("a-drip-on-a-cab-roof")
}
... exactly 6 #hold
-> somebody_comes

=== no_tunnel ===             // they have had enough, or you would not stop
~ reroute("savoy-place")
-> arriving

=== somebody_comes ===
~ reroute("savoy-place")
~ sound("a-van-hooting-behind-you")
Terry: Lights! Lights! Go on! Go! #shout
~ no_goal("lights-off")
... lights-on 8
~ tunnel(false)
~ sound("a-waistcoat-being-pulled-straight")
{ did("mirror-up"):
  ... 3
  Terry: And put my mirror back how I had it.
  ... mirror-down 6
}
... 2
-> arriving

=== arriving ===
Prewitt: Set down here, driver. By the gardens.
-> kerb

=== kerb ===
... 3 #hold
~ sound("a-pencil-writing-something-down")
... 3 #hold
Prewitt: Fifty-sixes. #hold
Terry: What for, sir? #shocked
{ not the_dark: -> missed_a_turning }
... 3 #hold
Prewitt: You let go early. #hold
... 6 #hold
~ tip(5, "the driver: adequate")
~ gets_out("prewitt")
~ sound("cab-door-shuts")
Terry: Stay there! By that lamp! #shout
Prewitt: I am staying, Mr Noakes. #outside
... 3 #hold
Terry: You say one word, and I'll fucking kill you. #whisper #clean You say one word, and I'll kill you.
* Which word?
  Terry: Any of them.
* About what?
  Terry: That's it. You keep that up.
* ...
  Terry: That's it. That's perfect. You stay like that.
- ... 2
Terry: I'll walk him back. Reet can do him an egg.
~ gets_out("terry")
~ sound("cab-door-shuts")
-> new_years_eve

=== missed_a_turning ===      // they never got as far as the dark
... 2 #hold
Prewitt: You missed a turning.
Terry: Butter missed it! I was calling! #shocked
Prewitt: Then who was listening, Mr Noakes?
... 2
~ gets_out("prewitt")
~ gets_out("terry")
~ sound("cab-door-shuts")
-> new_years_eve

=== new_years_eve ===
... 3
Terry: Fifty-six days. #outside
... 2
Terry: That's New Year's Eve. #outside
... 4 #hold
Terry: What d'you think he'll ask? #outside #scared
~ leaves("a mint wrapper, folded into a perfect square")
-> END

// ---- When the drive butts in. Whatever the cab does, Terry gets the mark for it. Nothing at all from the third run until the last leg is a street away, and nothing from the last leg on.

=== on_hard_brake ===
{ hush: -> DONE }
{ once:
  - Prewitt: That is a mark off, Mr Noakes.
    Terry: I'm not driving! #shocked
  - Terry: Don't write that down! That wasn't me!
}
-> DONE

=== on_bump ===
{ hush: -> DONE }
{ once:
  - Terry: Oi! Half of that's mine!
  - Terry: That's a new one. That wasn't there Tuesday.
}
-> DONE

=== on_hard_corner ===
{ hush or not the_adelphi: -> DONE }
{ once:
  - Prewitt: You are leaning on me, Mr Noakes.
    Terry: I'm not leaning! I'm cornering!
}
-> DONE

=== on_airborne ===
{ hush or not the_adelphi: -> DONE }
{ once:
  - Prewitt: Both feet on the floor, Mr Noakes.
    Terry: I haven't got a floor! #shocked
}
-> DONE

=== on_crash ===
{ hush: -> DONE }
{ once:
  - Terry: That's coming out of your half!
}
-> DONE

=== on_near_miss ===
{ hush: -> DONE }
{ once:
  - Prewitt: Mr Noakes has shut his eyes.
}
-> DONE

=== on_red_light ===
{ hush: -> DONE }
{ once:
  - Terry: That was red!
    Prewitt: You used to say amber, Mr Noakes.
}
-> DONE

=== on_speeding ===
{ hush: -> DONE }
{ once:
  - Terry: That camera's got my number on it! It don't know who's driving!
}
-> DONE

=== on_savoy ===
{ hush or not the_adelphi: -> DONE }
{ once:
  - Terry: I never called that! He never heard me call that!
}
-> DONE

=== on_lost ===
{ hush or not the_adelphi: -> DONE }
{ once:
  - Prewitt: Where are we, Mr Noakes?
    Terry: Ask the driver!
    Prewitt: The driver has not got twenty-seven appearances.
}
-> DONE

=== on_wrong_way ===
{ hush: -> DONE }
{ once:
  - Terry: It's one way, Butter! He'll think I taught you this!
}
-> DONE

=== on_stuck ===
{ hush or not the_adelphi: -> DONE }
{ once:
  - { on_road("Kingsway"):
      Terry: I'd have gone round by Drury Lane.
      Prewitt: You would have been put back.
    - else:
      Terry: This was moving Tuesday.
    }
}
-> DONE

=== on_smooth ===
{ hush or not twenty_one_of_them: -> DONE }
{ once:
  - Prewitt: Who taught this driver?
    Terry: I did.
    Prewitt: Evidently not.
}
-> DONE

=== resume ===
{ hush or not the_adelphi: -> DONE }
{ once:
  - Prewitt: Continue, Mr Noakes.
  - Prewitt: You were about to be wrong, Mr Noakes.
}
-> DONE

=== lull ===
{ somebody_comes:             // a long way round to Savoy Place, and neither of them is going to start
  { once:
    - Terry: Nobody's talking, Butter. Just drive.
  }
  -> DONE
}
{ hush or went_round: -> DONE }
{ once:
  - Terry: That chair of his had a short leg. I used to put a beer mat under it.
    Prewitt: I took off a mark for the beer mat.
}
-> DONE

=== gives_up ===
Prewitt: That will do. The candidate may stand up.
-> DONE
