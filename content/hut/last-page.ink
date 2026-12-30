# title: The day after
# about: The hut, once it has finally struck. A page comes off a calendar, somebody gets the run, and Yusuf drives everybody home.
# passengers: reet, laurie, prewitt, yusuf, mrs-miah
# cast: Voice = sandra
# doing: Holding the door. Just this once
# months: dec
# order: 9
# finale: yes
# keeps: run_kept_by

// Everybody is tired and nobody makes a speech. Play it like the end of any other shift.
// Whatever he had by the river, he does not know Laurie from Adam by now. They have had a very nice evening.
// He thinks that the hut is his waiting room. The dog is on Dave's chair.
// Mrs Miah cleaned the Carriage Office at night, for nine years. He always lifted his feet. She has not stopped cleaning.
// Maurice asked a young man the time once, in 1978. He has always said that he would ask him again. This time nothing happens.
// Laurie has had that bag on his knee since ten past eleven. It is the calendar. In the cab he said that it was for after. "Both paws" is from July.
// "What comes next?" Nobody answers him, because they all know what is on the second. He does not.
// "It was given to me" is what he said to the constable, about the badge. He was frightened then. He is not now.
// Leave the silence after the page alone.
// Alan is the traffic lights over the road. He goes green at twenty to four, when she waves. It is ten past twelve, and she has not waved. Nobody points at that.
// The two words are the ones that Sandra has recorded for a crossing, for when they have got over. Reet takes them for Alan's. Nobody puts her right.
// It is ten past twelve by Big Ben, whatever anybody's phone says. Where the game knows the row, put "# time: 00:10" in the header.

VAR run_kept_by = "nobody"       // "nobody", "yusuf" or "imogen": who the run goes to
VAR arthur_badge = true          // he has a pink one on, from the bookshop
VAR reg_knows = true             // he has known since June that Mr Prewitt is alive
VAR maurice_knows = true         // so has he, since May
VAR una_knows = true             // she has her brother back. She charges the police six pounds and people four

~ sound("the-hut-door")
Reet: Cabbies only past the—
... 4
Reet: Oh, go on. Just this once.
~ sound("ten-chairs-scraping-back")
... 3
Prewitt: You may sit.
~ sound("nobody-sitting-down")
... 2
Prewitt: There is a dog on that chair.
Reet: She's on nights.
... 3
Prewitt: Next.
... 4
Yusuf: I've been, sir. #whisper
... 2
Prewitt: Good evening, Mrs Miah.
Mrs Miah: Good evening, Mr Prewitt. Feet.
~ sound("one-pair-of-feet-being-lifted-for-a-broom")
... 3
Laurie: He knows the cleaner.
... 3
{ reg_knows:
  ~ sound("leather-creaking-for-some-time")
  Reg: Good morning, Mr Prewitt.
  Prewitt: Good morning, Sergeant.
  ... 2
  Reg: Twenty-one years, I thought you were undercover.
  Prewitt: I thought you were.
  ... 3
}
{ maurice_knows:
  Maurice: I asked you the time, once.
  ... 2
  Prewitt: Did I tell you?
  Maurice: You did.
  Prewitt: Good.
  ... 4
  Maurice: What is it now?
  ... 2
  Prewitt: Ten past twelve.
  ... 3
  Maurice: Thank you.
  ... 4
}
{ una_knows:
  Una: Still in the tie. They're four pounds, the patties. Six to the police.
  ... 2
  Una: No. Put it away.
  ... 2
}
-> the_bag

=== the_bag ===
Reet: Come on, then. What's in the bag?
~ sound("a-kitten-in-a-boot-coming-out-of-a-carrier-bag")
... 2
Yusuf: Both paws. #whisper
Reet: You never kept that.
Laurie: It was the day after. I couldn't very well throw away the day after.
... 2
Prewitt: It is the wrong day.
Laurie: It is. It's been the wrong day for some time.
Prewitt: What comes next?
... 6
Prewitt: Well. One can't stay on the first.
~ sound("paper-tears")
... 6
Laurie: What is it?
Prewitt: It is the same kitten.
... 4
Prewitt: Mr Miah. Your badge is not straight.
... 3
Prewitt: It is now.
{ arthur_badge:
  ... 1
  Yusuf: I like yours, sir.
  Prewitt: Thank you. It was given to me. #happy
}
-> who_has_it

=== who_has_it ===
... 3
Reet: That's Dave's squash. Everybody have some. Nobody ask.
~ sound("ten-paper-cups")
... 4
Reet: Did he say anything? Down there? #whisper
... 2
Laurie: He said there was a drip.
... 4
Laurie: So who's got it now, that run? He's lost it.
Laurie: And I never knew it. I was looking at him.
* Yusuf.
  ~ run_kept_by = "yusuf"
  Yusuf: It's not in the Book.
  Laurie: No. Don't put it in.
* Put it on Imogen's map.
  ~ run_kept_by = "imogen"
  Imogen: It'll say there's no reason to go that way. #outside
  Laurie: There isn't, now.
* I'll hang on to it.
  Laurie: Once a year, then. With your light on.
* ...
  Prewitt: Quite right. You have seen nobody.
- ... 3
Laurie: We'll wait in the cab. You stop here and have your tea.
~ sound("cab-door-shuts")
... 5
Reet: What are they doing?
Yusuf: Nothing. Talking.
Reet: What about?
Yusuf: I think they're having a row.
Reet: On New Year's Eve? What about?
... 4
Yusuf: The route.
... 4
Reet: D'you want another tea?
* I'm dying for a wee, Reet.
  Reet: Well, you can't go out there. It'd be rude.
* That's my third.
  Reet: Mum had three.
* ...
  Reet: You've got your legs crossed.
- -> be_lucky

=== be_lucky ===
... 4
~ sound("every-traffic-light-along-the-river-going-green")
... 3
Yusuf: Alan's gone green, Reet. He's early.
... 2
Voice: Be lucky. #outside
... 3
Reet: Cheeky bastard. #cry #clean Cheeky sod.
... 3
Yusuf: I'll do the lifts. I'm on a hundred per cent.
~ sound("a-lot-of-seat-belts")
Yusuf: Leave on left Temple Place.
* You've moved my seat.
  Yusuf: You moved Terry's.
* What do I do with my feet?
  Laurie: Nobody knows, dear.
* ...
  Yusuf: You all right in the back? I've always wanted to say that.
- ... 4
Yusuf: Hang on. Joy's left her glove.
~ sound("a-cab-spinning-round-on-the-spot-in-the-snow")
... 2
Ivy: Six. #outside
... 3
Yusuf: What did that lady say?
* Nothing.
  Yusuf: She looked ever so moved.
* She gave you a six.
  ... 2
  Yusuf: Out of what?
* ...
  Laurie: Don't sulk, dear.
- ... 4
Yusuf: Percy Circus. Set down on left.
~ sound("cab-door")
... 3
Prewitt: Well. This is me. #outside
Laurie: This is me, too. #outside
... 4
Prewitt: How very convenient. #outside
... 3
Prewitt: Your hand, driver. #outside
... 5
Prewitt: Well done. #outside
... 3
Prewitt: Be lucky. #outside
~ sound("a-front-door")
... 6
Yusuf: Where to?
* Home.
  ~ where_to("home")
  Yusuf: Where is that? Nobody's ever asked.
* Just drive.
  ~ where_to("drive")
  Yusuf: Forward, then.
* Go round again.
  ~ where_to("again")
  Yusuf: What, from January?
* ... #15s
  ~ where_to("silence")
  Yusuf: No. I wouldn't want to get out, either.
- -> END
