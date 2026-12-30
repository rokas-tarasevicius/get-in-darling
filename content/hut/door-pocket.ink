# title: Door pocket
# about: You have cleared out the door of the cab. Terry wants his sandwich. There was a letter under it.
# passengers: terry, reet
# doing: Missing a sandwich
# months: feb
# order: 2
# keeps: terry_letter

// The letter is last October's. He was reviewed at Christmas, he has a machine, he has told the licensing. He snores.
// The date is at the top, and nobody ever reads the top. In October somebody can.
// Whatever you do with it, Reet has read it by the end of the week. They think he is dying and that it will cost him his badge.
// So nobody asks him, and they are nice to him instead, for eight months.
// The letter and the sandwich are read out at the same time, at the same speed, and each of them thinks theirs is the bad news.

VAR terry_letter = "put back"     // "put back", "reet" (you took it to the hatch) or "terry" (you asked him, and now he knows what they think)

Terry: Somebody's been in my door.
* It wanted doing.
  Terry: I know to the inch what's in that door.
* That sandwich was green.
  Terry: That wasn't old. That was resting.
* ...
  Terry: Don't look at the ceiling.
- Terry: A to Z. De-icer. Half a sausage sandwich. So where is it?
~ sound("a-letter-being-unfolded")
... 1
Narrator: St Thomas' Hospital. Dear Mr Noakes.
Terry: That was my Thursday, that sandwich.
Narrator: "...episodes in which you stop breathing altogether."
Terry: It had sauce on it and everything.
Narrator: "You must not drive until you have been reviewed. Please bring your partner."
... 3
Terry: What's that you've got?
* It's from St Thomas', Terry.
  -> ask_terry
* [Take it over to the hatch.]
  -> show_reet
* [Put it back in the door.]
  -> put_it_back
* ... #12s
  -> put_it_back

=== ask_terry ===
~ terry_letter = "terry"
Terry: Give it here.
... 2
Terry: "Stop breathing altogether." #laugh
Terry: That's October, that is. Look at the top. I snore!
Terry: They give me a machine. It's like going to bed with the hoover.
* You're not dying?
  Terry: Not so's you'd notice.
* Are you all right to drive?
  Terry: I've been reviewed. I've told the licensing.
* ...
  Terry: You thought I was a goner. Look at you. #happy
- Terry: I'm as legal as you are.
... 2
Terry: Only, Reet give me two sausages this morning.
... 2
Terry: I never asked for two sausages.
Reet: You stay sat down, Terry! I'll bring it over to you! #shout
... 3
Terry: Oh, no.
... 2
Terry: Don't you dare tell them. #happy
-> END

=== show_reet ===
~ terry_letter = "reet"
Reet: What's this? Read it out, I haven't got my glasses.
* "St Thomas' Hospital, the ninth of—"
  Reet: Never mind the top. Hold it further off.
* [Hold it under the light.]
  Reet: Never mind the top. Go down. Stop.
* ...
  Reet: Not that close. And never mind the top.
- Reet: "Episodes in which you stop breathing..."
... 2
Reet: "Altogether." #whisper
... 2
Terry: It had onions in! #shout
Reet: And he's driving on that. #whisper
* You should tell him.
  Reet: You tell him.
* Does he know?
  Reet: It's been opened, hasn't it?
* ...
  Reet: Don't look at me. You tell him.
- Reet: "Please bring your partner." That's you.
Reet: They'd have the badge off him. He'd cry. I can't have him crying, I've got bread in. #whisper
Reet: Nobody says nothing. We'll be nice to him. #whisper
Terry: Am I getting this tea, or what? #shout
Reet: Coming, my darling!
... 4
Terry: What have I done? #scared
-> END

=== put_it_back ===
~ terry_letter = "put back"
Terry: That's it. Put it back how you found it.
Reet: I'm going through that door myself, Friday. You owe me for eleven teas.
Terry: You leave my door alone!
Reet: Why, what's in it?
Terry: How should I know? I don't read half of it.
... 2
Reet: I will.
-> END
