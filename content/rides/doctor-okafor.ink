# title: Doctor Okafor
# about: Dr Okafor is eleven. He has ten pounds sixty in a sandwich bag, and he would like it itemised. Drive like a saint.
# month: 9
# shift: day
# order: 1
# time: 10:05
# passengers: tobe
# cast: Mum = tobe-mum
# pickup: cale-street
# dropoff: natural-history-museum
# minutes: 6
# goal: meter 10.60 It's all he's got. It's in a sandwich bag

// Until the phone speaks, everything he says is true, or a question, or an order. Play it straight. Nobody points it out.
// He is a very small accountant. He is not asking anybody to be sorry for him, and he writes it down when they are.
// Then the tie comes off and he is eleven, and twice as fast, and would like notes on his performance.
// He goes down on the floor for the church the way Mr Prewitt did for the police station in January, and says the same three words. Nobody points that out either.
// Mum can only shout in a whisper while they are singing. When the hymn stops, so does she. The second time she is a word too late.
// The run is Yusuf's drawing, on an envelope on the dashboard. The hut uses "bunking off" and "there's two of them" this evening.
// It is a Sunday, so it really is tariff two. Nobody ever lets him walk, so nobody has ever found out that he would.

VAR over = false               // this ride only: he has mentioned that the meter has gone past ten pounds sixty
VAR hymn = false               // this ride only: his mother is on the phone, and he is not going to chat across her

Tobe: The Natural History Museum, please. I understand it's tariff two on a Sunday.
* You've done your homework.
  Tobe: On Friday. It's the quietest night.
* You on your own, sir?
  Tobe: On Sundays. #tired
* ... #6s
  Tobe: I can wait while you look it up.
- ... near sydney-street 15
-> the_church

=== the_church ===
~ looks("tobe", "hide")
~ sound("somebody-getting-down-on-the-floor-of-your-cab")
... 2
* What are you doing down there?
  Tobe: Waiting. #whisper
* It's only a church.
  Tobe: It's that church. #whisper
* ...
  Tobe: Please keep going. #whisper
- Tobe: Are we past? #whisper
... 2
~ looks("tobe", "neutral")
Tobe: They always want to know how Mum is. #tired #hold
... 1 #hold
Tobe: You'll never hear her complain.
... 3
~ sound("coins-in-a-sandwich-bag")
... 1
Tobe: I have ten pounds sixty. When it says that, you can let me out.
Tobe: Might I have it itemised? It's for my records.
~ sound("pen-on-paper")
-> the_letter

=== the_letter ===
... 5
~ sound("a-stiff-letter-being-unfolded")
Tobe: "Dear Dr Okafor. Thank you for your ninth letter."
Tobe: Their diplodocus has got a bit of tail in its neck. I've been telling them since Easter.
* And nobody noticed?
  Tobe: It's an easy mistake. I'm not going to be horrible about it.
* You're a doctor?
  Tobe: It's on the envelope.
* ...
  Tobe: It's all right. They didn't notice, either.
- ... 1
Tobe: Half past ten, the members' talk. "Dr Okafor and guest." #hold
... 1 #hold
Tobe: I put my briefcase down as the guest.
-> staff

=== staff ===
... 4
Tobe: Would you excuse me? I ought to ring home.
... 2
Tobe: Mum? Did you take the white one?
... 2
Tobe: The white one, Mum. #tired
... 1
Tobe: Sorry about this. Staff. #whisper
... 2
Tobe: Is that the soup, or is it the drain stuff?
... 3
Tobe: Put the spoon down, Mum.
... 2
Tobe: And is the boiler still banging? Then don't stand next to it.
... 3
Tobe: I rang the council. They said they'd like to speak to a grown-up. #hold
... 2 #hold
Tobe: I said, so would I. #hold
... 5
-> every_penny

=== every_penny ===
{
- fare() > 10.60:
  ~ over = true
  Tobe: That's my ten pounds sixty. Shall I walk from here? #tired
- stopped():
  Tobe: It charges for this as well, you know. Standing.
- else:
  Tobe: Don't slow down for me. It charges for that as well.
}
* I'll switch it off, doctor.
  Tobe: I'd have to declare it. #sad
* I'll see you right, son.
  Tobe: Would you put that in writing? #sad
* ...
  Tobe: Take your time. People do, about here.
- ... 2
Tobe: You've been very kind. I'll write that down.
~ sound("pen-on-paper")
... 3
-> what_white_one

=== what_white_one ===
~ hymn = true
~ sound_on("a-hymn-in-a-top-pocket")
... 3
Mum: Tobe? #phone #whisper
Tobe: ... 2 #shocked #hold
Mum: What white one? I'm in church. #phone #whisper
... 2 #hold
Mum: Tobechukwu. Are you in a TAXI? #phone #whisper
... 1
Tobe: I've actually rung her. I never actually ring her. #whisper #shocked
Mum: And who is "staff"? #phone #whisper
Tobe: Say you're a bus. #whisper
* I'm a bus, Mrs Okafor.
  Mum: What NUMBER? #phone #whisper
* Good morning, Mrs Okafor.
  Mum: That is not a bus. #phone #whisper
* ...
  Mum: I heard that. A BUS? #phone #whisper
- Mum: You wait. I am going to take that briefcase, and I am going to— #phone #whisper #hold
~ sound_off("a-hymn-in-a-top-pocket")
... 2 #hold
Mum: Amen. #phone #whisper
~ hymn = false
... 2
~ sound("a-tie-on-elastic-coming-off")
Tobe: It's the sermon now. She can't talk till the next hymn. We've got ages.
-> in_columns

=== in_columns ===
* How's the boiler?
  Tobe: What boiler?
* You told me she was ill!
  Tobe: I asked her a question. You did the ill.
* ...
  Tobe: I never said I was a doctor, either. I just didn't say I wasn't.
- ~ sound("two-briefcase-locks")
Tobe: I've done eleven taxis since July. It's all in here. What I said, what they gave me.
Tobe: Are you cross, or are you going to cry? I have to put one.
* Cross.
  Tobe: They all start off cross.
* Did you ever ring the council?
  Tobe: Yes. It was about a skip.
* ...
  Tobe: I'll put "not yet".
- Tobe: Was the spoon too much? The spoon's new.
... 1
Tobe: The white tablet's worth four pounds more than the boiler. I'm dropping the boiler.
... 2
Tobe: I've done this cab before, look. "August. Terry. Twenty pounds. Cried." #hold
... 1 #hold
Tobe: He gave me his sandwich as well. I had to put that under "other".
-> the_claw

=== the_claw ===
... 3
Tobe: There's a cast of a claw in the shop. Ninety-five pounds. I've got eighty-four pounds forty.
* Couldn't you ask your mum?
  Tobe: She offered.
* That's not earning it.
  Tobe: I do the voice and everything! #shocked
* ...
  Tobe: Mum did offer.
- Tobe: I'd sooner earn it.
... 3
{ fare() > 10.60 and not over and progress() < 97: -> gone_over }
-> bunking_off

=== gone_over ===
~ over = true
Tobe: That's it gone over. This is where I say I'll walk.
* Off you go, then.
  ... 2 #hold
  Tobe: There isn't a column for that. #shocked
* You'll do no such thing.
  Tobe: That's word for word, that. That's what Terry said.
* ...
  Tobe: Nobody's ever let me.
- ... 3
{ bunking_off: -> the_next_hymn }
-> bunking_off

=== bunking_off ===
Tobe: Who's bunking off?
* You are.
  Tobe: Not me. On your dashboard.
* That? That's a run. Nobody can work it out.
  Tobe: It's bunking off.
* ...
  Tobe: On this envelope.
- Tobe: Look, it could go straight on, and it turns. You don't go past the shops, they know your mum.
Tobe: You don't go past the bus stop. And if there's no way round, you get on the floor.
... 4
~ sound("an-envelope-being-turned-the-right-way-up")
Tobe: You had it upside down. There's two of them.
* Two of who?
  Tobe: I don't know. It's a map.
* How can you tell?
  ... 1
* ...
- ... 1
Tobe: You wouldn't go that far round on your own. #hold
... 5 #hold
... 4
-> the_last_bit

=== the_last_bit ===
... 80% 60
{ fare() > 10.60 and not over and progress() < 97: -> gone_over }
-> the_next_hymn

=== the_next_hymn ===
~ hymn = true
~ sound_on("a-hymn-in-a-top-pocket")
... 2
Mum: Is that bus still there? #phone #whisper
* I am, Mrs Okafor. He's been no trouble.
  Mum: Since when? #phone #whisper
* He's a credit to you.
  Mum: How much has he had? #phone #whisper
* ...
  Mum: I know that quiet. That is twenty pounds. #phone #whisper
- Mum: He pays you. Every penny. And he is grounded. #phone #whisper
... 1
Mum: Did he do the boiler? We haven't GOT a boiler! We are all— #phone #whisper #hold
~ sound_off("a-hymn-in-a-top-pocket")
Mum: ELECTRIC! #phone #shout #hold
... 3 #hold
~ sound("one-cough-in-a-very-big-church")
... 2 #hold
Mum: Amen. #phone #whisper #again
~ hymn = false
-> arriving

=== arriving ===
Tobe: Just here, please. Behind the pushchairs.
-> kerb

=== kerb ===
{ gives_up: -> walks_it }
{
- winning("meter") and not smooth():
  Tobe: You got it under. I think I'll walk home.
- winning("meter"):
  Tobe: You got it in. They all say they will. Nobody ever has.
- over:
  Tobe: It's all right about the meter. I'd only have to break into the claw.
- else:
  Tobe: It's gone over. That's all right. I'd only have to break into the claw.
}
~ sound("coins-in-a-sandwich-bag")
... 2
Tobe: It's the same ten pounds sixty. I've had it since July. I've never had to open it.
... 3
Tobe: Eighty-four pounds forty, and ten pounds sixty. I'll let you do that one. #sad
* [Take the money. His mum said.]
  ~ tip(-4, "he's eleven")
  ... 2
  Tobe: That's fair. #sad
  ... 3
  Tobe: It's half-term in four weeks.
* What do you charge for an opinion, doctor?
  ~ no_charge("one opinion, by a specialist")
  Tobe: ... 3 #shocked #hold
  Tobe: Ten pounds sixty. #happy
  ... 2
  ~ sound("pen-on-paper")
  Tobe: I'll have to do a new column.
* ... #12s
  Tobe: That's what Terry did. Just before.
  ... 3
  Tobe: I'll leave it on the seat. Then it's nobody's fault.
  ~ no_charge("it's nobody's fault")
  ~ leaves("ten pounds sixty, in a sandwich bag")
- ... 2
~ sound("a-tie-on-elastic-going-back-on")
~ gets_out("tobe")
... 2
* Doctor Okafor!
  ... 2
  Tobe: The man on the gate didn't hear you. #outside #whisper
* Is there even a talk?
  Tobe: Yes. I'm not giving it. #outside
  ... 2
  Tobe: I sit in the second row and correct it. #outside
* ...
  Tobe: You're meant to hold the door and say it. Everybody says it. #outside
  ... 2
  Tobe: Terry said it twice. #outside
- -> END

=== walks_it ===                   // only if he has had enough of you, wherever that is
~ gets_out("tobe")
~ sound("cab-door")
... 3
{ in_columns: -> nobody_here }
~ sound("a-hymn-in-a-top-pocket")
... 2
Mum: Tobe? What white one? I'm in church. #outside #whisper
... 3 #hold
~ sound("somebody-small-running-with-a-heavy-briefcase")
... 1
Tobe: Thank you, driver! #outside #shout
-> END

=== nobody_here ===
~ sound("a-tie-on-elastic-going-back-on")
... 2
* Doctor Okafor!
  ... 2
  Tobe: There's nobody here. You can stop. #outside
* ...
  Tobe: They'll have got as far as the neck by now. #outside
- -> END

// ---- When the drive butts in. Two different boys: the one with the tie on, and the other one. In between, it is his mother.

=== on_hard_brake ===
{
- hymn:
  { once:
    - Mum: What was THAT? #phone #whisper
  }
- in_columns:
  { once:
    - Tobe: You were ever so gentle before.
    - Tobe: Was that about the boiler?
  }
- else:
  { once:
    - Tobe: Does your mum know you drive like this?
  }
}
-> DONE

=== on_bump ===
{
- hymn:
- in_columns:
  { once:
    - Tobe: I could do a neck. I've never done a neck. #happy
  }
- else:
  { once:
    - Tobe: Don't worry about me. #tired
  }
}
-> DONE

=== on_crash ===
{
- hymn:
  { once:
    - Mum: What was THAT? #phone #whisper
  }
- the_claw:
  { once:
    - Tobe: I'm putting that under "other".
  }
- in_columns:
- else:
  { once:
    - Tobe: Is that extra? #scared
  }
}
-> DONE

=== on_red_light ===
{
- hymn:
- in_columns:
  { once:
    - Tobe: Was that because of me? #happy
  }
- else:
  { once:
    - Tobe: I shan't put that down.
  }
}
-> DONE

=== on_stuck ===
{
- hymn:
- in_columns:
  { once:
    - Tobe: Is this traffic, or are you thinking what to do with me?
  }
- else:
  { once:
    - Tobe: It's twenty pence every thirteen point nine seconds. I try not to look.
  }
}
-> DONE

=== on_lost ===
{
- hymn:
- in_columns:
  { once:
    - Tobe: This isn't the way. Are you taking me to her? #scared
  }
- else:
  { once:
    - Tobe: This is further. It's all right. I can walk from further.
  }
}
-> DONE

=== on_savoy ===
{
- hymn:
- in_columns:
  { once:
    - Tobe: You're not taking me back! #shocked
  }
- else:
  { once:
    - Tobe: We've paid for this bit.
  }
}
-> DONE

=== on_smooth ===
{
- hymn:
- in_columns:
  { once:
    - Tobe: You can drive normally now.
  }
- else:
  { once:
    - Tobe: Are you always this careful, or is it me?
  }
}
-> DONE

=== on_speeding ===
{
- hymn:
- in_columns:
  { once:
    - Tobe: You go faster when you're cross.
  }
- else:
  { once:
    - Tobe: Is it twenty along here, or is that only for other people?
  }
}
-> DONE

=== resume ===
{
- hymn:
- in_columns:
  { once:
    - Tobe: Anyway.
  }
- else:
  { once:
    - Tobe: It's fine. It's nothing. #tired
  }
}
-> DONE

=== lull ===
{
- hymn:
- in_columns:
  { once:
    - Tobe: I did a church first, for practice. They came round with a lasagne.
    - Tobe: A cabbie in July told me about his own mum, the whole way. I only got two pounds.
    - Tobe: The claw's off a Baryonyx. A plumber found it. In Surrey.
    - Tobe: You can ask me about vertebrae, if you want. Nobody does.
  }
- else:
  { once:
    - Tobe: I haven't got to do the shopping today. It's the first Sunday in a year.
    - Tobe: Do you get many doctors?
    - Tobe: Have you got children? You'd be very good at it.
  }
}
-> DONE

=== gives_up ===
{ in_columns:
  Tobe: I'll get out here. You've been very decent about it.
- else:
  Tobe: I'll walk from here. I'm quite used to it. #tired
}
-> DONE
