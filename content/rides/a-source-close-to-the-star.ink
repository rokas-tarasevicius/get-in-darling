# title: At the cleaner's
# about: They are giving Ivor a plate tonight for sixty years of never saying a word. He would like to be late for it, and his niece keeps ringing.
# month: 8
# shift: night
# order: 1
# time: 19:00
# passengers: ivor
# cast: Dame = the-dame
# pickup: charterhouse-street
# via: great-queen-street
# dropoff: stage-door
# minutes: 7
# goal: arrive-by 29 They're giving him a plate at half past seven

// Every story he can't tell stops one word short. That is not discretion, it is the free sample. Do not point it out. There is only the one: the horse.
// "I couldn't possibly say" means yes. Nobody ever says so. If you say it back to him, he does the sum.
// Phone is a lad on a news desk, on loudspeaker, because Ivor is eighty-eight. The lad does not know who he is talking to.
// He asks if Ivor is anybody. In 1979 a lad on that desk asked the same thing about two other people. Nobody remarks on it.
// He never names the dresser and never gives a reason the player could not work out. Nor does he name the Dame, or the theatre.
// Clues other rides lean on: one scarf, yellow, Fagin's; New Year's Eve 1979, twenty to eleven; "I'm off to hear a voice";
// a laugh they had to hold the curtain for; a taxi with its light on; a policeman, by the neck; forty-seven stocktakes at the cleaner's.
// The boy was a dancer until his knee went, and then he was a dresser. The hut calls him both tonight, so Ivor has to.

VAR on_time = true            // this ride only: we pulled up before half past

Ivor: The stage door, St Martin's Lane. And if we were to get lost, dear, I shouldn't say a word.
* Which theatre's that?
  Ivor: They've had three names up over that door. I've not moved.
* Don't you want to get there?
  Ivor: I stood up at Leicester Square. Next thing I knew, it was Uxbridge.
* ...
  Ivor: That's it, dear. No rush.
- ... 3
Ivor: They're giving me a plate. Half past seven, from the stage. In front of people.
... 1
Ivor: Have I gone a terrible colour?
* You're a bit pink.
  Ivor: I'm always pink. I was hoping for grey. #sad
* What's the plate for?
  Ivor: Sixty years on the one door. Sixty years tonight.
* ...
  Ivor: No. I've been trying since four o'clock.
- ... 4
-> the_niece

=== the_niece ===
~ sound("phone-buzzing-in-a-waistcoat")
... 3
Ivor: That's only my niece. She worries.
... 3
Ivor: Go down Drury Lane, dear. It takes for ever.
* It's no entry, that end.
  Ivor: It wasn't.
* When did you last go down it?
  Ivor: 1967. I was late for my very first night.
* ...
  Ivor: I know it's the wrong way. That's what takes so long.
- ... 11
-> the_horse

=== the_horse ===
{ mph() > 40: Ivor: You're not listening, dear. I want to be late. }
Ivor: They will ask, you know. After sixty years. I say, "I couldn't possibly say." #hold
... 3 #hold
Ivor: There was a horse. A real one, eleven weeks, twice Wednesdays. #hold
Ivor: And a leading man. I couldn't possibly say. #hold
... 4 #hold
Ivor: But the horse had to be told. #whisper
* Told what?
  Ivor: Everybody wants the horse. #smug
* How did it take it?
  Ivor: He went on. He was marvellous.
* ...
  Ivor: No. I couldn't look at him, either.
- ... 4
~ sound("phone-buzzing-in-a-waistcoat")
... 3
Ivor: My niece again. #hold
... 3 #hold
~ sound("phone-buzzing-in-a-waistcoat")
... 3 #hold
Ivor: I haven't got a niece, dear. #hold
... 2 #hold
~ sound("an-old-man-answering-his-phone")
-> the_desk

=== the_desk ===
Ivor: Onlooker. #hold
Phone: News desk. D'you know an Ivor Pluck? #hold
... 3 #hold
Ivor: I know of him. #scared #hold
Phone: They're giving him a plate. Sixty years on a stage door, never said a word. What's he hiding?
* Tell them he dyes his hair.
  Phone: Who's that?
  Ivor: That's only my niece.
* [Shake your head.]
  Ivor: He's very well thought of.
* ...
  Ivor: His hair's naturally that colour. #scared
- ... 1
Phone: Is he anybody? #hold
... 4 #hold
Ivor: No. #hold
... 2 #hold
Phone: Right. Ring us if he dies. #hold
Ivor: I'll let you know.
~ sound("phone-hangs-up")
-> a_friend

=== a_friend ===
... 2
Ivor: You'll have read me. "A source close to the star." "A friend." That's me, as well.
... 1
Ivor: I've been an onlooker since decimalisation. #smug
* You've sold the lot of them?
  Ivor: Since my first Friday. I'd seen my wages.
* What, even the horse?
  Ivor: Page five. They used an old photograph.
* ...
  Ivor: That's good, that. You leave a gap, and they fall in it. That's how I do it.
- Ivor: The horse was my conservatory. The Dame was only the blinds.
Ivor: Four hundred pounds, in 1983. And it's her who's giving me the plate.
* Does she know it was you?
  Ivor: She sacked her hairdresser for it. Lovely boy.
* What would they give you for me?
  Ivor: Oh, dear heart. #sad
* ...
  Ivor: I know. She'd be double that now.
- ... 2
Ivor: "Never said a word." They've had it engraved. #scared
... 9
-> the_scarf

=== the_scarf ===
~ sound("an-old-stock-book-opening")
Ivor: There's one I couldn't shift. It's in the book. "One scarf, yellow, Fagin's."
Ivor: New Year's Eve 1979, twenty to eleven. Out it goes, right past me, round a dresser's neck.
Ivor: He'd been a dancer, till the knee. He still took the stairs like one.
Ivor: There was a laugh on that boy. They'd to hold the curtain for it.
Ivor: He said, "Ivor, I'm off to hear a voice." I said, "The Coliseum's come down, dear. You've missed her."
... 3
Ivor: An hour later I'm out on the lane, wanting a taxi. Down comes one with its light on.
Ivor: And there's my scarf, in the back of it, next to a policeman.
... 1
Ivor: You can always tell. It's the neck.
* Was he in uniform?
  Ivor: Collar and tie. It only made it worse.
* Was the boy in trouble?
  Ivor: That's what I thought. Then I saw their hands.
* ...
  Ivor: No, I didn't believe it, either. I looked twice.
- ... 1
Ivor: A policeman, holding hands with a dresser. I thought, that's the boiler.
... 2
Ivor: So I rang it in. The lad on the desk said, "Is either of them anybody?" #hold
Ivor: I said, no. #hold
... 2 #hold
Ivor: He said, "Then it's not a story, Ivor. It's a taxi." #hold
-> the_lane

=== the_lane ===
... 14 #hold
Ivor: He came in on the Wednesday with it on. "Morning, Ivor," he said.
... 2 #hold
Ivor: I got the book out. I put, "At the cleaner's."
... 3 #hold
Ivor: Forty-seven stocktakes, it's been at the cleaner's.
* Why didn't you say something?
  Ivor: I had said something.
* I know that scarf.
  ... 4 #hold
  Ivor: Is it clean? #whisper
* ...
  Ivor: Well. I'd tried to sell him.
- ... 4 #hold
Ivor: I never heard how long it ran. Him and the policeman.
* I couldn't possibly say.
  ... 4 #hold
  Ivor: Forty-seven years? #whisper #hold
  ... 2 #hold
  Ivor: Nothing of ours ever ran past six.
* You could always ask him.
  Ivor: He'd tell me. That's the trouble. They all tell me.
* ... #10s
  Ivor: Never tell me anything.
- ... 4
-> arriving

=== arriving ===
{ winning("arrive-by"):
  Ivor: Oh, there's no traffic at all. Where has everybody gone? #scared
- else:
  Ivor: That's gone half past. They'll have sent the understudy on. #happy
}
-> kerb

=== kerb ===
{ gives_up: -> nowhere_near }
{ not winning("arrive-by"):
  ~ on_time = false
}
~ sound("a-tannoy-over-a-stage-door")
... 2
{ on_time:
  Dame: Tonight, I want to tell you about a man on a door. No. Again. #radio
  Ivor: She's rehearsing me. #scared
- else:
  Dame: He isn't here. He's too modest. We shall wait. #radio
  Ivor: They've waited. #shocked
}
... 2
Ivor: I can't go in there. It's engraved.
* So tell them the truth.
  Ivor: What, for nothing? #shocked
* You never said a word. You rang it in.
  ... 2
  Ivor: That's true. I rang it in. #happy
* ...
  Ivor: Don't you leave me a gap. I know what that's for.
- ~ gets_out("ivor")
~ sound("cab-door-shuts")
... 2
Ivor: You've been very patient about the horse. #outside #whisper #hold
{ on_time:
  Dame: Sixty years, and never said a word! And everybody up. #radio #hold
  ~ sound("a-cast-practising-an-ovation-while-ivor-tells-you-everything")
- else:
  Dame: Sixty years, and never said a word! #radio #hold
  ~ sound("a-full-house-on-its-feet-while-ivor-tells-you-everything")
}
... 7 #hold
Ivor: And to this day, he won't have sugar in the house. #outside #whisper
{ on_time:
  ~ tip(6, "and the horse")
- else:
  ~ tip(9, "not getting me there")
}
... 1
Dame: The very soul of discretion! #radio
~ sound("phone-buzzing-in-a-waistcoat")
... 2
Ivor: That'll be my niece. #outside
* Not the scarf, Ivor.
  Ivor: What scarf? It's at the cleaner's. #outside
* Go on. Sell them the doorman.
  Ivor: Oh, he'd never forgive me. #outside
* ...
  Ivor: Well? The conservatory wants a roof. #outside
- ~ sound("a-stage-door-opening")
... 1
Ivor: I couldn't possibly. #outside
... 2 #hold
Ivor: How much? #outside
~ leaves("one brown mitten. It is August")
-> END

=== nowhere_near ===         // only if he has had enough, wherever that is. No door, no Dame, and they are clapping without him
~ gets_out("ivor")
~ sound("cab-door-shuts")
... 2
Ivor: They'll have given it to somebody else to hold. #outside
~ sound("phone-buzzing-in-a-waistcoat")
... 2
Ivor: That'll be my niece. #outside
... 1
Ivor: I couldn't possibly. #outside
... 2 #hold
Ivor: How much? #outside
-> END

// ---- When the drive butts in. He would sooner be anywhere than there, so nothing you do wrong is wrong.
// Once he has owned up he says it all as it would go in the paper. Nothing gets in on the call, or on the scarf.

=== on_late ===
{ not the_scarf:
  { once:
    - Ivor: Is that clock right? Don't touch it. #happy
  }
}
-> DONE

=== on_lost ===
{ not the_scarf:
  { once:
    - Ivor: Oh, well done. Keep going. #happy
    - Ivor: I've no idea where we are. Isn't it marvellous?
  }
}
-> DONE

=== on_stuck ===
{ not the_desk:
  { once:
    - Ivor: Don't hoot, dear. You'll wake it up.
    - Ivor: They can't start without me. Well. They can. That's what I'm hoping.
  }
}
-> DONE

=== on_wrong_way ===
{ not the_scarf:
  { once:
    - Ivor: There. That's how it used to go. They're all coming the wrong way.
  }
}
-> DONE

=== on_hard_brake ===
{
- the_scarf:                    // nothing. Let him be
- a_friend:
  { once:
    - Ivor: "It all happened very suddenly," said an onlooker.
    - Ivor: "Shaken, but in good spirits." That's what they'll put.
  }
- the_desk:
- else:
  { once:
    - Ivor: I had a safety curtain do that to a tenor.
  }
}
-> DONE

=== on_crash ===
{
- the_scarf:
- else:
  { once:
    - Ivor: I never saw a thing. #shocked
      ... 2
      Ivor: What's his name?
  }
}
-> DONE

=== on_speeding ===
{
- the_scarf:
- a_friend:
  { once:
    - Ivor: "Friends are said to be concerned."
  }
- the_desk:
- else:
  { once:
    - Ivor: There's no call for that. It's only a plate.
  }
}
-> DONE

=== on_red_light ===
{ a_friend and not the_scarf:
  { once:
    - Ivor: If you were on the television, that'd be sixty pounds.
  }
}
-> DONE

=== on_savoy ===
{ not the_scarf:
  { once:
    - Ivor: Nobody saw that but me.
  }
}
-> DONE

=== on_smooth ===
{ not the_desk:
  { once:
    - Ivor: You're ever so good at this. Could you not be?
  }
}
-> DONE

=== resume ===
{ not the_desk:
  { once:
    - Ivor: Now, where hadn't I got to?
  }
}
-> DONE

=== lull ===
{
- the_lane:
  { once:
    - Ivor: I've never seen one of them from the front, you know. Not in sixty years.
    - Ivor: I know how they all end. It goes quiet, and then it's taxis.
    - Ivor: She'll be in the wings by now. She breathes through her nose.
    - Ivor: What do they want me to do with a plate? I eat off my lap.
    - Ivor: It hasn't rung again, has it? No. I'm only asking.
  }
- not the_desk:
  { once:
    - Ivor: Summer of 1976, the hot one. We got through three Juliets. I couldn't possibly say.
    - Ivor: I had a Macbeth who couldn't do stairs. We had to put the castle in a dip.
    - Ivor: I've been offered a chair. I said, "Then I couldn't see who came in with who."
  }
}
-> DONE

=== gives_up ===
Ivor: You've overdone it, dear. I only wanted to be late.
-> DONE
