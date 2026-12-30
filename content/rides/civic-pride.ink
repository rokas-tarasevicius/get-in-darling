# title: Civic Pride
# about: Dame Cicely has a full can of paint and a list of potholes, and somebody is filling them in before she can get there.
# month: 9
# shift: night
# order: 1
# time: 19:50
# passengers: cicely
# pickup: eaton-square
# via: victoria-street
# dropoff: horseferry-road
# minutes: 7
# goal: rough 3 Find her one

// She was a magistrate for thirty years and has never stopped. Potholes have a tariff. So does your driving, once there is a race on.
// She says "penis" the way she would say "exhibit two". No change of tone, ever, and she is never being naughty.
// By the second minute she would like to strangle whoever is filling them, and she cannot fault his work. She is a judge of a clean edge. It is Darren.
// She knows who Darren is from his second word. She has had the sum ready for a fortnight without knowing whose it was. Nobody says why.
// The points are real. She only counts what the driver has done, and if that is nothing she says so.
// He ran out of paint, not bridge. It is the only thing in thirty years he has wanted to put right. Do not lean on it: the can does that.
// What other rides need: by the time they drive off, the hole in Horseferry Road has been filled.

VAR hubcap = false            // this ride only: you told her about the one with your hubcap in it
VAR listening = false         // this ride only: she is waiting for one particular bump, so on_bump keeps quiet
VAR points = 0                // this ride only: on the driver's licence, since the lorry
VAR offences = 0              // this ride only: what the driver has done, counted by the cab, in case she was talking at the time

~ sound("a-spray-can-rattling-up-a-sleeve")
Cicely: Horseferry Road, driver. By way of every hole in Westminster.
* Every one?
  Cicely: I have a list. You may strike them off with the front wheels.
* What's that up your sleeve?
  Cicely: Line-marking paint. It is perfectly legal to own it.
* ...
  Cicely: Quite right. It may be given in evidence.
- -> tariff

=== tariff ===
... 3
Cicely: I wrote to the council for eleven years. They sent me a tote bag.
... 1
Cicely: So now I draw round the hole.
Cicely: A circle gets you a fortnight. A circle with the date in it, ten days.
... 2 #hold
Cicely: For a penis they will come out on a Sunday.
* You draw those? On the road?
  Cicely: Somebody must. The Major has a tremor. His came out as Norway.
* On a Sunday?
  Cicely: Double time. They cannot leave it up. We have ambassadors.
* ...
  Cicely: I was thirty years on the bench, driver. One was shown a great many.
- Cicely: It must be well observed. They will step over a cartoon.
-> first_hole

=== first_hole ===
... near hobart-place 40
Cicely: First on the list. It has had the wheel off a Bentley.
Cicely: I had tried for years to get that man off the road. Straight through it, please.
~ listening = true
... bump 9
~ listening = false
{ did("bump"):
  Cicely: No. That was a drain. I know my drains.
- else:
  Cicely: I felt nothing.
}
... 2
Cicely: It has been filled. It is still steaming! #shocked
* Isn't that what you wanted?
  Cicely: I had not drawn on it yet.
* Somebody's beaten you to it.
  Cicely: They have swept up. Nobody sweeps up.
* ...
  Cicely: I have a full can. #sad
- ... 3
Cicely: A fortnight, I have had of this. Every night. I put my hand on one, and it was warm.
... 5
Cicely: And he cuts a beautiful edge. Perfectly square. I could strangle him. #angry
... 6
Cicely: My last one was in Chester Square. It stayed up two days. I thought there was a strike.
-> find_me_one

=== find_me_one ===
... 5
Cicely: You find me one, driver. You must know them all.
* There's one on Victoria Street with my hubcap in it.
  ~ hubcap = true
  Cicely: Oh, well done. #happy
* None I'd show a lady.
  Cicely: You went round one in Eaton Square. I let it go, as a first offence.
* ...
  Cicely: You have a favourite, I expect. One does.
- -> victoria

=== victoria ===
{ metres_left() < 150: -> too_quick }
... near victoria-street 150
{ hubcap:
  Cicely: Is that yours? The black square?
  ... 2
  Cicely: They have left your hubcap in.
- else:
  Cicely: Was it that one? The black square?
  ... 2
  Cicely: I am so sorry.
}
... 8
{ metres_left() < 150: -> too_quick }
Cicely: Wait. White paint. Somebody has drawn on that one!
... 2 #hold
Cicely: That is not a penis, that is a mushroom. Go back. #hold
-> mushroom

=== too_quick ===           // the driver has gone past the lot of them, and there is hardly any road left
Cicely: Stop! No, do not stop. Somebody has drawn on that one.
Cicely: That is not a penis, that is a mushroom.
~ sound("a-tarmac-lorry-reversing")
... 1
Cicely: And now a man is shovelling on it. There is one left, driver. Go on!
-> old_court

=== mushroom ===
~ goal("do savoy 1 Go back")
... savoy 14
{ did("savoy"):
  Cicely: Slower. Yes. No, I am not mistaken. It has gills.
- else:
  Cicely: No, you are right. One would only encourage him. It had gills.
}
* I've seen worse.
  Cicely: So have I, driver. He got four months.
* Who did it?
  Cicely: Nobody who owns a mirror.
* ...
  Cicely: You see? You are not even embarrassed. That is the test.
- ... 2
Cicely: A week, that has been there. Nobody comes out for a mushroom.
... 3
Cicely: I could save it. If I took the top off.
~ sound("a-paint-can-being-shaken-with-intent")
... 3
~ sound("a-tarmac-lorry-reversing")
... 2
Cicely: Driver, a man is shovelling on my mushroom. #shocked
-> chase

=== chase ===
~ offences = times("brake") + times("near-miss") + times("red-light") + times("wrong-way") + 2 * crashes()
~ no_goal("rough")
~ no_goal("savoy")
~ goal("follow lorry He's going for the last one")
... 3
Cicely: He has a lorry. I have been doing this on the number 11.
Cicely: There is one left. Horseferry Road. It is the worst in London, and I have been saving it. #hold
* Hold on to your pearls.
  Cicely: I shall hold on to my paint.
* That's a twenty limit, along there.
  Cicely: It was thirty when I had it. I fined people for that as well. Go on.
* ...
  Cicely: Follow that lorry. No. Do better than that.
- ... 5
Cicely: I should warn you, driver. I am keeping count.
{ time_for(25):
  ... 8
  Cicely: It says on the back, "How am I driving?"
  ... 3
  Cicely: Rather well, damn him.
}
-> the_count

=== the_count ===
{ metres_left() < 100: -> old_court }
... near horseferry-road 60
~ offences = times("brake") + times("near-miss") + times("red-light") + times("wrong-way") + 2 * crashes() - offences
{ offences * 3 > points:
  ~ points = offences * 3
}
{
- points == 0 and winning("follow"):
  Cicely: We have him, driver! And not one point! #happy
- points == 0:
  Cicely: I have lost him. And you have a clean licence. I hope it is a comfort. #angry
- winning("follow"):
  Cicely: We have him, driver! #happy
- else:
  Cicely: I have lost him. #angry
}
... 4
{
- points > 11:
  Cicely: That is twelve points. You are banned, driver. It can start when we get there.
- points > 8:
  Cicely: Nine points. At twelve I should have to disqualify you.
- points > 3:
  Cicely: You have half a licence left. Use it.
- points > 0:
  Cicely: Three points. I had expected more from a taxi.
}
-> old_court

=== old_court ===
... 5
Cicely: It is outside my old court, that hole. It is flats now.
Cicely: They have put a gymnasium in the cells.
{ time_for(25):
  ... 6
  Cicely: One was shown round. My bench is somebody's breakfast bar.
}
-> arriving

=== arriving ===
Cicely: There it is! Pull across him, driver!
-> kerb

=== kerb ===
{ gives_up: -> just_here }
~ sound("air-brakes-nose-to-nose")
... 2
Darren: Evening, your worship. #outside
... 2 #hold
Cicely: Mr Fitch. #hold
... 2 #hold
Darren: You had me up. Just there, where the running machines are. #outside
* What did you do?
  Darren: She'll tell you. #outside
* So it's you, filling them all in?
  Darren: Every night. My wife thinks I've got somebody. #outside
* ...
  Darren: She had them same pearls on. #outside
- Cicely: D, A, R, R, E. You ran out of bridge.
... 1
Darren: Out of paint, your worship. #outside
... 2
Cicely: And you have given me a fortnight, Mr Fitch. I take it there are four weeks to go.
Darren: You what? #outside
... 1
Darren: You gave me six weeks for a bridge. I'm not seeing you go down for a cock. #outside #hold #clean You gave me six weeks for a bridge. I'm not seeing you go down for one of them.
... 4 #hold
~ sound("a-lid-coming-off-a-can")
Cicely: Then you had better hold the torch.
~ gets_out("cicely")
~ sound("cab-door")
... 1
~ sound("very-fast-very-confident-spray-paint")
... 2
Darren: You're all wrist. Do it from the shoulder. #outside
Cicely: I beg your pardon? #outside
Darren: That's how you get your mushrooms. #outside
Cicely: The mushroom was not mine. #outside #angry
Darren: No, I know your work. Chester Square, I left that up an extra day. #outside
... 1
Darren: I had all your letters. It was me sent you the bag. #outside
... 2
Cicely: It is a very good bag. #outside
... 1
Cicely: Driver. Your opinion. #outside
* It's a bit of a mushroom.
  ... 1
  Darren: I can see it, now you say. #outside
  Cicely: That is contempt, driver. #outside
  ~ tip(4, "contempt of court")
* That'd get me out on a Sunday.
  Cicely: Thank you. I had very little light. #outside
  ~ tip(8, "an expert witness")
* ... #12s
  Cicely: There. The driver does not know where to look. #outside #happy
  ~ tip(8, "not knowing where to look")
- Darren: Lovely. Mind your feet. It's going off, this load. #outside
Cicely: You might give it a minute, Mr Fitch. #outside
... 4
Cicely: There is some left in this. #outside
~ sound("a-rattling-can-changing-hands")
... 2
~ sound("one-short-squirt-of-paint")
... 3 #hold
Darren: N. #outside #hold
... 2 #hold
Cicely: I should have said ten days. #outside #hold
... 2 #hold
Darren: You owe me a month, then. #outside
~ sound("a-ton-of-hot-tarmac-going-in-a-hole")
~ leaves("a list of eleven potholes, all crossed out")
... 2
-> END

=== just_here ===              // only if she has had enough of you, wherever that is
~ gets_out("cicely")
... 3
Cicely: Good heavens. Driver, you have parked in one. #outside #happy
~ sound("a-paint-can-being-shaken-with-intent")
... 2
~ sound("very-fast-very-confident-spray-paint")
... 2
Cicely: Sunday. #outside
-> END

// ---- When the drive butts in. Before the lorry she is looking for holes. After it she is adding up.

=== on_bump ===
{
- listening:
  -> DONE
- chase:
  { once:
    - Cicely: Not now, driver!
  }
- first_hole:
  { once:
    - Cicely: There! No. That one is a speed hump. They do those on purpose.
    - Cicely: Manhole. Thames Water. One does not draw on Thames Water.
    - Cicely: No. That was pavement. I have no quarrel with the pavement.
  }
- else:
  { once:
    - Cicely: Good. Like that, only deeper.
  }
}
-> DONE

=== on_hard_brake ===
{
- chase:
  { once:
    - ~ points = points + 3
      Cicely: Without due care. Three points.
  }
- else:
  { once:
    - Cicely: You brake for them? How very odd. #shocked
  }
}
-> DONE

=== on_hard_corner ===
{ chase:
  { once:
    - Cicely: That is a hundred pounds, and I thought it was beautifully done.
  }
}
-> DONE

=== on_red_light ===
{
- chase:
  { once:
    - ~ points = points + 3
      Cicely: Red. Three points. Go on.
  }
- else:
  { once:
    - Cicely: That was red. I sat for thirty years listening to people tell me it was amber.
  }
}
-> DONE

=== on_speeding ===
{ once:
  - Cicely: They will offer you a course. Take the course.
}
-> DONE

=== on_wrong_way ===
{ once:
  - { chase:
      ~ points = points + 3
    }
    Cicely: Thirty years they told me there was no sign. There is the sign.
}
-> DONE

=== on_near_miss ===
{ once:
  - { chase:
      ~ points = points + 3
    }
    Cicely: Careless. I should not have gone as far as dangerous.
}
-> DONE

=== on_crash ===
{ once:
  - { chase:
      ~ points = points + 6
    }
    Cicely: Now, that is dangerous.
  - Cicely: Never say sorry, driver. It goes down in writing.
}
-> DONE

=== on_airborne ===
{ once:
  - Cicely: We have left the highway, driver. I have no jurisdiction.
}
-> DONE

=== on_lost ===
{ once:
  - Cicely: This is not Westminster. This road is perfectly all right.
}
-> DONE

=== on_late ===
{ first_hole:
  { once:
    - Cicely: Do get on, driver. People are mending things.
  }
}
-> DONE

=== on_stuck ===
{ once:
  - { chase: Cicely: He will be stuck as well. He is wider than we are. | Cicely: While we are here. Is there anything under us? }
}
-> DONE

=== resume ===
{ once:
  - Cicely: To return to the matter in hand.
}
-> DONE

=== lull ===
{
- chase:
  { once:
    - Cicely: If he stops for a sandwich, we have him.
    - Cicely: I had a man before me once for racing a milk float. He lost.
    - Cicely: The Major wanted to come. I said, not with that hand.
    - Cicely: I gave a man a conditional discharge for a bus once. He had only borrowed it.
  }
- else:
  { once:
    - Cicely: It stays up a day. Then a van comes with cones, and four men look at it.
    - Cicely: There was one in Ebury Street. One could have bathed a spaniel. Gone. #angry
    - Cicely: A constable held up the traffic for me once. He took me for a surveyor.
  }
}
-> DONE

=== gives_up ===
Cicely: Stand down, driver. I shall take the bus. They hit everything.
-> DONE
