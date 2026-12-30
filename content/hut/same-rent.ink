# title: Same rent
# about: Mr Noakes gets into your cab with his tie on. There has been an offer.
# passengers: terry
# doing: Sat in your cab with his tie on
# months: nov
# order: 5

// He has just called a run all the way to the end, for the first time in his life. Now he can stop. It is outside, and so is the next one: a good place to let somebody stretch their legs.
// The rent man, from January. He believes in both of them.
// He has turned down every buyer since New Year, for the shoes, the lobster, the smell. This time he has had to write it down.
// Nobody has asked the driver's name all year. He sees it here, on the paper, and he won't be using it.
// He goes to Nerja on the nineteenth of December. The tie turns up again on the last Friday of the year.

VAR cab_bought = "terms"       // set by the game when it does November's books: "cash" if the whole price came out of the tin, or "terms", so much a shift

~ sound("a-knuckle-on-a-cab-window")
... 1
Terry: Good evening. I've come about the vehicle.
* You've got your tie on, Terry.
  Terry: Mr Noakes. He's stopped indoors. He's upset.
* Evening, Mr Noakes.
  Terry: Is that how you sit? All right. As you were.
* ...
  Terry: You needn't look for him. He's stopped indoors. He's upset.
- ~ sound("a-tip-up-seat-coming-down")
... 1
Terry: I understand my colleague's been showing it to people.
* The film people came on Thursday.
  Terry: They wanted to blow it up. Twice, they said, for safety.
* ...
  Terry: He had a film company here Thursday. They wanted to blow it up. Twice, they said, for safety.
- Terry: He told them he didn't care for their shoes.
... 1
Terry: He's turned down eleven. There's always something the matter with them.
... 1
Terry: So there's been another offer.
* Who from?
  Terry: You.
* ...
  Terry: It's from you.
- ... 2
{ cab_bought == "cash":
  Terry: Four hundred pound. My colleague's counted it twice, for safety. That's the vehicle paid for.
- else:
  Terry: Twenty pound a shift. It's the same rent. Only, it stops.
}
... 3
Terry: I said to my colleague, "Go on, then. What's wrong with that one?" I said, "Put it in writing."
~ sound("a-bit-of-paper-being-unfolded")
... 3
Terry: "Moves the seat."
... 3
* Is that all?
  Terry: He was at it three hours.
* ...
  Terry: That's all there is. He was at it three hours.
- ... 2
Terry: Sign there.
~ sound("your-name-being-written-down")
... 2
Terry: Is that what you're called?
... 3
Terry: Well, I'm not calling you that.
~ sound("a-tie-coming-off")
... 2
Terry: What did he want? #whisper
* He's sold me the cab.
  Terry: Has he? Did he get a good price?
* ...
  Terry: He's done it, then. #sad
- ... 2
Terry: Nineteenth of December. Me and the machine.
* Have you told Brenda?
  Terry: She's known since January. There was a sign in the window, Butter. I park it outside the house.
* ...
  Terry: She's known since January, Brenda. There was a sign in the window. I park it outside the house.
- ... 2
Terry: Here. You'd better have this. Don't undo it. She done that knot in 1986.
* What's it for?
  Terry: Fridays.
* ...
  Terry: It's for Fridays.
- ... 2
Terry: You'll have somebody in the other half. Don't let them touch the seat.
~ leaves("a tie, already done up")
-> END
