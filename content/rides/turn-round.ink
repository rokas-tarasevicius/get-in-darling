# title: Turn Round
# about: Fergal has come down from Shropshire to meet some people off the internet, and you know exactly what you think that is.
# month: 1
# shift: night
# order: 1
# time: 19:20
# passengers: fergal
# cast: Bronagh = fergal-sister
# pickup: euston
# dropoff: russell-square
# via: tavistock-square
# minutes: 5
# satnav: Turn around when possible.

// The driver thinks it is an orgy. Nobody ever says the word. Everything Fergal says is true, and he hears none of it.
// Then, two minutes after we have stopped laughing and in the middle of something else, he hears it. Do not hurry that.
// He talks the way he asks to be driven: out of every sentence backwards. The Irish in him is his mum, and comes out when he is frightened.
// The old woman in the rain hood is Ivy Pell. She has never given a six. Tonight the best she gives is five point two.
// "I've had this coat on and off since Crewe" is what the window is for. The pen is for his dad. Do not cut either.
// The pen is Terry's. He was reviewed at the sleep clinic at Christmas, and the hut will not find that out until August.
// The goal comes with the first "Turn round", so that it does not tell the joke before he does.

VAR told_free = false       // you have said the first one is on the house
VAR thought = "quiet"       // what you said about the buffet: "towel", "first" or "quiet". He gets there in the end
VAR turns = 0               // how many times we have been round because he asked
VAR before = 0              // the ones done before he ever asked. The slip does not count those, so nor does he
VAR marked = false          // the old woman has held up her fingers
VAR went = false            // he asked, and we went round
VAR gave_up = false         // he got out somewhere else, so there is no window

Fergal: The big hotel on Russell Square. Quick as you like.
* First booking's free, sir. It's my first night.
  ~ told_free = true
  Fergal: Free? Is there something wrong with it?
* That's a ten-minute walk.
  Fergal: It is. I've walked it twice. I keep coming out back here.
* ...
  Fergal: I would walk. I did walk. I walked back.
- ... 2
-> fourteen

=== fourteen ===
Fergal: I'm meeting some people off the internet. My girlfriend doesn't know.
* Some people?
  Fergal: Fourteen. With me.
* None of my business, sir.
  Fergal: No. Well. It's fourteen people's.
* ...
  Fergal: There's fourteen of us. I've not said that out loud before.
- ... 2
Fergal: They've booked a room. There's a buffet.
* I'd take a towel.
  ~ thought = "towel"
  Fergal: Is there a pool? #shocked
* First time?
  ~ thought = "first"
  Fergal: It's everybody's first time.
* ...
  Fergal: It's mostly sausage rolls. I asked.
- Fergal: Bronagh's done a spreadsheet. Height, eyes, allergies. Under "Other", I've put cattle feed. #hold
... 1 #hold
Fergal: I sell it.
... 4
Fergal: Would you like a mint? I've had nine.
... 3
Fergal: I'm not nervous. I am. I've had this coat on and off since Crewe.
-> the_square

=== the_square ===
... near tavistock-square 90
Fergal: Turn round. #again
~ goal("do savoy 6 Turn round. No. Turn round")
~ before = times("savoy")
... savoy 30
~ turns = times("savoy")
{ did("savoy"):
  Fergal: Jesus, Mary and Joseph. Does it always do that? #shocked
- else:
  Fergal: No, you're right. Keep going. I'm grand. I'm not.
}
... 3
Fergal: No. Turn round. #again
... savoy 25
~ turns = times("savoy")
{ did("savoy"):
  Fergal: There's seven people in that bus queue. They've all put their phones down.
- else:
  { times("savoy") == 0:
    Fergal: You're not turning. That's fair. I'd only want to come back.
  - else:
    Fergal: No, you're right. Once was plenty.
  }
}
... 4
-> the_swab

=== the_swab ===
Fergal: Hello, I'm Fergal, I'm fine about it. #whisper
... 2
Fergal: I've only done the swab so far.
... 2
Fergal: Well, you'd want to know what you'd got. Before you met them.
... 3
-> flowers

=== flowers ===
Fergal: One bunch of carnations. For thirteen people. Turn round.
{ metres_left() > 60:
  ... savoy 25
- else:
  ... savoy 6
}
~ turns = times("savoy")
{
- did("savoy") and rough():
  ~ marked = true
  Fergal: There's an old woman there holding up her fingers. Three. And then nine.
  -> the_score
- did("savoy"):
  ~ marked = true
  Fergal: There's an old woman there holding up her fingers. Five. And then two.
  -> the_score
- else:
  Fergal: There's an old woman back there in a rain hood. She had her hand up ready, look.
  ... 2
  Fergal: She's put it away again.
}
... 3
-> to_the_hearse

=== the_score ===
* That's a score.
  Fergal: Out of what?
* She'll be after the bus.
  Fergal: Then why's she looking at you?
* ...
  Fergal: Is that the number of her bus?
- ... 2
-> to_the_hearse

// Outside the hotel already, and the flowers have had their turn.
=== to_the_hearse ===
{ metres_left() > 60: -> the_hearse }
-> a_quarter

=== the_hearse ===
Fergal: I can't walk in with thirteen bunches. I'd look like a hearse. Turn round.
... savoy 25
~ turns = times("savoy")
{
- did("savoy") and marked:
  Fergal: Same again off her. Him next to her's disgusted.
- did("savoy"):
  Fergal: There, she's got her fingers up. Five. And then two.
- else:
  Fergal: No. Right. Hearse it is.
}
... 5
-> a_quarter

=== a_quarter ===
Fergal: We've an awful lot in common, the fourteen of us.
* I bet you have.
  Fergal: About a quarter, it works out at.
* Like what?
  Fergal: About a quarter.
* ...
  Fergal: About a quarter. That's a lot, a quarter.
- ... 2
Fergal: Mostly ears.
... 2
Fergal: They're my brothers and sisters. I was an only child till November.
* Oh, thank God.
  Fergal: I know. There was only me and the dog.
* You said there was a swab.
  Fergal: In the cheek. What sort did you have?
* ...
  Fergal: That's what I said. Nothing. For about a day.
- ... 3
Fergal: It was a birthday present, that swab. I'd asked for a drill.
... 5
-> the_bike

=== the_bike ===
Fergal: Mum had some help, in 1997. A clinic, and a student saving up for a bike.
Fergal: They gave him seven pounds a go. You'd pay more than that for a Hereford.
* Fourteen sevens.
  Fergal: Ninety-eight. So far.
* Did he get his bike?
  Fergal: He's had ninety-eight pounds towards it. So far.
* ...
  Fergal: So that's ninety-eight pounds. So far.
- ... 5
Fergal: Dad taught me on mine. He said he'd hold the saddle the whole way.
... 1
Fergal: He'd let go by the gate.
... 3
Fergal: He tells you things after, my dad.
... 8 #hold
-> the_penny

=== the_penny ===
{
- thought == "towel":
  Fergal: What was the towel for?
- thought == "first":
  Fergal: You asked was it my first time.
- else:
  Fergal: You went very quiet, when I said there was a buffet.
}
* I thought it was bowls.
  Fergal: With a swab?
  ... 2 #hold
  Fergal: Ah, no. Ah, Jesus, no. #shocked
* Don't worry about it, sir.
  Fergal: The back of your neck's gone red.
  ... 2 #hold
  Fergal: I've brought mints! #shocked
* ...
  ... 2 #hold
  Fergal: Ah, no. Fourteen of us? There's a buffet! #shocked
- ... 4
Fergal: I rang the hotel, to ask where you'd put a coat. I said I was with the fourteen.
... 1
Fergal: He said, "Good for you."
... 2
{ metres_left() > 60 and times("savoy") - before < 6: -> and_again }
-> a_pen

=== and_again ===
Fergal: Turn round. #again
... savoy 25
~ turns = times("savoy")
~ went = did("savoy")
{
- went and near("tavistock-square"):
  Fergal: They're all at it now, that queue. There's a man giving you a one.
- went:
  Fergal: There's a man on that corner giving you a one.
- else:
  Fergal: No. He'll be on all night, that lad.
}
{ went:
  ... 2
  Fergal: No. He's holding a baby. It's all he's got free.
}
... 4
-> a_pen

=== a_pen ===
{ time_for(15):
  Fergal: My girlfriend's always said she wants a big family. I've not known how to bring it up.
  ... 5
}
Fergal: Dad thinks I'm at a feed conference. He's asked me to bring him a pen.
... 4
{ time_for(12):
  Fergal: I've stood in a field with a bull. It was easier. He hadn't got my ears.
  ... 2
}
Fergal: What would you do, if you were me?
* Turn round?
  Fergal: Would you? You're very good.
* Go in. Have a sausage roll.
  Fergal: You're right. You're dead right. Which way are we facing?
* ...
  Fergal: No. I wouldn't know what to say to me either.
- { metres_left() > 60 and times("savoy") - before < 6:
  Fergal: Turn round. #again
  ... savoy 25
}
~ turns = times("savoy")
{
- times("savoy") - before > 5:
  Fergal: Six times you've done that, and you never once sighed.
- times("savoy") == 0:
  Fergal: You've not turned round once. It must be lovely, being you.
}
... 3
Fergal: Hello. I'm Fergal. I can't stop. #whisper
-> arriving

=== arriving ===
Fergal: Is that it? It looks like somewhere you'd be sentenced. #scared
-> kerb

=== kerb ===
{ gave_up:
  Fergal: Bronagh's sent a picture. That's all of them. #whisper
  ... 2
  Fergal: They've got their coats on. They're indoors.
- else:
  Fergal: That's them. In the window. #whisper
  ... 2
  Fergal: The big lad's put his coat on. He's sat down in it. He's taken it off.
  ... 1
  Fergal: Now she's put hers on.
}
* They've all got your ears.
  Fergal: They've all got my coat.
* What are they doing?
  Fergal: They're going. They're not going.
* ...
  Fergal: Every one of them. The whole row.
- ... 2
Fergal: Ah, Jesus. It's hereditary. #hold
... 4
Fergal: What do I owe you?
* { told_free } I said. First booking's free.
  ~ no_charge("your first booking")
  Fergal: There was nothing wrong with it at all. #happy
* { not told_free } Nothing. You're my first booking.
  ~ no_charge("your first booking")
  Fergal: Am I? Are you fine about it?
* Seven pounds.
  ... 2
  Fergal: That's what I cost. #laugh
  ~ tip(-3, "you let him off some of it")
* { a_pen } [There's a pen in the door. Give him that, for his dad.]
  ~ no_charge("your first booking")
  Fergal: "Sleep Clinic."
  ... 2
  Fergal: He'll believe that. #happy
* ... #12s
  Fergal: I'll go by the clock, so. It's been very patient.
- ... 2
Fergal: Have a flower. There's one over.
~ leaves("one carnation")
~ gets_out("fergal")
... 3
~ sound("a-wax-jacket-coming-off")
... 4
~ sound("a-wax-jacket-going-back-on")
... 3
{ gave_up:
  Fergal: Hello. I'm Fergal. I'm fine about it. #outside #whisper
- else:
  ~ sound("a-big-hotel-door")
  ... 2
  Fergal: Hello. I'm Fergal. Is this the feed conference? #outside
  ... 1
  Bronagh: Yes. No. Do you want it to be? #outside
  ... 2
  ~ sound("thirteen-coats-coming-off")
}
-> END

// ---- When the drive butts in.

=== on_savoy ===
{ times("savoy") > turns:
  { once:
    - Fergal: I never said a word! #shocked
    - Fergal: Was that you or me?
  }
}
-> DONE

=== on_hard_brake ===
{ once:
  - Fergal: Was that a sign? It felt like a sign.
  - Fergal: That's made my mind up. No. It hasn't.
}
-> DONE

=== on_bump ===
{ once:
  - Fergal: I've swallowed the mint. #shocked
  - Fergal: There's petals everywhere.
}
-> DONE

=== on_crash ===
{ once:
  - Fergal: Stop. No, drive on. No. Stop. #shocked
}
-> DONE

=== on_stuck ===
{ once:
  - Fergal: This is lovely, this. We could just stay here. #happy
}
-> DONE

=== on_lost ===
{ once:
  - Fergal: Is this not the wrong way? #happy
}
-> DONE

=== resume ===
{ once:
  - Fergal: Sorry. Go on. No, it was me talking.
  - { the_swab: Fergal: Where was I? Fine. I was fine about it. }
}
-> DONE

=== lull ===
{ once:
  - Fergal: Hello. I'm Fergal. I'm only passing. #whisper
  - Fergal: Hello, I'm Fergal, no, don't get up. #whisper
  - { the_bike: Fergal: One of them's called Fergus. We've agreed not to sit together. }
  - { the_penny: Fergal: Nobody's been out with anybody. It's the first thing we checked. }
}
-> DONE

=== gives_up ===
~ gave_up = true
Fergal: I'll walk it from here. I've walked it twice.
-> DONE
