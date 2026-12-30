# title: A wanted man
# about: Des is robbing the pub he used to run, one fitting at a time, and everybody is behind him.
# month: 4
# shift: night
# order: 3
# time: 00:40
# passengers: des
# pickup: saffron-hill
# via: snow-hill
# dropoff: waterloo
# minutes: 6
# goal: wait 25 Engine running. He said one minute
# keeps: des_secret, merle_barred

VAR des_secret = "kept"       // "told" if the driver let on that Shaf loosens the screws for him
VAR merle_barred = false      // you dented her bell: barred for life from a pub that is about to be flats
VAR humming = false
VAR dented = false            // a crash with the bell on board. Rough driving does it too

Des: Don't look up. She's at the window.
* Who is?
  Des: Nobody. My wife. Nobody.
* Is that a bobble on your balaclava?
  Des: I asked her for plain.
* ...
  Des: Good. You never looked. That's professional.
- Des: Snow Hill, please. I've a small job on.
... 10
Des: Irishman, balaclava, big empty bag. I couldn't have done this in the eighties.
{ time_for(40):
  ... 8
  Des: They shut the police station on Snow Hill. I took that as encouragement.
}
... at snow-hill
-> the_job

=== the_job ===
Des: That's it, the pub. Wait here, engine running.
* It's electric, mate.
  ~ humming = true
  Des: Then hum.
* ...
  Des: Not a word. You've done this before.
- Des: That's an egg timer. If it goes off and I'm not back, you drive. Don't be a hero.
~ gets_out("des")
~ sound("egg-timer-ticking")
... 5
{ humming:
  ~ sound("you-humming-like-an-engine")
  ... 5
}
~ sound("something-heavy-falling-over")
... 7
~ sound("a-till-opening")
... 7
~ sound("glasses-being-washed-up")
... 9
~ sound("egg-timer-going-off")
* I never heard that.
  ~ gets_in("des")
  ~ tip(3, "going deaf at the right moment")
  Des: It hasn't gone off, has it? Good. Go!
* Time's time. Sorry, mate.
  ~ gets_in("des")
  ~ tip(-2, "you would have gone")
  Des: You'd have gone! I only said that for effect! #shocked
* ...
  ~ gets_in("des")
  ~ tip(3, "being a hero")
  Des: I said don't be a hero! Go! Go on! #shout
- -> getaway

=== getaway ===
Shaf: Stop! Thief! #outside #shout
~ goal("lose-tail Lose whoever that is")
Des: Waterloo, driver! Waterloo Station! #shout
~ sound("loud-dong-from-the-bag")
Des: Not Waterloo. Back where you found me. #whisper
~ reroute("saffron-hill")
Des: That's Shaf. He's ruthless. I'm a wanted man now. #happy
... 10
Des: Sorry. There were glasses out. And I had a half. I paid for it.
... 6
-> the_bell

=== the_bell ===
~ sound("loud-dong-from-the-bag")
Des: That's my phone.
... 3
~ sound("loud-dong-from-the-bag")
Des: All right. It's a bell. The one for last orders. #tired
Des: Four brass screws. Came out like butter. I've still got the wrists. #smug
... 6
Des: I've had the rest. Clock, lamps, stools. They're drinking in the dark, standing up.
Des: I told Shaf the dartboard was a pizza. He held the door. Beautiful manners.
... 8
Des: Is he still behind us? I can't turn round. I've a bad neck.
* Right behind us.
  Des: Then do something stupid! #happy
* Can't see him.
  Des: Already? Ah, slow down a bit. He's only young. #sad
* ...
  Des: Don't tell me. I'd only enjoy it.
- -> dogs_welcome

=== dogs_welcome ===
... 8
Des: They're making it flats, the pub. They'll not get so much as a beer mat. #angry
... 4
Des: Thirty-one years we had the Stray Bullock. She'd the bar, I'd the cellar.
Des: Her from Bridgetown, me from Mayo. First thing in the window was a sign. "Dogs welcome."
Des: Every night, she tells a roomful of Englishmen to go home. She lives for it. #laugh
... 6
Des: That bell would go, and I'd come up from the cellar, and that was us.
{ time_for(30):
  Des: There's a river behind that cellar wall. The Fleet. We'd sit on the steps and listen.
}
... 10
Des: She doesn't know I'm out tonight. She thinks I'm in the cellar. #hold
-> arriving

=== arriving ===
Des: Side door. Fourteen hundred pounds a week, and visiting stops at eight.
... 3
Des: You can look up now. Second floor.
-> kerb

=== kerb ===
Des: One in the morning, and she's still open.
Des: She has the clock up there. She has the lamps. She can't find the bell. #sad
Des: Wait here. Engine running.
~ gets_out("des")
... 3
{ humming:
  ~ sound("you-humming-like-an-engine")
  ... 3
}
~ sound("a-car-pulling-up-behind")
Shaf: Did it come off all right? I loosened the screws for him. #outside
* You just chased us across London.
  Shaf: First time, I didn't. He came back to ask if I was ill. #outside
* ...
  Shaf: He always shouts Waterloo. #outside
- Shaf: Was "Stop, thief" too much? #outside
... 2
Shaf: Shit, he's coming. You never saw me. It gets him out, that's all. #outside #whisper #clean Quick, he's coming. You never saw me. It gets him out, that's all.
... 2
Des: Did we lose him? #outside
* Miles back.
  ~ tip(6, "lying so nicely")
  Des: You're a lovely liar. I can see his shoes. #outside #whisper
* He loosened the screws for you.
  ~ des_secret = "told"
  ~ tip(6, "telling an old man the truth")
  Des: I know he did. I put them in. They'd not come out for God. #outside #whisper
* ...
  ~ tip(6, "not cracking")
  Des: You'd be great under questioning. He's left his lights on. #outside #whisper
- Des: Don't let on. It gets him out. #outside #whisper
... 3
Des: The nurse has taken it up. Listen. #outside
... 5
{
- dented or rough():
  ~ merle_barred = true
  ~ tip(-3, "one dented bell")
  ~ sound("cracked-bell")
  Merle: Who's dropped my bell? #outside #shout
  Des: The driver! #outside #shout
  Merle: You're barred! #outside #shout
  ... 2
  ~ sound("cracked-bell")
- else:
  Merle: There you are. I've looked all over for you. #outside
  ... 3
  ~ sound("last-orders-bell")
}
Merle: Time, gentlemen, please! Haven't you got homes to go to? #outside #shout #hold
... 4
Des: That's the bell. I'm wanted. #outside
~ leaves("one balaclava, with bobble")
-> END

// ---- When the drive butts in. Des is not always in the cab, so these check where we are first.

=== on_bump ===
{ getaway:
  ~ sound("loud-dong-from-the-bag")
  { the_bell:
    { once:
      - Des: There's a man back there just finished his pint.
    }
  }
}
-> DONE

=== on_hard_brake ===
{
- not the_job:
  { once:
    - Des: Save it for the way back!
  }
- getaway:
  ~ sound("loud-dong-from-the-bag")
}
-> DONE

=== on_crash ===
{
- not the_job:
  { once:
    - Des: We haven't done anything yet! #shocked
  }
- getaway:
  ~ dented = true
  { once:
    - Des: Never mind me. Is it dented? #shocked
  }
}
-> DONE

=== on_speeding ===
{ aboard("des"): Des: It's a twenty along here! You'll get us arrested. #shocked }
-> DONE

=== resume ===
{ aboard("des"): Des: Where was I? If anyone asks, nowhere. }
-> DONE

=== lull ===
{ not the_job:
  { once:
    - Des: I saw a film about this. They'd a younger fella.
  }
}
-> DONE
