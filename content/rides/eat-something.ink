# title: Eat something
# about: Three ladies in their church clothes are watching a very big house with a stopwatch, and they won't say what is coming out of it.
# month: 8
# shift: night
# order: 3
# time: 22:05
# passengers: baby, luz, marivic
# pickup: bedford-gardens
# via: airlie-gardens, peel-street, campden-street, sheffield-terrace, hornton-posts
# dropoff: notting-hill-gate
# minutes: 7
# goal: wait 40 "Five minutes, please. Do not turn it off"

// The driver thinks it is a burglary, and everything they say up to "Drive, please" would do for one. All of it is true.
// Rosalie gets in at the stop, so she is not on the passenger row. She does not say a word until the kerb, whatever the drive does. Not even an "ow".
// Auntie Baby is never in a hurry and never raises her voice. Everything she wants from you sounds like supper.
// Luz gets out to hold the door. That is also what keeps the cab standing until Rosalie is in it.
// The posts are about 1,200 metres from the end, and the prayer starts just before them. Move the route and "last 1340" moves too.
// Nobody says what this is, or where they are taking her. The passport stays behind. It comes to the hut in November, and nobody asks.

VAR counting = false          // this ride only: he has met the first hump

~ sound_on("whistles-going-home-a-mile-away")
Baby: Airlie Gardens, please. Where there is no lamp.
* What number?
  Baby: No number, thank you.
* Been to church, ladies?
  Luz: You see? It works.
* ...
  Baby: This one does not ask. Good.
- ... 2
Baby: Do you have children, driver?
... 3
Baby: Do you have insurance?
* What for?
  Luz: Fully comprehensive would be best.
* What are we going to do?
  Baby: We are going to sit.
* ...
  Luz: I'll put "did not say".
- ... at airlie-gardens
-> five_minutes

=== five_minutes ===
Baby: Here. Five minutes, please. Do not turn it off.
... 2
Baby: Nobody goes up the steps. We are only ladies in a taxi.
Luz: Twenty-five thousand, two hundred and sixty. #whisper
* What is?
  Luz: What's coming out of that gate. #whisper
* I don't want any trouble, ladies.
  Baby: There is no trouble. There is flan.
* ...
  Luz: Before interest. #whisper
- ... 1
~ gets_out("marivic")
~ sound("a-cab-door-shutting-very-quietly")
... 2
Marivic: Two upstairs. Dog's in the window. #outside #whisper
Baby: What is he doing?
Marivic: Looking at me. #outside #whisper
... 2
Baby: And the son?
Marivic: Carnival. He took the car. He took a whistle. #outside #whisper
... 3
Baby: In Belgravia we did seven minutes.
Luz: Belgravia had back stairs.
... 3
Baby: You eat from a machine, driver. I can tell. My sister's girl is the same.
... 3
~ sound("a-side-gate-opening")
Marivic: Gate, Auntie. #outside #whisper #hold
~ gets_out("luz")
... 2 #hold
Luz: What's she got? #outside #whisper
Marivic: The recycling. #outside #whisper
~ sound("bottles-in-a-box")
... 4 #hold
Marivic: She's at the bins. #outside #whisper #hold
... 5 #hold
Marivic: She's past the bins. #outside #whisper #hold
... 2 #hold
~ sound("bare-feet-on-a-pavement")
... 3 #hold
~ gets_in("rosalie")
~ gets_in("luz")
~ gets_in("marivic")
~ sound("a-cab-door-shutting-very-quietly")
Baby: Drive, please.
-> eleven_forty

=== eleven_forty ===
... 3
Baby: Eleven minutes forty.
* What did she get?
  Luz: Nothing. Since March.
* Where is it, then?
  Marivic: On the tip-up seat.
* ...
  Baby: You can look. She is only small.
- ... 2
Baby: Next time, shoes.
... 3
-> our_girl

=== our_girl ===
{ gives_up: -> arriving }
~ sound("a-very-loud-car-coming-round-a-corner")
... 2
Marivic: That's the son.
Rafe: That's our girl! Mummy! That's our girl! #outside #shout
... 1
Luz: Whose girl? #angry
~ goal("lose-tail It's gold, and it's gaining")
* I can't outrun that.
  Baby: No. But he cannot go over a bump.
* [Put your foot down.]
  Baby: Good. He cannot go over a bump.
* ... #6s
  Baby: He is very low. He cannot go over a bump.
- Marivic: Four inches, he's got. I measured it while he was at brunch. #hold
Baby: Peel Street, Campden Street, Sheffield Terrace. There are fourteen.
-> hail_mary

=== hail_mary ===
{ gives_up: -> arriving }
{ winning("lose-tail"):
  Luz: I can't see him.
  Baby: Listen. #hold
  ... 3 #hold
- else:
  ... bump 5
}
~ sound("a-gold-car-leaving-its-chin-on-a-speed-bump")
~ counting = true
Marivic: One.
Luz: Hail Mary, full of grace, five months at four hundred and sixty, owing. #hold
... 3
Luz: The Lord is with thee, and so is he, eighty-eight hours a week.
... 4
Rafe: Mummy's ringing the police! #outside #shout
Luz: Good! Tell them her solicitor's in the taxi! #shout
... 4
~ sound("a-gold-car-leaving-its-chin-on-a-speed-bump")
Marivic: He's stopping for it. No. He's leaving it there.
Luz: Blessed art thou among women, twelve days' holiday, never taken.
Baby: At the bottom of Hornton Street there are two posts. Seven feet.
-> flan

=== flan ===
{ gives_up: -> arriving }
~ sound("a-plastic-lid-coming-off")
Baby: Driver. Eat something.
* I'm being chased!
  Baby: And when did you last eat?
* [Open your mouth.]
  Baby: Good. You are too thin at the back.
* ... #6s
  Baby: I will put it through the hole for the money.
- ... 1
~ sound("a-flan-landing-on-a-dashboard")
Baby: That is in your heater now. Never mind. I have another.
-> two_posts

=== two_posts ===
{ gives_up: -> arriving }
... last 1340 90
{ not on_road("Hornton Street") and not on_road("Hornton Place") and not on_road("Drayson Mews"): -> he_went_that_way }
Luz: How wide is this taxi?
* Six foot eight.
  Luz: With the mirrors? #scared
* [Fold the mirrors in.]
  ~ sound("two-door-mirrors-folding-themselves-in")
  Luz: Why is it doing that? #scared
* ... #5s
  Marivic: Don't tell her.
- Luz: Pray for us sinners, now, and at the hour of our death. #whisper #hold
... 2 #hold
~ sound("two-posts-going-past-very-close")
... 2 #hold
Luz: Amen. #hold
... 2 #hold
Luz: How wide is he? #hold
-> the_noise

=== he_went_that_way ===
Marivic: He's gone that way. He thinks it's quicker.
... 3
Luz: How wide is he? #hold
-> the_noise

=== the_noise ===
~ sound("a-gold-car-becoming-part-of-kensington")
... 3 #hold
Marivic: Seven foot two. #hold
... 1 #hold
~ sound("one-small-peep-on-a-carnival-whistle")
... 2 #hold
{ not winning("lose-tail"):
  ~ no_goal("lose-tail")
}
Rafe: Mummy? #outside #scared
... 3
Marivic: He can't get the door open.
... 2
Baby: No. #hold
... 1 #hold
Baby: You get used to it. #hold
... 10 #hold
-> good_napkins

=== good_napkins ===
{ gives_up: -> arriving }
Baby: Driver, this is Rosalie.
* Hello, Rosalie.
  ... 3 #hold
  Baby: She says hello.
* Is she all right?
  Baby: Not yet.
* ...
  Baby: She is not talking, also. You will get on.
- ... 5
Luz: You can put the milk bottle down now.
... 4 #hold
Baby: Leave her. With me it was an iron. #hold
... 1
Marivic: I had their dog.
Luz: We sent him back. In a taxi.
... 3
Baby: I did not speak until the Thursday.
Marivic: I've not stopped since.
... 10
Luz: Four hundred and sixty. And they stopped that in March. #angry
* A week?
  Luz: A month.
* That's not twenty-five thousand.
  Luz: Four sixty's what they told her. Twenty-five's what it is.
* ...
  Luz: A month. Less the uniform.
- ... 6
-> the_passport

=== the_passport ===
{ gives_up: -> arriving }
Luz: And the passport?
... 3 #hold
Baby: It will be in with the good napkins. Mine was. #hold
... 12
Luz: That's twelve, Auntie.
Marivic: Thirteen, with the dog.
... 78% 60
Luz: She's still got that bottle.
Baby: She has rinsed it.
... 5
-> arriving

=== arriving ===
Marivic: Four-by-four, behind us. That's Mummy.
Baby: Here is fine, please. By the dustmen.
-> kerb

=== kerb ===
{ gives_up: -> we_will_walk }
~ sound("two-dustcarts-closing-up-behind-you")
... 2
~ sound("a-four-by-four-hooting")
Una: You hoot me again, I'm going back to start from the other side. #outside
... 2
Baby: Who is that lady? I like her hat.
... 1
Luz: Receipt, please, driver. It's going on the bill.
* Who do I make it out to?
  Luz: Mrs Hartley-Bright. With the hyphen.
* No charge, ladies.
  Luz: Charge. Charge a lot. She's paying.
* ...
  Luz: Put the waiting on. Put the flan.
- ~ tip(20, "Mrs Hartley-Bright's treat")
~ sound_off("whistles-going-home-a-mile-away")
~ sound("a-plastic-lid-coming-off")
... 2
* Who came for you, Auntie?
  ... 5 #hold
  Baby: Eat something. #again #hold
* [Put the heater on, for her feet.]
  ~ sound("a-heater-full-of-flan")
  ... 2
  Baby: That is the flan.
  ... 1
  Baby: Eat something. #again #hold
* ... #10s
  Baby: Eat something. #again #hold
- ... 4 #hold
Rosalie: What is this? #whisper #hold
... 2 #hold
Baby: Flan.
... 3 #hold
Rosalie: I know it's flan. #whisper #hold
... 1 #hold
~ sound("a-very-big-laugh-out-of-somebody-very-small")
... 5
~ leaves("one milk bottle, rinsed")
-> END

=== we_will_walk ===         // only if they have had enough, wherever that is
Baby: We will walk. Somebody give her some shoes.
~ sound("a-pair-of-trainers-coming-off")
... 2
Marivic: They're a five. #hold
... 2
~ leaves("one milk bottle, rinsed")
-> END

// ---- When the drive butts in. In the chase, everything you do is something he has to do after you.

=== on_bump ===
{
- the_noise:
- counting:
  ~ sound("a-gold-car-leaving-its-chin-on-a-speed-bump")
  { once:
    - Luz: Blessed is the fruit of thy womb, that was his exhaust.
    - Marivic: He's got out to look at it. He's got back in.
    - Luz: Holy Mary, Mother of God, that was his number plate.
  }
}
-> DONE

=== on_hard_brake ===
{
- five_minutes and not eleven_forty:
- else:
  { once:
    - Baby: Mind the flan.
    - Baby: There is no hurry.
  }
}
-> DONE

=== on_hard_corner ===
{ our_girl and not two_posts:
  { once:
    - Luz: Holy Mary. #shout
    - Baby: Good. And again.
  }
}
-> DONE

=== on_near_miss ===
{ our_girl and not two_posts:
  { once:
    - Luz: Deliver us from evil. That's a different one. #scared
  }
}
-> DONE

=== on_crash ===
{
- our_girl:
  { once:
    - Baby: Never mind. It is going on the bill.
  }
- else:
  { once:
    - Baby: Not yet, please.
  }
}
-> DONE

=== on_speeding ===
{ our_girl and not the_noise:
  { once:
    - Marivic: That's a noise camera. That's his. You don't make any.
  }
}
-> DONE

=== on_savoy ===
{ our_girl and not the_noise:
  { once:
    - Rafe: Mummy, it's coming back! #outside #shout
  }
}
-> DONE

=== on_airborne ===
{ counting and not the_noise:
  { once:
    - Luz: Now and at the hour, now and at the hour, now— #scared
  }
}
-> DONE

=== on_stuck ===
{ our_girl and not the_noise:
  { once:
    - Baby: He is stuck also. Nobody worry.
  }
}
-> DONE

=== resume ===
{ counting and not the_noise:
  { once:
    - Luz: Overtime. I was on overtime.
    - Baby: Never mind that.
  }
}
-> DONE

=== lull ===
{
- good_napkins:
  { once:
    - Luz: And it's a bank holiday. That's nothing extra, in law. I've written it down anyway.
    - Baby: You can have the flan back out of the heater. It will be warm now.
  }
- not five_minutes:
  { once:
    - Baby: Slowly, please. We are a little early.
    - Luz: How many points have you got? On the licence?
  }
}
-> DONE

=== gives_up ===
Baby: Thank you, driver. You did your best.
-> DONE
