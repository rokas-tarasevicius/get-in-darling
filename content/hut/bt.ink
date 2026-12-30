# title: BT
# about: The hut has got three new clues. It gets every one of them wrong.
# passengers: yusuf, reet, terry, dave
# doing: White as milk. Can't say why
# months: may
# order: 2

// He stopped the Book. L.B. is Laurie. A is Arthur. Switchboard was a number you rang if you were frightened. The hut has all of it, and is delighted with itself.
// "Half-brother" goes on the wall next to L.B. and stays there till October.
// Terry swears and nobody charges him. He notices.
// This month's leg: New Oxford Street, Charing Cross Road.

VAR raffle_name = "none"      // from fifty-pence and formerly

Reet: You got your drop, Yusuf! You're on twenty-eights! Smile!
Yusuf: It was Mr Prewitt. He's the one who stopped it. #shocked
Terry: Stopped what?
Yusuf: The Book. I said, "Why's it stop at three hundred and twenty, sir?"
Yusuf: He said, "Because that is where I stopped it." There were five of them on it. He counted.
Terry: Course he bloody did. #clean Course he flaming did.
... 1
Terry: I said "bloody", Reet. #clean I said "flaming", Reet.
Reet: You let it out, darling.
... 2
Yusuf: And I still can't sleep. I've been on Arthur Street since the baby. Left—
* New Oxford Street.
  Yusuf: New Oxford Street. #happy
* High Holborn.
  Yusuf: That's where I've come from. It's left New Oxford Street.
* ...
  Yusuf: Left New Oxford Street.
- Yusuf: And then left Charing Cross Road. That's buses only, that bit. I'll be sat there till June. #tired
Yusuf: Mr Prewitt got out by the umbrella shop. And he left this in the cab.
~ sound("an-umbrella-going-up-indoors")
... 1
Reet: Not in here! #shocked
Yusuf: It's got writing round the handle. "A.P., so you'll stop leaving them in cabs. L.B."
Dave: Leave it up. They can't see us from above. #whisper
Reet: Who's L.B.?
* His wife?
  Reet: A wife'd buy him a cheap one. That's a brother.
* A friend.
  Reet: Friends don't nag. That's a brother.
* ...
  Reet: That's a brother. It's nagging him.
- Terry: A.P. and L.B., Reet. They're different letters.
Reet: Half-brother.
~ sound("a-fat-pen-on-lining-paper")
Dave: What's the A for? #whisper
... 2
Terry: Adolf! #happy
Reet: That's the Nigels out. Sorry, Dave.
Dave: I've got five of them! #shocked
{ raffle_name == "arthur":
  Reet: What have you got, Butter? Arthur? No. It'll be Adolf.
}
Yusuf: And I know where his run starts. "The telephone box." It's on the Caledonian Road.
Yusuf: He's been standing in it.
Reet: Ringing who?
Yusuf: "Switchboard."
Reet: What's Switchboard?
Terry: BT.
~ sound("a-fat-pen-on-lining-paper")
... 2
Reet: What did he want with BT, at that time of night?
Terry: There's no phone in it. I'd ring them.
-> END
