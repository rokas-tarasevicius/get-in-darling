# title: Appearance
# about: Mr Prewitt has come in to work, and his office is full of bicycles. So he examines Yusuf in your cab. You are the vehicle.
# month: 5
# shift: day
# order: 3
# time: 15:40
# passengers: prewitt, yusuf
# pickup: penton-street
# dropoff: umbrella-shop
# minutes: 7
# weather: clear
# nav: off
# goal: smooth 0.6 You are the vehicle. Go exactly where the candidate says
# satnav: Not examined.

// An appearance is the oral exam: a small room, two places, call me the run. The candidate is Mr and the examiner is sir.
// The sat-nav is off, so the calls are how the player finds the way. What has "Butter" in it is an order to the driver. What has "sir" in it is an answer. Never mix them.
// Yusuf says so, once, at the start. It has to be heard: from there to Russell Square it is the only help the driver gets.
// Each scene belongs to a stretch of road, and asks where the cab is before it calls anything. Move a scene and the calls come after the turns.
// Yusuf smiles when he does not know. You can see it in the mirror, at Mr Dickens. He does not smile at Bloomsbury Street. Do not let him play that.
// Mr Prewitt calls the turns himself while he talks about Tuesday, and gets every one. Then he goes to call the last. He never trails off. He stops dead.

VAR rights = 0                 // this ride only: corners turned so far, to tell which way you went
VAR lefts = 0
VAR obeyed = false             // this ride only: you took the wrong turn, because he said so
VAR bedford = false            // this ride only: Mr Prewitt has called Bedford Place, and Great Russell Street
VAR museum = false

Prewitt: There is a bicycle in my office.
* Use the cab, sir. It's free.
  Prewitt: Thank you. I have had smaller.
* They mend the hire bikes in there now, sir.
  Prewitt: I have not passed any of them.
* ... #6s
  Prewitt: Then I shall examine in here.
- Yusuf: Cheers for this, Butter. Someone's had my moped. If you're going anywhere near Hol—
Yusuf: ... 2 #shocked
Yusuf: That's Mr Prewitt. #whisper #scared
Yusuf: I'll walk. #scared
Prewitt: Candidates do not walk. Mind the umbrella. Forward, driver.
Prewitt: Your name?
Yusuf: Yusuf.
Prewitt: Your name is Mr Miah. It is written in your helmet.
Yusuf: My wife did that, sir.
-> the_run

=== the_run ===
Prewitt: Penton Street to the Duke of Bedford. Answers to me, Mr Miah. Turns to the vehicle.
Yusuf: "Sir" is him. "Butter" is you. #whisper
{ did("street-margery-street"): -> already_in_it }
Yusuf: Leave on left Penton Street. Forward Claremont Square. Forward Amwell Street, sir.
{ did("street-margery-street"): -> already_in_it }
... junction margery-street 40 #hold
Yusuf: Right, please, Butter. Margery Street. #hold
Prewitt: One does not say please to the vehicle.
* I don't mind, sir.
  Prewitt: Nobody asked the vehicle.
* [Indicate, politely.]
  Prewitt: You see? It understood you perfectly well.
* ... #6s
  Prewitt: You see? It has no feelings on the matter.
- ... turn margery-street 20
{ not did("street-margery-street"):
  Prewitt: The vehicle has not revised.
  Yusuf: Any right, Butter. We want Calthorpe Street. #whisper
}
-> the_breath

=== already_in_it ===          // quicker than the candidate
Prewitt: We are in Margery Street, Mr Miah. Do catch up.
-> the_breath

=== the_breath ===
... 2
Prewitt: No, Mr Miah.
Yusuf: It is, sir. It's Margery Street.
Prewitt: It is Margery Street. You breathed in.
{ not did("street-calthorpe-street"):
  Yusuf: Straight over, Butter. Calthorpe Street. #whisper
}
... 3
Prewitt: You also drop your left shoulder.
Yusuf: Sorry, sir.
Prewitt: You only do it when you know the answer.
... 2
Yusuf: What do I do when I don't know, sir?
Prewitt: Smile.
... 1
{ metres_left() > 1800: -> the_duke }
-> mr_dickens

=== the_duke ===
... 2
Prewitt: From the front of the Duke of Bedford, to the back of the Duke of Bedford. #hold
... 1 #hold
Yusuf: The back of the statue, sir? #hold
Prewitt: He has one. #hold
Yusuf: Forward Russell Square, right Russell Square, right Russell Square, sir. #hold
... 2 #hold
Prewitt: You have left out a Russell Square. #hold
Yusuf: Which one, sir? #hold
Prewitt: Russell Square.
{ mr_dickens: -> the_book }
-> mr_dickens

=== mr_dickens ===
{ metres_left() < 1500: -> gone_past_him }
Prewitt: Mr Dickens's house.
Yusuf: ... 2 #happy
Prewitt: It is not written on the ceiling, Mr Miah.
Yusuf: Doughty Street, sir. #happy
Prewitt: Take us there.
{ metres_left() < 1480: -> gone_past_him }
... junction doughty-street 60 #hold
{ been_past("doughty-street"): -> gone_past_him }
~ lefts = times("left")
Yusuf: Right, Butter! Right, Doughty Street! #happy #hold
... turn doughty-street 5 #hold
{ not took("doughty-street") and not been_past("doughty-street"):
  ... turn doughty-street 3 #hold
}
{ not took("doughty-street") and not been_past("doughty-street"):
  ... turn doughty-street 3 #hold
}
{ not took("doughty-street") and not been_past("doughty-street"):
  ... turn doughty-street 6 #hold
}
{
- took("doughty-street") and times("left") > lefts: -> went_left
- took("doughty-street"): -> went_right
- else: -> went_by
}

=== gone_past_him ===          // the cab was there first
Prewitt: You have just gone past Mr Dickens, Mr Miah. #hold
Yusuf: Have we, sir? #happy #hold
Prewitt: You are smiling.
-> forward_from_here

=== went_by ===
Prewitt: Mr Dickens is on the left, Mr Miah. He has been on the left since 1837.
Prewitt: You were smiling.
Yusuf: Sorry, sir.
Prewitt: The vehicle knew.
Yusuf: Cheers, Butter. #whisper
Prewitt: Do not confer with the vehicle.
-> forward_from_here

=== went_right ===
~ obeyed = true
Yusuf: Left at the top, Butter. #whisper #scared
Prewitt: Mr Dickens is on the left, Mr Miah. He has been on the left since 1837.
... turn mecklenburgh-square 15
{ took("mecklenburgh-square"):
  Yusuf: And left again, Butter. Then right. #whisper
}
Prewitt: You were smiling.
... 2 #hold
Prewitt: And yet here we all are.
... junction guilford-street 25
-> forward_from_here

=== went_left ===
Prewitt: You said right, Mr Miah. The vehicle went left.
... 2
Prewitt: Mr Dickens is on the left. The vehicle has passed. You have not.
Yusuf: Turn round when you can, Butter. Then left, Guilford Street.
... junction guilford-street 60
-> forward_from_here

=== forward_from_here ===
{ not did("street-russell-square"):
  Yusuf: Forward, Butter, to the end. Then round Russell Square to Bedford Place.
}
... 2
{ not the_duke and metres_left() > 1145: -> the_duke }
-> the_lamb

=== the_lamb ===
Prewitt: The Lamb. #hold
Yusuf: ... 2 #hold
Prewitt: Yes. #hold
Yusuf: I haven't said it yet, sir. #hold
Prewitt: Your shoulder has.
... 2
Yusuf: He said yes. #whisper
-> the_book

=== the_book ===
... 3
{ metres_left() > 930:
  Yusuf: Can I ask you one, sir?
  Prewitt: It is irregular.
}
Yusuf: Why's the Book stop at three hundred and twenty?
Prewitt: Because that is where I stopped it.
Yusuf: You wrote it? #shocked
Prewitt: There were five of us. I counted. Any fool can add.
* What comes after it, sir?
  Prewitt: I left room, driver.
* What did the other four want?
  Prewitt: A round number.
* ... #6s
  Prewitt: You may write that down, Mr Miah.
- -> the_square

=== the_square ===
{ did("street-russell-square"): -> the_clinic }
... junction russell-square 60 #hold
Yusuf: Left, Butter. Then right. It's all Russell Square. #hold
-> the_clinic

=== the_clinic ===
... 2
{ not bedford and on_road("Russell Square") and metres_left() > 715:
  ~ bedford = true
  Prewitt: Left, Bedford Place, driver. One does not stop here.
}
Prewitt: I had an appearance myself, on Tuesday.
Yusuf: You did, sir?
{ not bedford and on_road("Russell Square") and metres_left() > 715:
  ~ bedford = true
  Prewitt: Left, Bedford Place, driver. One does not stop here.
}
Prewitt: A girl of about twelve. She asked me to draw a clock. Ten past eleven.
{ not bedford and on_road("Russell Square") and metres_left() > 715:
  ~ bedford = true
  Prewitt: Left, Bedford Place, driver. One does not stop here.
}
... 2
Yusuf: How did it go, sir?
{ not museum and on_road("Bedford Place"):
  ~ museum = true
  Prewitt: Right, Great Russell Street, driver.
}
Prewitt: I was put back on fifty-sixes.
... 4 #hold
Yusuf: What did you draw, sir?
... 2 #hold
{ not museum and on_road("Bedford Place"):
  ~ museum = true
  Prewitt: Right, Great Russell Street, driver.
}
Prewitt: I drew a telephone box.
... 3 #hold
* Did she say that was wrong, sir?
  Prewitt: She wrote something down. I used to do that.
* Which telephone box, sir?
  Prewitt: The one over the road.
* ... #6s
- { not museum and on_road("Bedford Place"):
  ~ museum = true
  Prewitt: Right, Great Russell Street, driver.
}
-> the_last_one

=== the_last_one ===
... 1
{ metres_left() < 120 or did("street-bloomsbury-street"): -> already_there }
{ metres_left() > 310:
  Prewitt: Now listen, Mr Miah. Listen to where I breathe.
}
... last 380 60
Prewitt: Past the Museum. And then it is— #hold
Prewitt: ... 3 #scared #hold
~ rights = times("right")
* Left, sir?
  Prewitt: Nobody asked the vehicle. #whisper #again
* [Take your foot off.]
  ... 2 #hold
* ... #6s
- { did("street-bloomsbury-street"):          // you were through it while he was still looking for it
  Yusuf: Right, sir? Right, New Oxford Street? #whisper #hold
  ... 2 #hold
  Prewitt: No, Mr Miah. Forward. #hold
- else:
  Yusuf: Right, sir? Right, Bloomsbury Street? #whisper #hold
  ... 2 #hold
  Prewitt: No, Mr Miah. Left. #hold
}
Yusuf: Sorry, sir. I always forget that one.
... turn bloomsbury-street 6
{ times("right") > rights and did("street-bloomsbury-street"): -> it_believed_him }
-> noakes

=== noakes ===
... 2
Yusuf: Terry Noakes had twenty-seven appearances, sir.
Prewitt: Noakes breathed throughout.
{ did("street-bloomsbury-street") or it_believed_him: -> arriving }
... turn bloomsbury-street 25
{ times("right") > rights and did("street-bloomsbury-street"): -> it_believed_him }
-> arriving

=== it_believed_him ===        // the right turn is open, and he did say right
Prewitt: The vehicle believed you, Mr Miah.
Yusuf: Sorry, Butter. Turn round when you can. #whisper
{ noakes: -> arriving }
-> noakes

=== already_there ===          // the driver was quicker than the exam, and they are as good as parked
Prewitt: One more, Mr Miah. The umbrella shop. It is in— #hold
Prewitt: ... 4 #scared #hold
Yusuf: High Holborn, sir? #whisper #hold
... 2 #hold
Prewitt: No, Mr Miah. New Oxford Street. #hold
Yusuf: Sorry, sir. I always get that wrong.
-> noakes

=== arriving ===
Prewitt: Set down on left, driver. By the umbrellas.
-> kerb

=== kerb ===
... 3
Prewitt: You dropped your shoulder, Mr Miah.
... 5 #hold
Yusuf: Did I, sir?
... 2
{
- obeyed:
  ~ tip(3, "the vehicle did as it was told")
- else:
  ~ tip(2, "the vehicle used its initiative")
}
Prewitt: I shall need an umbrella, driver. I appear to have lost mine.
~ gets_out("prewitt")
~ sound("cab-door-shuts")
... 4
{ gives_up:
  Yusuf: He's just walked off. He's going the right way, and all.
- else:
  Yusuf: He's gone in the umbrella shop.
}
Yusuf: There's an old boy gone after him, doing his coat up. It's already done up.
* Want dropping anywhere?
  Yusuf: No, you're all right, I'm on the moped.
  ... 2
  Yusuf: I was on the moped.
* Shall I wait for him?
  Yusuf: Somebody's holding the door for him.
* ...
  Yusuf: Did he say what I got?
- ... 3
Yusuf: I'm sat on his umbrella.
... 2
Yusuf: It's got writing on. "A.P., so you'll stop leaving them in cabs. L.B."
... 3
Yusuf: Who's L.B.?
~ gets_out("yusuf")
~ leaves("an umbrella. A.P., so you'll stop leaving them in cabs. L.B.")
-> END

// ---- When the drive butts in. Everything the cab does, the candidate has done. Nothing at all from Russell Square on.

=== on_bump ===
{ the_square: -> DONE }
{ not the_run:
  Prewitt: The vehicle has not been told to begin.
  -> DONE
}
{ once:
  - Prewitt: Do not bounce, Mr Miah.
  - Prewitt: You were told about bouncing.
}
-> DONE

=== on_hard_brake ===
{ the_square: -> DONE }
{ not the_run:
  Prewitt: The vehicle has not been told to begin.
  -> DONE
}
{ once:
  - Prewitt: Hiccups. Continue, Mr Miah.
  - Prewitt: That one was not you, Mr Miah. I have noted it separately.
}
-> DONE

=== on_hard_corner ===
{ the_book or not the_run: -> DONE }
{ once:
  - Prewitt: Upright, Mr Miah.
}
-> DONE

=== on_crash ===
{ the_square: -> DONE }
{ once:
  - Prewitt: I carry a stop note, driver. I am reaching for it.
}
-> DONE

=== on_airborne ===
{ the_square or not the_run: -> DONE }
{ once:
  - Prewitt: We have left the road, Mr Miah. Call it.
}
-> DONE

=== on_speeding ===
{ the_square: -> DONE }
{ once:
  - Prewitt: Twenty, driver. I have all afternoon. I believe.
}
-> DONE

=== on_red_light ===
{ the_square: -> DONE }
{ once:
  - Prewitt: I was sitting here, driver. I saw that.
}
-> DONE

=== on_smooth ===
{ the_square or not the_run: -> DONE }
{ once:
  - Prewitt: This is going very well, Mr Miah. Do not let it upset you.
}
-> DONE

=== on_savoy ===
{ the_square: -> DONE }
{ once:
  - Prewitt: One may do that. One may not enjoy it.
}
-> DONE

=== on_lost ===
{ the_square or not the_run: -> DONE }
{ once:
  - Prewitt: Go back to the last street you were sure of, Mr Miah.
    Yusuf: That was you? #shocked
  - Prewitt: Where are we, Mr Miah?
    Yusuf: The vehicle went—
    Prewitt: A candidate does not blame the vehicle.
}
-> DONE

=== on_wrong_way ===
{ the_square or not the_run: -> DONE }
{ once:
  - Prewitt: This is a one-way street, Mr Miah.
    Yusuf: I never said this one! #shocked
}
-> DONE

=== on_stuck ===
{ the_square or not the_run: -> DONE }
{ once:
  - Prewitt: We may be some time. Name the public houses, Mr Miah.
    Yusuf: I don't drink, sir.
    Prewitt: Nobody is offering. Name them.
}
-> DONE

=== resume ===
{ the_square or not the_run: -> DONE }
{ shuffle once:
  - Prewitt: Continue.
  - Prewitt: You were about to be wrong, Mr Miah.
}
-> DONE

=== lull ===
{ the_square or not the_run: -> DONE }
{ once:
  - Yusuf: I've been up since three, sir. With the baby.
    Prewitt: So have I.
  - Yusuf: Leave on left Thornhill Square, left Bridgeman Road— #whisper
    Prewitt: Not on my time, Mr Miah.
}
-> DONE

=== gives_up ===
Prewitt: Set down here, driver. Mr Miah has run out of road.
-> DONE
