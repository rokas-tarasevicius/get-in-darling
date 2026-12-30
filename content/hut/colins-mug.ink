# title: Colin's mug
# about: The hut, after your first shift. Reet decides what you drink, and what you drink it out of.
# passengers: reet, terry, yusuf, dave
# doing: On the hatch. Knows already
# months: jan
# order: 1
# keeps: reet_flat_white

VAR reet_flat_white = false    // you asked for one. She will never let it go

Reet: Door! You're letting the warm out.
Reet: New badge. Sit. What are you having?
* Tea, please.
  Reet: Correct.
* Any chance of a flat white?
  ~ reet_flat_white = true
  Reet: Terry. This one wants a flat white. #shout
  Terry: Is that a paint?
* ...
  Reet: Tea. You'll have to speak up in here, love.
- ... 2
Terry: So what did you take?
* Not a lot, to be honest.
  Terry: No. First rule. You never tell nobody what you took.
  Terry: Not us, not the wife. You hardly tell yourself.
* Enough.
  Terry: Look at that, Reet. A natural. Forty-one years, that took me.
* ...
  Terry: That's the way. Don't let on.
- Dave: They already know what you took. #whisper
Reet: Who does, Dave?
Dave: The traffic lights. They talk to each other. #whisper
... 2
Yusuf: Leave on left Green Lanes, right Brownswood Road, left Blackstock Road— #whisper
Terry: Manor House to Gibson Square. Run number one. He says it instead of grace.
Yusuf: Forward Highbury Park. Sorry. If I stop I have to go back to Manor House.
... 3
Reet: There. That's yours. Mind the chip.
* Who's Colin?
  ... 3
  Terry: It's just a mug, Reet.
  Reet: I know it's a mug. #sad
* It says "Colin" on it.
  Reet: It says "tea" in it. Drink up.
  ... 3
  Terry: He'd have liked you. He didn't like anybody. #whisper
* ...
  ... 2
  Reet: He'd want it used. #sad
- ... 3
-> END
