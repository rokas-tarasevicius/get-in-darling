# title: The Back End Has Asked for a Line
# about: Two actors are stuck in one horse, and the back half has had enough of the view.
# month: 12
# shift: day
# order: 2
# time: 16:10
# passengers: sandra, desmond
# cast: Voice = sandra
# pickup: storeys-gate
# via: lambeth-barrier
# dropoff: kennington-road
# weather: snow
# minutes: 7
# goal: arrive-by 45 Back for the half, five to five
# props: horse
# satnav: All routes closed: snow. Stay where you are.

// Sandra is the front. Desmond is the back, he is inside it the whole way, and he has not seen a thing since the matinee.
// The zip joins them at the waist. It has been in her hand since the interval. She lies about it well: nobody should hear it coming.
// Words in quotation marks are the other voice, or the line. "Voice" is the sat-nav, always #radio, and it is still Sandra.
// Desmond is all vowels until she tells him. Then Wolverhampton falls out of him, for one line, and he puts it back.
// "Us" is "me", as it was in September. They stop speaking at "From that end?" and start again after Horseferry Road. Nobody in here says why.
// The man with the barrier is Nigel. Nobody names him. Keep his sentence word for word: he takes it back tonight.
// They never get to Kennington. The drop-off changes at the barrier, or the sat-nav would take them round by Vauxhall.
// The stage door is in Storey's Gate, so that it is under a kilometre there and the same back. Palace Street was half as far again, and they were late.
// Whoever drives has had her in the cab all year, telling them where to go. That is the way in for somebody who has never met her.
// The real horse is for a long road only, while they are not speaking.
// What other scenes need: the horse says "The carriage is here, my lord" tonight, in the voice from the lifts. Maureen is in the fourth row.
// Sandra has recorded two words for a pedestrian crossing. They are "Be lucky". She does not say so, and the last page does.
// Quayle comes before Robson. He has known that since he said "alphabetical", and so has she.

VAR maureen_crumble = false       // from ten-past-eight: she has had supper with him, all the way to the pudding
VAR returned_the_voice = false    // from the game: you handed in the pull off her zip in September
VAR reading = "none"              // this ride only: "sad", "scared" or "none", which carriage you liked
VAR vauxhall = false              // this ride only: you told them there was another bridge
VAR walked = false                // this ride only: they gave up on you before she had said anything about the zip
VAR hush = false                  // this ride only: true from the snow to the billing. Nobody makes a joke about the road

~ sound("a-horse-getting-into-a-taxi")
... 1
Sandra: Kennington, please, pet. And back here for five to five.
Desmond: Am I in?
Sandra: You're in, Desmond.
Desmond: Is all of me in?
~ sound("a-tail-coming-out-of-a-cab-door")
Sandra: It is now.
* Is that one fare or two?
  Desmond: Two.
  Sandra: One.
* You're a horse.
  Sandra: I'm the front of one. He's the rest.
* ...
  Desmond: Has the driver seen us?
  Sandra: Aye. It's going in.
- Sandra: It's the zip. We're joined at the waist, and it's stuck. It's always the zip.
Sandra: Wardrobe's gone home to Kennington. She's took the scissors with her.
Desmond: I must be out by five. I have a private telephone call to make.
-> a_line

=== a_line ===
... 6
Sandra: The back end has asked for a line.
Desmond: One line. I've not had one since Crewe.
... 1
{ maureen_crumble: Desmond: There's a lady in tonight. Fourth row. She's seen me dead, and she's seen me eat. | Desmond: There's a lady in tonight. Fourth row. She's only ever seen me dead. }
... 2
Desmond: Act Two. A carriage comes on, and nobody says so. #hold
Sandra: It's got lights on it, man.
Desmond: "The carriage—"
{ satnav():
  Voice: Continue. #radio
  Desmond: I was about to.
  Sandra: That was the sat-nav, that. #hold
- else:
  Sandra: "Continue."
  Desmond: I was about to.
  Sandra: Sorry, pet. I was being a dashboard. #hold
}
Desmond: She's in the lift at my dentist's, driver. She's in my mother's oven.
* { satnav() } You've been telling me where to go all year.
  Sandra: And did you go? #happy
* You're in our charger.
  Sandra: "Please try again." Aye. That's us.
* ...
  Sandra: I know, pet. It's like meeting your fridge.
- ... 1
Desmond: I've tried it eleven ways. #hold
... 1 #hold
Desmond: "The carriage is here, my lord." #sad
Sandra: Fuck me, who's died? #clean Bloody hell, who's died?
... 1
Desmond: "The carriage is here, my lord." #scared #again
... 1 #hold
Sandra: Who's in it?
* I liked the sad one.
  ~ reading = "sad"
  Desmond: Thank you. It's not about the carriage. It's about my lord.
* I liked the scared one.
  ~ reading = "scared"
  Sandra: Don't encourage it.
* ...
  Desmond: That's a very good silence. I'd kill for that.
- ... 2
Sandra: It's a horse, Desmond.
Desmond: It could be a talking horse. #hold
Sandra: From that end? #hold
... exactly 5 #hold
-> not_speaking

=== not_speaking ===
Desmond: I shan't be speaking to the front end again today.
Sandra: Suits us.
... 6 #hold
~ sound("a-very-quiet-my-lord")
... 2 #hold
Sandra: I can feel you doing it.
... 6
Desmond: The front end has had work, driver. In a studio. With her name on it.
Sandra: It was two words.
Desmond: For a pedestrian crossing. She won't tell me what they are.
Sandra: I've signed a thing. I read it, this time.
... 1
Sandra: It's for when they've got over. That's all I'm saying.
-> the_barrier

=== the_barrier ===
... at lambeth-barrier 150
{ near("lambeth-barrier"): -> the_fella | -> still_miles_off }

=== still_miles_off ===         // lost, or in a jam. Somebody has to tell them
~ reroute("storeys-gate")
{ satnav():
  Voice: Lambeth Bridge is closed. #radio
  Desmond: Was that you?
  Sandra: That was us. First I've heard of it.
- else:
  Sandra: It's just been on the radio. Lambeth Bridge is closed.
  Desmond: Was that you?
  Sandra: No. I'd have said it nicer.
}
-> by_five

=== the_fella ===
~ reroute("storeys-gate")
Sandra: There's a fella with a barrier. It's shut.
Desmond: Tell him we're a horse.
Sandra: He can see we're a horse, Desmond.
... 2
Sandra: He says if he moves it for us he's got to move it for everybody.
* This is Horseferry Road. That's a horse.
  Sandra: He's written that down. It's still shut.
* Vauxhall Bridge is open.
  ~ vauxhall = true
  Sandra: It's miles, that.
  Desmond: I thought it was the next one along.
* ...
  Sandra: Desmond, give him a wave.
  Desmond: With what?
- ... 2 #hold
Sandra: He's patting the horse. #hold
Desmond: I felt nothing.
-> by_five

=== by_five ===
... 2
Desmond: Well. That's that. They wanted to know by five.
Sandra: Who did?
Desmond: It's another show. I'm a man at a door.
* What's the line?
  Desmond: "Yes?"
* Which side of the door?
  Desmond: I didn't like to ask.
* ...
  Desmond: I'd be upright.
- ... 3 #hold
~ goal("do savoy 1 In one, and back the way you came")
Sandra: Turn us round, pet. We'll go on as we are.
... savoy 20
{ did("savoy"):
  Desmond: What was that? #shocked
  Sandra: That was us turning round.
  Desmond: In one? It takes us four minutes.
- else:
  Desmond: Have we turned round?
  Sandra: We're doing it.
  Desmond: Take your time. It takes us four minutes.
}
-> big_or_small

=== big_or_small ===
~ hush = true
... 10
Desmond: Is it still snowing?
Sandra: Aye.
... 1
Desmond: Big or small?
Sandra: Big.
... 10
-> the_zip

=== the_zip ===
Sandra: There's nowt wrong with the zip. #hold
... exactly 4 #hold
Desmond: I beg your pardon?
Sandra: It works. First one all year. I've had hold of it since the interval.
Desmond: Yow've had hold of it? #shocked
... 3 #hold
Sandra: I heard you on the phone. You hear everything, in a horse.
{ vauxhall: Sandra: And it's not miles to Vauxhall. }
* { clock() < 1015 } There's still time to ring them.
  Sandra: There is. Say when, Desmond.
* What happens if you let go of it?
  Sandra: He gets out.
* ... #10s
  Sandra: I just thought I'd mention it.
- ... 3 #hold
Sandra: You're the best back legs I've ever had. #hold
... exactly 3 #hold
Sandra: I turn left, and you come with us. #hold
... exactly 9 #hold
Desmond: What sort of billing? #hold
-> billing

=== billing ===
~ hush = false
... 2
Sandra: How d'you mean?
Desmond: On the poster. It says, "And a horse." #hold
... 1 #hold
Sandra: "Sandra Robson and Desmond Quayle."
Desmond: I'd thought alphabetical.
Sandra: Alphabetical, then. Fair's fair.
... 2
Desmond: What size letters?
... 1
Sandra: What about your fella at the door?
... 3 #hold
Desmond: Somebody else can get it. #hold
... 6 #hold
Sandra: And you can have your line.
Desmond: It would come out of your end.
Sandra: Aye.
... exactly 3 #hold
Sandra: "The carriage is here, my lord." #hold
... exactly 4 #hold
Desmond: That's very good.
... 1
{
- reading == "sad":
  Desmond: I'd settled on sad.
- reading == "scared":
  Desmond: I'd settled on scared.
}
{ reading != "none": Sandra: I know. I could feel it. }
... 1
Desmond: It wants a pause before it. I can do that from here. #hold
... exactly 5 #hold
Sandra: Was that it?
Desmond: That was it. #smug
-> arriving

=== arriving ===
{ late(): Sandra: Just here, pet. They'll have called the half. | Sandra: Just here, pet. Right up to the door. He's no good on kerbs. }
-> kerb

=== kerb ===
{ walked: -> by_the_kerb }
Sandra: D'you want letting out? It'd only take us a second.
... 4 #hold
Desmond: There's hardly time. #hold
... 3
Sandra: Fourth row, you said.
Desmond: On the aisle.
... 2 #hold
Sandra: We'll go on backwards, then. #hold
... 3 #hold
* Break a leg.
  Desmond: Which?
* [Get the door for them.]
  Desmond: After you.
  Sandra: Aye. That's how it works.
* ...
  Desmond: Nobody's said "break a leg".
  Sandra: There's four of them, Desmond. It's asking for it.
- ~ tip(4, "from the front end")
~ tip(5, "from the back end, separately")
~ gets_out("sandra")
~ gets_out("desmond")
~ props("")
~ sound("four-hooves-in-the-snow")
... 4
Sandra: Hang on. #outside #hold
... 2 #hold
Sandra: Quayle comes before Robson. #outside #hold
... 2 #hold
Desmond: Does it? #outside
~ sound("the-back-half-of-a-horse-walking-a-bit-faster")
~ leaves("a good foot of tail")
-> END

=== by_the_kerb ===              // you never got there. They are still joined, and she has still not said
~ gets_out("sandra")
~ gets_out("desmond")
~ props("")
~ sound("four-hooves-in-the-snow")
... 5
Sandra: Kerb. #outside
... 2
Desmond: Thank you. #outside
-> END

// ---- When the drive butts in. She can see it coming. He can't. While they are not speaking, he only speaks to you.

=== on_hard_brake ===
{
- hush:
- not_speaking and not by_five:
  { once:
    - Desmond: Tell the front end that was a stop.
  }
- else:
  { once:
    - Desmond: I'm in the front! #happy
      Sandra: Get back.
    - Desmond: Was that a stop?
      Sandra: That was a stop.
  }
}
-> DONE

=== on_hard_corner ===
{
- hush:
- not_speaking and not by_five:
  { once:
    - Desmond: I'm leaning, driver. You may pass that on.
  }
- else:
  { once:
    - Sandra: Lean, man. The other way.
      Desmond: Which way is the other way?
  }
}
-> DONE

=== on_bump ===
{ not hush:
  { once:
    - Desmond: Was that the road, driver, or was that her?
    - Desmond: That was a kerb. I know kerbs.
  }
}
-> DONE

=== on_airborne ===
{ hush:
  { once:
    - Sandra: Not now, pet.
  }
- else:
  { once:
    - Desmond: Nobody told me there was a jump! #shocked
  }
}
-> DONE

=== on_crash ===
{ hush:
  { once:
    - Sandra: Not now, pet.
  }
- else:
  { once:
    - Desmond: Is the horse down?
  }
}
-> DONE

=== on_near_miss ===
{ not hush:
  { once:
    - Desmond: What's happened? Did we win?
  }
}
-> DONE

=== on_savoy ===
{ not the_barrier:
  { once:
    - Sandra: "Turn around when possible." You're not meant to like it.
  }
}
-> DONE

=== on_smooth ===
{
- hush:
- not_speaking and not by_five:
  { once:
    - Desmond: I should like it known that was the driver.
  }
- else:
  { once:
    - Desmond: Whoever's at the front of this is marvellous.
      Sandra: Ta.
      Desmond: I meant the driver.
  }
}
-> DONE

=== on_stuck ===
{ not hush and (billing or not (the_fella or still_miles_off)):
  { once:
    - Desmond: Is this the interval?
  }
}
-> DONE

=== on_late ===
{ not big_or_small:
  { once:
    - Desmond: We shan't make the half. I can feel it in my hooves.
  }
}
-> DONE

=== on_lost ===
{ not hush:
  { once:
    - { satnav(): Sandra: She'll be saying "turn around". I'd listen to her. I never do. | Desmond: Are we lost? I ask as a man with no view. }
  }
}
-> DONE

=== on_speeding ===
{ not hush:
  { once:
    - Desmond: Are we galloping?
  }
}
-> DONE

=== resume ===
{ not hush and (not not_speaking or by_five):
  { once:
    - Desmond: Where was I?
      Sandra: Behind us.
  }
}
-> DONE

=== lull ===
{
- hush:
- billing:
  { once:
    - Desmond: Would there be a photograph?
      Sandra: Of which end?
    - Sandra: Give us a go of your cushion, then.
      Desmond: What cushion?
    - { returned_the_voice: Sandra: That's the pull off me own anorak, on this zip. You handed it in. }
  }
- not_speaking and not (the_fella or still_miles_off):
  { once:
    - ~ sound("a-real-horse-walking-behind-a-taxi-in-the-snow")
      Sandra: There's a horse back there.
      Desmond: We are a horse.
      Sandra: A real one. It's got a policeman on.
      ... 2
      Desmond: I'm not speaking to you. Which end is it looking at?
      ... 1
      Sandra: Yours.
      ... 3
      Desmond: Is it? #whisper
    - Sandra: He's got a cushion back there. He thinks I don't know.
  }
- else:
  { once:
    - Desmond: Fifty-four performances, driver. I couldn't tell you what the play's about.
  }
}
-> DONE

=== gives_up ===
{ not billing:
  ~ walked = true
}
Sandra: We'll walk it. It's not as if we'll look daft.
Desmond: Will there be kerbs?
Sandra: I'll say when there's a kerb.
-> DONE
