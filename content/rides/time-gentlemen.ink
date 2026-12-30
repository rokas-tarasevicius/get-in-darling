# title: Time, gentlemen
# about: Three residents of Chadwell Lodge have slipped out after last orders, and somebody is chasing them at eighteen miles an hour.
# month: 5
# shift: night
# order: 2
# time: 22:10
# passengers: sylvia, walter, norman
# pickup: chadwell-lodge
# dropoff: monmouth-street
# minutes: 7
# keeps: walter_stays
# off: walter_stays = true

VAR walter_stays = true       // false if Kofi was lost: nobody who can write it down hears what Walter says, and he goes to Harlow
VAR merle_barred = false      // from a-wanted-man: you dented her bell
VAR des_secret = "kept"       // from a-wanted-man: "told" if you let on to Des that Shaf loosens the screws for him
VAR told = "no"               // this ride only: what you let on about the bus behind. "no", "captured" (they think somebody has taken it) or "lost" (you had just lost it)
VAR asked = false             // this ride only: you know what their own man drives
VAR kofi_with_us = false      // this ride only: he found us

// Played completely straight, in whispers everybody can hear. Nobody in this cab thinks any of it is funny.
// Walter never speaks until the kerb, whatever the drive does to him. Do not give him so much as an "ow".
// Everything Norman asks about (a hole, a boot, a skip) is somewhere to put Walter on Tuesday. He does not say so.
// Whether Kofi catches up is decided by the driving, not by the answers. Easing off only counts if you do.

Norman: Act natural. #whisper
~ sound("bicycle-horn")
... 2
Sylvia: That's only my frame. It's got a horn on it.
* I could see you behind that plant.
  Norman: That is a nine-foot plant. #shocked
* Are you three allowed out?
  Norman: We're not out. We're in bed. #whisper
* ...
  Sylvia: There you are, Norman. That's natural.
- -> last_orders

=== last_orders ===
{ merle_barred:
  ~ sound("cracked-bell")
  Merle: I know that cab! You're barred! #outside #shout
  Norman: We're blown. Drive. #whisper
- else:
  ~ sound("last-orders-bell")
  Merle: Time, gentlemen, please! Haven't you got homes to go to? #outside #shout
  Norman: That's the signal. Drive. #whisper
}
Sylvia: That's Merle. She throws us all out, every night. We're the first that ever went.
{ des_secret == "told":
  Sylvia: Her Des says you can keep a secret. He's told everybody.
}
... 3
Norman: Monmouth Street, driver. There's a coffee bar.
* It'll be shut, sir.
  Norman: Then we'll have the place to ourselves.
* When were you last there?
  Sylvia: 1959.
  Norman: It was open when she left.
* ...
  Norman: Good. Don't repeat it.
- -> todays

=== todays ===
... 4
Norman: Walter's got the map.
Sylvia: Walter's sat on the map.
... 2
Sylvia: That's Walter. He says one thing a day. We've not had today's.
Norman: Don't ask him anything. He'll say "pardon", and that's Friday gone.
-> his_lining

=== his_lining ===
... 5
Sylvia: Mind your corners, there's pins in me. He's doing my lining.
Sylvia: Since October. He does an inch a day. Some mornings there's less than there was.
-> company

=== company ===
... 22% 45
Norman: Nobody look round. We've got company. #whisper
~ goal("lose-tail van Lose him, driver")
Sylvia: It's a little white bus, with all its lights flashing.
... 2 #hold
Sylvia: He's indicating. #hold
Norman: The devil. #whisper
... 5
Norman: Eighteen miles an hour. That's training. #whisper
... 3
{ winning("lose-tail"):
  Sylvia: He's gone. He was ever so far back.
  Norman: That's what he wants us to think.
  ... 3
}
Norman: And our own man never showed.
Sylvia: Young Kofi, off the nights. I couldn't tell you what colour his eyes are.
... 2
{ winning("lose-tail"): Norman: Keep going, driver. Don't let him find us. | Norman: Right, driver. Lose him. }
* What does your own man drive, sir?
  ~ asked = true
  Norman: White minibus. Hazards on, so we'd know him.
  ... 3 #hold
  Norman: Why, have you seen it?
  * * { not winning("lose-tail") } It's behind us, sir.
      ~ told = "captured"
      Norman: They've got our bus! #shocked
      Sylvia: What have they done with Kofi?
      Norman: Best not to know.
  * * { winning("lose-tail") } I've just lost it, sir.
      ~ told = "lost"
      Norman: You've lost our bus? #shocked
      Sylvia: You said to, Norman.
      ... 3
      -> security
  * * Can't say I have, sir.
      Norman: Pity. We could do with him now.
  * * ...
      Norman: No. Nor have we.
  - -
* [Ease off a bit.]
  { winning("lose-tail"): Norman: What are you slowing down for? He'll only find us. | Norman: He's gaining on us! He's doing nineteen! #shocked }
* [Put your foot down.]
  Norman: Flat out, driver!
  Sylvia: Pins, Norman!
* ...
  Sylvia: Driver's having a think. One of us ought to.
- -> the_lights

=== the_lights ===
... stopped 60
{ winning("lose-tail"): -> gone }
-> alongside

=== alongside ===
~ kofi_with_us = true
~ no_goal("lose-tail")
Norman: He's alongside. Eyes front. #whisper
... 2
Kofi: Good evening, Mr Tate. #outside #hold
... 2 #hold
{ told == "captured":
  Sylvia: It's Kofi! They've let him go! #happy
  -> the_door
}
Norman: How does he know my name? #whisper #hold
... 2 #hold
-> how_many

=== how_many ===
Sylvia: How many minibuses have we got, Norman? #hold
... 3 #hold
Norman: One.
{ kofi_with_us: -> the_door }
... 3
-> security

=== gone ===
{
- told == "captured":
  Sylvia: I hope they're being nice to Kofi.
  Norman: He knew the risks.
  -> pull_over
- else:
  Sylvia: I can't see him any more.
  Norman: No. You won't. #smug
  ... 4
  Sylvia: I hope Kofi's not still looking for us.
  { asked: Norman: We'd have spotted him. You can't miss him, I saw to that. | Norman: We'd have spotted him. White minibus. I told him to put his hazards on. }
  ... 4 #hold
  -> how_many
}

=== security ===
Sylvia: Does he know where we're going?
Norman: Certainly not. Security.
... 2
-> pull_over

=== pull_over ===
* [Pull over and wait for him.]
  ... pull over
  { stopped(): -> found }
  Norman: Quite right. Never go back for a man.
* I never saw him.
  Sylvia: You're a bad influence, you are. #happy
* ...
  Norman: Press on. He was a good man.
- -> the_boot

=== found ===
~ kofi_with_us = true
~ no_goal("lose-tail")
~ sound("hazard-lights-ticking")
... 4
Kofi: There you are, Mr Tate. #outside #hold
{ told == "captured":
  Sylvia: Kofi! They've let you go! #happy
}
-> the_door

=== the_door ===
... 1
Kofi: You booked me. It is my night off. I held the door for you. #outside #hold
Kofi: You said, "Thank you, young man", and got in a taxi. #outside #hold
... 3 #hold
Norman: I stand by that.
Sylvia: Look, Norman. They're brown. #happy
Norman: Well, don't just sit there, man. Follow this cab!
Kofi: I have been. #outside
~ goal("slow 24 Don't lose him now")
-> the_boot

=== the_boot ===
... 14
Norman: This boot of yours, driver. Would it take a man?
* What sort of man?
  Norman: Eight stone. Quiet.
* It's got the ramp in it, sir.
  Norman: He could lie on the ramp.
* ...
  Norman: He wouldn't need the light on.
- Sylvia: He's not going in a boot, Norman.
-> tuesday

=== tuesday ===
... 4
Norman: Tuesday, eight o'clock, the council's sending a van for him. Harlow. It's cheaper.
... 5
Sylvia: I'm Camden, you see. He's Tower Hamlets.
Sylvia: Nobody warns you about a mixed marriage.
Norman: Thirty-eight pounds a week, the difference. I said I'd cover it.
Norman: They asked could I keep it up. I'm ninety-one.
-> assessed

=== assessed ===
... 8
Sylvia: They sent a nice girl to assess him. Good coat. Walter told her the pocket was coming away.
Sylvia: That was him done for the day.
... 3
Sylvia: And then she asked him, was there anybody he'd miss. #hold
... 6 #hold
Sylvia: She's put "nobody".
* Couldn't you have told her?
  Sylvia: I was out in the corridor. I'm Camden.
* What's he say about it now?
  Sylvia: I've not asked. I'd only be using up a day.
* ... #10s
  Sylvia: She did spell his name right.
- ... 5
Norman: That's a good skip. #hold
... 2 #hold
Sylvia: It's full, Norman.
-> nineteen_fifty_nine

=== nineteen_fifty_nine ===
... 78% 60
Sylvia: We both used to go there, you know. Same winter. We only worked it out at Christmas.
Sylvia: I was by the jukebox, with a boy. Walter was in the window, looking at me.
... 2
Sylvia: I said, why ever didn't you come over? He said, "Your hem was down."
Sylvia: That was his for Boxing Day.
... 4
Sylvia: I married the boy. He was all right.
-> your_collar

=== your_collar ===
... 90% 40
{ time_for(6):
  Sylvia: He's been looking at your collar, driver. Keep your head still, or he'll say something.
}
-> arriving

=== arriving ===
Sylvia: There! That's the window. That's where he sat. #happy
... 1
Sylvia: It's gone pink.
-> kerb

=== kerb ===
{ not gives_up:
  Norman: Wait here. I'll go in first.
  ~ gets_out("norman")
}
{ kofi_with_us: -> somebody_with_a_pen }
-> only_you

=== somebody_with_a_pen ===
~ walter_stays = true
{ winning("slow"):
  ~ sound("hazard-lights-ticking")
  ... 2
- else:
  ... 6
  Kofi: I saw where you turned. I ran. #outside
}
Kofi: Mrs Frome. I have seen his form. I can only write what he tells me. #outside
... 5 #hold
Walter: I haven't finished her coat. #hold
... 4 #hold
Kofi: One moment. Please, I have no pen. Can he say it again? #outside
Sylvia: No, dear. That was Friday's.
... 2
* [Give him your pen.]
  Kofi: Thank you. I came out with four. Doctors borrow them. #outside
* He hasn't finished her coat.
  Kofi: You heard it too. Then that is two of us. #outside
* When's Saturday's?
  Sylvia: Midnight. If he says "Is it Saturday?" I'll swing for him.
* ...
  Kofi: Then I will say it to myself until I find one. #outside
- ... 2
Kofi: They will ask who "her" is. #outside #hold
... 4 #hold
Sylvia: Frome. With an E. #hold
... 2
-> bubble_tea

=== only_you ===
~ walter_stays = false
... 3
~ sound("a-minibus-going-past-very-slowly")
... 2
Sylvia: There he goes, look. Kofi. He's doing every street.
... 5 #hold
Walter: I haven't finished her coat. #hold
... 4 #hold
Sylvia: That was Friday's. And you've gone and told a taxi driver.
* I'll tell them. I heard him.
  Sylvia: They like it from somebody with a lanyard.
* [Flash your lights at the minibus.]
  ... 3
  Sylvia: He's very safe. He's looking at the road.
* ... #10s
  Sylvia: Never mind. It was a good one.
- -> bubble_tea

=== bubble_tea ===
{ gives_up: -> walking_it }
... 2
Norman: It isn't coffee. And there's something in it. #outside
Sylvia: It's meant to be there, Norman.
Norman: That's what they told us in Malaya. #outside
... 2
{ not kofi_with_us:
  Sylvia: If you pass a little white bus, tell him we're in the window.
  ... 2
}
Norman: Your pay, driver. You count it, and you say, "Pay correct, sir". #outside
* Pay correct, sir.
  Norman: Two years, and not one of them ever counted it. #outside #happy
* [Count it.]
  Norman: Good God. Nobody's ever done that. #outside #shocked
* ...
  Norman: No. They never counted it in Malaya, either. #outside
- ~ tip(5, "pay correct")
{ smooth():
  ~ tip(3, "not one pin")
}
~ leaves("four dressmaker's pins, found the hard way")
... 3
Norman: Tuesday. Quarter to eight. Bring the boot. #outside #whisper
-> END

=== walking_it ===           // only if they have had enough, wherever that is. No tea, no pay
... 2
Sylvia: Which way is it, Norman?
Norman: The map's in the taxi.
-> END

// ---- When the drive butts in. Sylvia has the pins and the horn. Norman has the war.
// Once she has started on the form, only what is sudden may speak.

=== on_bump ===
{ assessed and not your_collar: -> DONE }
~ sound("bicycle-horn")
{ once:
  - Norman: Radio silence, Sylvia! #whisper
  - Sylvia: That was the road. I never touched it.
}
-> DONE

=== on_hard_brake ===
{ once:
  - Sylvia: Pins! #shout
  - Norman: Any casualties?
    Sylvia: Only the one. Same place.
}
-> DONE

=== on_hard_corner ===
{ once:
  - Sylvia: I'm in Walter's lap. There's no rush.
}
-> DONE

=== on_near_miss ===
{ once:
  - Norman: Ours or theirs?
  - Norman: Civilian. Let him go. #whisper
}
-> DONE

=== on_crash ===
{ his_lining:
  { once:
    - Sylvia: Not for that, Walter! Save it! #shout
  }
- else:
  { once:
    - Norman: We've been hit. Carry on. #whisper
  }
}
-> DONE

=== on_speeding ===
{ once:
  - Sylvia: I've not gone this fast since they mended the stairlift. #happy
}
-> DONE

=== on_airborne ===
{ once:
  - Norman: All four wheels! At ninety-one! #happy
}
-> DONE

=== on_red_light ===
{ company and not the_lights and not winning("lose-tail"):
  { once:
    - Norman: He's stopped for it. We've got him. #happy
  }
}
-> DONE

=== on_wrong_way ===
{ company and not the_lights:
  { once:
    - Norman: The wrong way up a one-way. He'll never dare. #happy
  }
}
-> DONE

=== on_lost ===
{ not the_boot:
  { once:
    - Norman: Good. If we don't know where we are, nor do they.
  }
}
-> DONE

=== on_savoy ===
{ company and not the_lights:
  { once:
    - Sylvia: I waved, Norman. It seemed rude not to.
  }
}
-> DONE

=== on_stuck ===
{ not assessed:
  { once:
    - Norman: It's an ambush. #whisper
      Sylvia: It's a bus, Norman.
  }
}
-> DONE

=== on_near_theobalds_hole ===
{ todays and not assessed:
  { once:
    - Norman: That's a good hole. How deep's that hole?
  }
}
-> DONE

=== resume ===
{ his_lining and not assessed:
  { once:
    - Sylvia: Go on. Not you, Walter.
  }
}
-> DONE

=== lull ===
{ assessed and not your_collar: -> DONE }
{ once:
  - Sylvia: There's a smell in here, dear. It's not us. We've all checked.
  - Sylvia: Only Olive's door squeaks. The blue one. She brought it with her from home.
  - Sylvia: We're all behind that plant of an evening. It only came Saturday. It's got a medal.
}
-> DONE

=== gives_up ===
Norman: Abandon vehicle. We'll do the rest on foot.
Sylvia: With a frame, Norman.
-> DONE
