# title: Get Lost
# about: Gerald has read a Bill for the first time in thirty years, by accident. He has to miss the vote, and it has to be your fault.
# month: 11
# shift: day
# order: 2
# time: 13:50
# passengers: gerald
# cast: Constable = square-constable
# pickup: hut
# via: embankment
# dropoff: parliament
# minutes: 6
# goal: arrive-by 40 They vote at half past two
# keeps: hut_saved, terry_blamed
# off: hut_saved = true
# satnav: Can't get lost. It's the one thing it can't do.

// Fast. Gerald thunders for the back of the hall, always, except about his wife. Then he forgets to.
// Everybody is serious. The whip has thirty-nine people looking at him. The constable would have made a good librarian.
// It really does need forty of them in the room, whichever way they vote. That is why he can't simply vote against it.
// The Bill is his. He does not say so: the whip does. The wax figure has one button, and Reet has never in her life asked anybody if they would like anything.
// His wife believes he is running the country. Every night he tells her they won (division). Nobody says what is the matter with her.
// What you say decides it. Say you will get lost, and they vote early and he misses it, however well you drive. Take the straight road and it is the clock: half past two.
// The constable is a proper stop, so that the cab stands still for him. Gerald gets out to be delayed in person, and then he gets back in.
// What other rides need: Clause 14, the field, thirty-nine. "Stoppages in the Streets" lapsed for the Commons in 2005; you'd have to be a lord.
// "That can be arranged" is how he comes to be one, whichever way the vote goes.

VAR hut_saved = true           // false if you got him there in time: then there were forty of them, and the hut goes to a field
VAR terry_blamed = false       // you gave the whip Terry's name. Twenty-Seven Appearances is the next fare
VAR lost_it = false            // this ride only: you are doing it on purpose
VAR proud = false              // this ride only: you told him you had never been lost in your life
VAR ate = false                // this ride only: you told him to eat it, and he did
VAR fibbed = false             // this ride only: you said something shameful to the whip
VAR foot = false               // this ride only: they are voting already, and the whip has got his foot in the door
VAR hand_up = false            // this ride only: there is still road enough for the constable to stop you on
VAR hush = true                // this ride only: the drive may not butt in just now

~ sound("a-serving-hatch-going-up")
Reet: You've left half your pie. Here. Eat that. #outside
~ sound("cab-door-shuts")
Reet: You're Wednesdays! It's Friday! #outside #shout
Gerald: There's a vote! The Commons, driver! #shout #hold
... 2 #hold
Gerald: No hurry.
* It's five minutes, sir.
  Gerald: Five? Good God. Have they moved it? #shocked
* You've gone a funny colour, sir.
  Gerald: I've been reading. #scared
* ...
  Gerald: None whatever. Do let that bus out.
- -> clause_fourteen

=== clause_fourteen ===
... exactly 2
Gerald: Thirty years I've been an MP, driver. I'd never read a Bill. One doesn't like to pry.
~ hush = false
Gerald: Only, today I hadn't got a plate.
... exactly 2
Gerald: I got halfway across the pie, and there was Clause 14.
~ hush = true
-> gravy

=== gravy ===
~ sound("wet-paper-coming-off-a-pie")
... exactly 1
Gerald: "The cabmen's shelter at Temple Place shall be taken up, and put in a field."
Gerald: Then there's some gravy.
Gerald: "In Northamptonshire. Between the windmill and the toll booth."
... exactly 2
Gerald: "And a representative figure may be installed at the hatch."
... exactly 3
Gerald: That's Reet, driver. They're going to do Reet in wax. #shocked
... exactly 2
Gerald: You press a button, and she says, "Would you like a cup of tea?"
* She's never said that in her life.
  Gerald: Never! She says, "Sit." She says, "Eat that."
* What else does she say?
  Gerald: Nothing! There's only the one button!
* ...
  Gerald: And if you press it again, she asks you again. #scared
- ~ hush = false
... exactly 3
Gerald: Nobody in there's ever asked me what I do. I think they think I'm in drains.
-> a_favour

=== a_favour ===
... exactly 2
~ hush = true
Gerald: There have to be forty of us in the room, or it falls. They've got thirty-nine. #hold
... exactly 2 #hold
Gerald: I'm forty.
* Vote against it, then.
  Gerald: Then there'd be forty of us! It goes through, thirty-nine to me!
* So don't go.
  Gerald: What, on purpose? I'd have to say why! In front of people! #shocked
* ...
  Gerald: I should have had the soup.
- ... 2
Gerald: It would have to be an accident.
... exactly 2
Gerald: It would have to be somebody else's.
... exactly 5 #hold
Gerald: Driver. I wonder whether you could possibly get lost. #hold
* Trafalgar Square, sir. People go round that for days.
  Gerald: Do they? Splendid! What should I be doing? #happy
  -> getting_lost ->
* I've never been lost in my life, sir.
  ~ proud = true
  Gerald: No. No, of course you haven't. Forgive me. #sad
* ... #12s
  Gerald: No. Quite right. I never asked you.
  ... exactly 3
  Gerald: There's a square up there, with lions. I've always found it terribly confusing.
  -> getting_lost ->
- ~ hush = false
-> the_phone

=== getting_lost ===
~ lost_it = true
~ no_goal("arrive-by")
~ goal("scenic trafalgar-square Get lost. It has to be your fault")
~ reroute("trafalgar-square")
->->

=== the_phone ===
... 3
~ sound("a-phone-ringing-inside-a-fleece")
... 1
Gerald: That's the whip. I'll put him on the speaker. Then he's shouting at both of us. #scared
Whip: Gerald. Where are you? #phone
Gerald: I'm in a cab! #shout
Whip: And where is the cab? #phone
Gerald: It's moving! By the time I've told you, it won't be true! #shout
... 1
Whip: I've got thirty-nine people here, on a Friday. Some of them have got trains. #phone
Whip: You were supposed to start it, Gerald. It's your Bill. #phone #hold
... 3 #hold
~ sound("half-a-pie-being-put-down-on-a-phone")
... 1
Gerald: I've put the pie on him. #whisper
* It's your Bill?
  Gerald: One's name comes out of a hat. #whisper
* And you hadn't read it.
  Gerald: No. It had a very nice cover. #whisper
* ...
  Gerald: Yes. I was hoping to work round to that. #whisper
- ~ hush = true
Gerald: A man rang up, and asked if I was fond of windmills. #whisper
... exactly 1
Gerald: I said, well, who isn't? #whisper
... 4
Gerald: My wife likes to hear what we voted on. Every night. I've been making them up. #whisper #hold
... 3 #hold
Gerald: This would have been a real one. #whisper #hold
... 5 #hold
Whip: Gerald? Why does it sound as if I'm in a pie? #phone #hold
Gerald: It's a tunnel! #shout #hold
Whip: There isn't a tunnel! #phone #hold
Gerald: Then we must be lost! #shout #happy
~ hush = false
{ not lost_it and (near("big-ben") or near("parliament")): -> a_very_large_clock }
-> the_river

=== the_river ===
Whip: What can you see? #phone
{ near("trafalgar-square"): -> the_fountain }
Gerald: A river! #hold
Whip: Which way is it going? #phone #hold
Gerald: Both. It's tidal. I shouldn't like to commit myself.
-> put_the_driver_on

=== the_fountain ===           // he said yes, and you were quick
Gerald: A fountain! #hold
Whip: Which way is it going? #phone #shocked #hold
Gerald: Up. Then down. I shouldn't like to commit myself.
-> put_the_driver_on

=== put_the_driver_on ===
~ sound("thirty-nine-people-groaning-down-the-phone")
... 1
Whip: Put the driver on. #phone
* I think it's that way, sir.
  ~ fibbed = true
  Whip: Which way? You think what's which way? #phone #angry
  Gerald: The driver's pointing at Lambeth!
* What's it look like, this Parliament?
  ~ fibbed = true
  Whip: It's on the brown sauce! It's on every bottle of brown sauce in Britain! #phone #shout
  Gerald: I have that with the pie. One never looks.
* Four minutes, sir. It's a straight road.
  Whip: Thank God. Somebody who knows where they are. #phone
  Gerald: Oh, driver. #whisper #sad
  -> found ->
* ...
  Whip: Hello? Gerald, is there a driver? #phone
  Gerald: There's a head! It isn't saying anything!
- { fibbed:
  ... 2
  { lost_it:
    Gerald: Did that hurt? #whisper
  - else:
    Gerald: You said you'd never been lost in your life. #whisper #happy
    -> getting_lost ->
  }
}
{ not lost_it: -> straight_on }
Whip: Stay on the line. I'm going to talk you in. #phone
-> lions

=== found ===                 // you have told him the truth, so that is where we are going
{ lost_it:
  ~ no_goal("scenic")
  { clock() < 848:
    ~ goal("arrive-by 24 They vote at half past two")
  - else:
    ~ goal("arrive-by 18 They vote at half past two")
  }
  ~ reroute("parliament")
}
~ lost_it = false
->->

=== lions ===
... near trafalgar-square 280
{ near("trafalgar-square") or been_past("trafalgar-square"): -> four_of_them | -> a_shop }

=== four_of_them ===
~ reroute("parliament")
Whip: What can you see now? #phone
Gerald: Lions!
... 1
Whip: Lions? #phone #shocked
Gerald: Four of them. They're lying down. I think they've eaten.
... 2
Whip: There's a man on a column. Which way is he looking? #phone #hold
Gerald: Away. I think he's embarrassed. #hold
Whip: He's looking at us! He's been looking at us since 1843! Go where he's looking! #phone #shout
* He's only got the one good eye, sir.
  Gerald: The driver says he's only got the one eye!
  Whip: Well, it's pointing at us! #phone #shout
* He keeps moving, sir.
  Gerald: The driver says he keeps moving!
  Whip: He's a statue! #phone #shout
* ...
  Gerald: The driver won't look at him. I think there's been a row.
- -> show_of_hands

=== a_shop ===                 // you went some other way to be lost, which is fair
~ reroute("parliament")
Whip: What can you see now? #phone
Gerald: A shop!
Whip: What sort of a shop? #phone
Gerald: Shut! #happy
~ sound("thirty-nine-people-groaning-down-the-phone")
-> show_of_hands

// Members of Parliament, with nothing to do. Twenty to nineteen is by one, and so is the end. Nobody points it out.
=== show_of_hands ===
{ near("big-ben") or near("parliament"): -> a_very_large_clock }
... 12
{ near("big-ben") or near("parliament"): -> a_very_large_clock }
Whip: We've had a show of hands, Gerald. You're to go left. Twenty to nineteen. #phone #hold
* Is that their left, sir, or mine?
  Gerald: The driver wants to know which left! #hold
  Whip: There's only one left! #phone #shout #hold
  ~ sound("thirty-nine-people-disagreeing-down-the-phone")
  ... exactly 4 #hold
* We're facing the other way, sir.
  Gerald: The driver says we're facing the other way! #hold
  Whip: Then it's right! #phone #shout #hold
  ~ sound("nineteen-people-cheering-down-the-phone")
  ... exactly 4 #hold
* ...
  Gerald: The driver's abstaining! #hold
  Whip: Not another one! #phone #tired
- -> a_very_large_clock

=== straight_on ===
{ near("big-ben") or near("parliament"): -> a_very_large_clock }
... 5
Gerald: You mustn't mind me. You've a badge to think of. #whisper
... 4
Gerald: It does get bigger, doesn't it? One keeps hoping it won't. #whisper #sad
* Eat that, sir.
  ~ ate = true
  ... 2 #hold
  Gerald: Yes. Thank you. #whisper
  ~ sound("a-big-man-eating-a-pie-because-he-was-told-to")
  ... 4 #hold
* I could still take a wrong turning.
  Gerald: Could you? Is there one? #whisper #happy
  -> getting_lost ->
  -> lions
* ...
  Gerald: No. Eyes on the road. #whisper
- -> a_very_large_clock

=== a_very_large_clock ===
... near big-ben 240
~ hush = true
{ metres_left() > 160 and clock() < 880 and not gives_up:      // not if he has had enough of you already
  ~ hand_up = true
  ~ reroute("old-palace-yard")
}
{
- lost_it:
  ~ foot = true
  Whip: They're voting early, Gerald! Nobody could think of anything else to say! #phone
  Whip: I've got my foot in the door. My actual foot. Where are you? #phone
- clock() < 868:
  Whip: Half past two, Gerald, and they lock the doors! Where are you? #phone
- else:
  ~ foot = true
  Whip: They're voting, Gerald! I've got my foot in the door. My actual foot. Where are you? #phone
}
Gerald: I'm not certain. I can see a very large clock. #hold
... 3 #hold
Whip: What does it say? #phone #whisper #hold
... 1 #hold
Gerald: It doesn't say anything. It's only got the time on it. #hold
... 3 #hold
Whip: That's us, Gerald. #phone
-> the_fifth

=== the_fifth ===
{ hand_up:
  ... exactly 11
  { lost_it:
    Gerald: You mustn't blame yourself, driver. It's very big. #whisper
  - else:
    Gerald: I did hope they might have moved it. #whisper #sad
  }
  ... near old-palace-yard 45
  Gerald: There's a policeman with his hand up! We shall have to stop! #happy
  ... at old-palace-yard 90
- else:
  Gerald: There's a policeman coming over, with his hand up! #happy
  ... pull over 20
}
{ stopped():
  ~ gets_out("gerald")
  ~ sound("cab-door")
}
Constable: Won't keep you, sir. #outside
Gerald: Oh, do. #outside #happy
Constable: There's some barrels going in, for the bar. #outside
Constable: Only, it's the fifth of November. We like to have a look. #outside
Constable: It was thirty-six, the first time. We still count them. #outside
* You take your time, officer.
  Constable: That's very decent, driver. People get quite short. #outside
* Is that Parliament, that?
  ... 2 #hold
  Constable: Are you all right, driver? #outside
* ...
  Gerald: I should open every one, officer. I should have a taste. #outside
- Whip: Is that a policeman? Tell him who you are! Gerald! #phone #shout
... 1
Gerald: I suppose I shall have to. #outside #whisper
... 1
Gerald: Stoppages in the Streets, officer! You are directed by order of the House to keep the passages free! #outside #shout
... 1
Gerald: It's never worked before. #outside #whisper #scared
... 3 #hold
Constable: That lapsed for the Commons, sir. 2005. #outside
Gerald: Did it? #outside #happy
Constable: You'd have to be a lord, sir. #outside #hold
... 3 #hold
Whip: That can be arranged. #phone #hold
... 3 #hold
Constable: There. On you go. It's just there, sir. You could walk it. #outside
Gerald: What, and get lost? #outside #shocked
~ gets_in("gerald")
~ sound("cab-door-shuts")
-> arriving

=== arriving ===
Gerald: That's the door, I'm afraid. The one with all the policemen.
-> kerb

=== kerb ===
{ gives_up: -> nowhere }
{ clock() < 870 and not lost_it: -> in_time | -> too_late }

=== in_time ===
~ sound_on("a-bell-ringing-all-over-parliament")
Gerald: That's the bell.
... 2
Gerald: Oh dear. We're in time. #scared
... 2
Gerald: I've never been in time. What does one do?
* Door's jammed, sir. It does that.
  ... 2 #hold
  Gerald: Is it? How badly? #happy
  -> thirty_nine
* You go in, sir. This is you.
  -> forty
* ... #12s
  Gerald: I've got my hand on the handle, driver.
  ... 5 #hold
  Gerald: I'm turning it now.
  ... 7 #hold
  Gerald: It's very stiff.
  -> thirty_nine

=== too_late ===
{ foot:
  ... 2 #hold
  Whip: They've moved my foot, Gerald. #phone
- else:
  ~ sound_on("a-bell-ringing-all-over-parliament")
  Whip: I've had them hold the door, Gerald. I said you were in the lavatory. #phone
  Gerald: Don't move. Don't even breathe. #whisper
}
-> thirty_nine

=== thirty_nine ===
~ hut_saved = true
... 5 #hold
{ not foot:
  ~ sound_off("a-bell-ringing-all-over-parliament")
}
~ sound("a-big-old-door-being-locked")
... 3 #hold
Whip: Thirty-nine. #phone #hold
... 3 #hold
Gerald: Oh dear.
... 2 #hold
Whip: I'm looking at thirty-nine people, Gerald. I want that driver's name. #phone
* Noakes, sir. Terry Noakes.
  ~ terry_blamed = true
  Whip: Noakes. N, O, A, K, E, S. Thank you. #phone
* It's on the plate, sir. By his knee.
  Gerald: I can't read it! It's got gravy on it! #shout
* ...
  Whip: No. I don't suppose you know that, either. #phone
- ~ sound("phone-hangs-up")
... 4 #hold
{ proud and not lost_it:
  Gerald: You said you'd never been lost in your life.
  ... 3 #hold
}
Gerald: My wife will ask me if we won. #hold
* And did you?
  ... 2 #hold
* You did, sir. By one.
  ... 1 #hold
* ... #12s
- Gerald: By one. #whisper
... 3 #hold
Gerald: I generally say ninety. #whisper #hold
... 5 #hold
Gerald: Would you go round again? Slowly. I've only ever seen it running.
{
- lost_it:
  ~ tip(10, "couldn't find Parliament")
- else:
  ~ tip(6, "found Parliament, but not straight away")
}
~ leaves("a Bill, with a ring of gravy round Clause 14")
... 2
~ sound("a-white-glove-on-a-cab-window")
Constable: Did you find it, sir? #outside
... 2 #hold
Gerald: Yes, thank you, officer. It's that one. #happy
-> END

=== forty ===
~ hut_saved = false
... 2 #hold
Gerald: Yes. Quite right. You've been very... prompt. #sad
~ gets_out("gerald")
~ sound("cab-door")
... 3
Gerald: Would you give Reet a message? Say I ate it. #outside
... 2 #hold
Gerald: Say I ate all of it. #outside #hold
~ sound("a-big-man-running-in-the-rain")
... 5 #hold
~ sound_off("a-bell-ringing-all-over-parliament")
~ sound("a-big-old-door-being-locked")
... 3 #hold
Whip: Forty. #phone #hold
... 3 #hold
Whip: He's here! He's on time! What's the matter with him? #phone #shocked
... 3
Whip: Then who's this on the phone? #phone
~ tip(1, "you found it")
{ ate:
  ~ leaves("a telephone, with gravy in it")
- else:
  ~ leaves("a telephone, under half a pie")
}
-> END

=== nowhere ===               // only if they gave up in the last few yards
~ hut_saved = true
... 2
~ gets_out("gerald")
Gerald: Excuse me, madam! What is this? #outside
-> END

// ---- When the drive butts in. All of it helps, once he has asked you. Before that he is a man with a pie.

=== on_bump ===
{ hush or arriving or not aboard("gerald"): -> DONE }
{ not gravy:
  Gerald: Mind the pie!
  -> DONE
}
{ once:
  - Gerald: There goes Clause 9.
  - { put_the_driver_on: Whip: Was that a kerb? #phone | Gerald: Mind the pie! }
}
-> DONE

=== on_hard_brake ===
{ hush or not gravy or arriving or not aboard("gerald"): -> DONE }
{ once:
  - { the_river: Gerald: He's gone in the gravy! #shocked | Gerald: The pie's moved to Clause 20. It's about bollards. }
  - { the_phone: Gerald: Is that a breakdown? #happy }
}
-> DONE

=== on_near_miss ===
{ hush or not the_phone or arriving or not aboard("gerald"): -> DONE }
{ once:
  - Gerald: I think he knew where he was going.
}
-> DONE

=== on_crash ===
{ hush or arriving or not aboard("gerald"): -> DONE }
{ once:
  - { the_phone: Gerald: Was that on purpose? Do we say it was? | Gerald: Never mind me! Is the pie all right? }
}
-> DONE

=== on_airborne ===
{ hush or arriving or not aboard("gerald"): -> DONE }
{ once:
  - { the_river:
      Gerald: I can see the roof! #shocked
      Whip: Whose roof? #phone
    - else:
      Gerald: Was that a short cut? Oh, don't! #shocked
    }
}
-> DONE

=== on_savoy ===
{ hush or not the_phone or not aboard("gerald"): -> DONE }
{ once:
  - { lost_it: Gerald: Is that how it's done? Do it again! #happy | Gerald: Have we forgotten something? #happy }
}
-> DONE

=== on_red_light ===
{ hush or not aboard("gerald"): -> DONE }
{ once:
  - { lost_it: Gerald: That was a red one! Nobody who knew the way would do that! #happy | Gerald: You needn't have gone through that one. I should have been happy to sit. }
}
-> DONE

=== on_speeding ===
{ hush or not aboard("gerald"): -> DONE }
{ once:
  - { a_favour: Gerald: Slower, driver! One can get lost at any speed! | Gerald: There's no hurry! I said no hurry! }
}
-> DONE

=== on_wrong_way ===
{ hush or not the_phone or not aboard("gerald"): -> DONE }
{ once:
  - Gerald: They're all coming the other way! Oh, that's very good. #happy
}
-> DONE

=== on_lost ===
{ hush or not aboard("gerald"): -> DONE }
{ once:
  - { the_phone: Gerald: I don't recognise a thing. This is marvellous. #happy | Gerald: Is this the usual way? }
}
-> DONE

=== on_late ===
{ hush or not the_phone or lost_it or not aboard("gerald"): -> DONE }
Gerald: Are we going to be late? What, really? #whisper #happy
-> DONE

=== on_near_downing_street ===
{ hush or not aboard("gerald"): -> DONE }
{ once:
  - Gerald: I went in there once, by mistake. They gave me Fisheries.
}
-> DONE

=== on_stuck ===
{ hush or not aboard("gerald"): -> DONE }
{ once:
  - { the_phone: Gerald: A traffic jam! Could we get any further into it? #happy | Gerald: Take your time! Everybody take their time! }
}
-> DONE

=== on_smooth ===
{ hush or not the_phone or not aboard("gerald"): -> DONE }
{ once:
  - Gerald: You drive beautifully. Do try not to. #whisper
}
-> DONE

=== resume ===
{ hush or not clause_fourteen or not aboard("gerald"): -> DONE }
{ the_phone and not the_river: -> DONE }
{ once:
  - { the_river: Whip: Gerald? Are you still there? #phone | Gerald: So there I was, reading. }
}
-> DONE

=== lull ===
{ hush or not aboard("gerald"): -> DONE }
{
- the_river and not lost_it:
  { not straight_on: -> DONE }
  { once:
    - Gerald: It's a longer road than I remember. #whisper #happy
    - { found:
        Whip: You said four minutes, driver! #phone
        Gerald: It's only been one!
      }
  }
- the_river:
  { once:
    - Gerald: I've only been lost in there. There's a room with nothing in it but jugs. I've found it twice. #whisper
    - Whip: What's the driver doing? #phone
      Gerald: Frowning! It's most convincing!
      ... 1
      Whip: Convincing? #phone
    - Whip: Can you see anybody? Ask them the way! #phone
      Gerald: There's a pigeon!
      ... 1
      Whip: Which way's it going? #phone
    - Whip: One of them's gone for his train! That's thirty-eight! #phone #shocked
      Gerald: Tell him to get a seat! #happy
      ... 2
      Whip: He's back. It's been cancelled. #phone
    - Gerald: It'll be the fleece, you know. The drains. I opened a flood barrier in it. #whisper
      ... 1
      Gerald: It was meant to stay shut. #whisper
  }
}
-> DONE

=== gives_up ===
{ not aboard("gerald"): -> DONE }
{ the_phone:
  Whip: Thirty-nine, Gerald. Where are you? #phone
  Gerald: I honestly don't know! Stop anywhere, driver! It's perfect! #happy
- else:
  Gerald: Stop anywhere, driver. I haven't the faintest idea where I am. It's perfect. #happy
}
-> DONE
