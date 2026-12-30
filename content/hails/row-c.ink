# title: Row C
# about: Liam has had three standing ovations tonight, and he was not in any of the shows.
# passengers: liam
# to: pub, station, street
# from: theatre
# when: night
# weight: 2
# keeps: liam_clapped

VAR liam_clapped = false        // true once he has got a bus queue to applaud you
VAR liam_lesson = "none yet"    // from a-good-turnout: "fish" or "trumpet", what the dead man taught him

Liam: Three standing ovations tonight. My knees have gone. #tired
* What were you in?
  Liam: Row C.
* You an actor, then?
  Liam: Audience.
* ...
  Liam: Tough house.
- ... 3
-> first_up

=== first_up ===
Liam: They pay me to be first up. I'm six foot two.
Liam: Row D can't see, so they get up. Then row E can't see.
Liam: People think it's emotion. It's mostly height.
* Is that a job?
  Liam: My mum rang up to check.
* Isn't that cheating?
  Liam: They can sit down whenever they like. They'll just see my back.
* ...
  Liam: Three years of drama school, that.
- ... 40%
-> last_ten_minutes

=== last_ten_minutes ===
Liam: I only see the last ten minutes, then leg it up Shaftesbury Avenue.
{ shuffle:
  - Liam: There's one with an orphan. No idea. Everybody's thrilled for her.
  - Liam: There's one where they're all dead, but they're singing. Good for them.
}
... 70%
Liam: I were an understudy, two years. Never got on.
... 1
Liam: The lead had a cold once. I made him soup.
-> kerb

=== kerb ===
Liam: Right. Don't move. #happy
~ gets_out("liam")
... 2
~ sound("one-man-clapping-on-the-pavement")
... 4
~ sound("a-whole-bus-queue-joining-in")
~ liam_clapped = true
... 4
* What are they clapping for?
  Liam: They've no idea. They never have. #outside
  Liam: Somebody just has to go first. #outside #happy
* [Clap him back.]
  ~ sound("you-clapping-him-back")
  ~ tip(5, "clapping back")
  ... 3
  Liam: It's right loud from this side. #outside #cry
* ...
  Liam: Put your light on. That's your bow. #outside #happy
- -> END

=== on_smooth ===
{ once:
  - ~ sound("polite-clapping-from-the-back-seat")
    Liam: Sorry. Habit.
}
-> DONE

=== on_savoy ===
{ once:
  - ~ sound("loud-clapping-from-the-back-seat")    // he does not say sorry for this one
}
-> DONE

=== lull ===
{
- liam_lesson == "fish":
  Liam: I caught one, by the way. Little roach. He'd have been that proud.
- last_ten_minutes:
  Liam: I like an ending. Everyone's been forgiven by the time I get there.
}
-> DONE

=== on_stuck ===
{ once:
  - Liam: Nobody's moving. That's when you want somebody to go first.
  - Liam: I've sat through worse. That were three hours, with a harp.
}
-> DONE
