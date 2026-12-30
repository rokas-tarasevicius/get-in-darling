# title: Indigestion
# about: Dave comes outside with you for some air.
# passengers: dave
# doing: Coming outside with you
# months: aug
# order: 4
# keeps: dave_told, dave_squash

// This is the last time anybody at the hut sees him. Nobody in it knows that, and nothing in it says so. Play it as any other night.
// Nobody has ever asked him if he believes it.
// He walks into St Thomas' the next day, whatever you say here. What you said is on the back of the form.
// He laughs because he has thought of the kitten. He does come back, for his cap.
// The silences are his. Leave them as long as they are written.

VAR dave_told = false      // true if you told him to let them look at his heart
VAR dave_squash = false    // true if you asked him anything about his boy. In December only you know what is in that hamper. Whoever never sat down with him does not

~ sound("the-hut-door")
~ sound_on("the-river-against-a-wall")
... 2
Dave: I'll stand out here with you a minute. It's close in there. #tired
Dave: She's been got at, Reet. It's them sausages. It's all up here. #whisper
* You all right?
  Dave: It's only indigestion. I've wrote it down. #whisper
* ...
  Dave: That's indigestion, that is. I've wrote it down. #whisper
- ... 3
Dave: See that? High water, twenty-five past one last night. Five past two, tonight. Who's moving it? #whisper
* Do you believe it, Dave? All of it?
  ... 4
  Dave: Nobody's ever asked me that. They say shut up.
* The moon.
  Dave: That's what I was told. #whisper
  ... 3
  Dave: Nobody's ever asked me do I believe it. They say shut up.
* ...
  ... 2
  Dave: You've not asked me do I believe it. Nobody does. They say shut up.
- ... 5
Dave: I had a boy. Kieran.
... 2
Dave: Nineteen. He did five-a-side, of a Tuesday.
* What happened?
  ~ dave_squash = true
  Dave: Squash.
* ...
  Dave: It was squash.
- ... 2
* He was playing squash?
  ~ dave_squash = true
  Dave: Orange squash. At half time.
* ...
  Dave: Orange. They had it at half time.
- ... 5
Dave: They said it was his heart. Everybody said it was his heart. He was nineteen.
... 3
Dave: They said it can be in the family. They wanted to have a look at mine.
* Did you let them?
  ~ dave_squash = true
  Dave: I said, "Have a look at the squash."
* ...
  Dave: I told them, "You want to have a look at the squash."
- ... 3
Dave: I wrote to them, the squash people. I write every year. And every Christmas they send me a hamper.
... 2
Dave: You don't send a man a hamper if you've got nothing to hide, Butter.
... 5
* What do you think it was?
  ~ dave_squash = true
  ... 3
  Dave: I think it was the squash.
* ...
  ... 3
  Dave: It was the squash.
- ... 4
~ sound("a-traffic-light-going-green-for-nobody")
... 2
* Nobody there.
  Dave: There's always somebody there.
* ...
  Dave: They say there's nobody there. There's always somebody there.
- ... 3
* Let them have a look at yours, Dave.
  ~ dave_told = true
  Dave: They do you at fifty-six. For the badge. I'm only fifty-four.
  ... 2
  Dave: I'll think about it.
* You want to go home and lie down.
  Dave: I can't lie down. It's the pollen.
* ... #12s
  Dave: We'd better break this up. They'll have noticed two of us stood still. #whisper
- ... 4
Dave: In a boot. #laugh
... 2
Dave: Ta-ra, Butter.
~ sound("boots-and-four-very-short-legs-going-off-along-the-river")
... 5
~ sound("boots-coming-back")
... 1
Dave: Cap.
~ sound("the-hut-door")
... 3
~ sound("the-hut-door")
... 1
Dave: Ta-ra.
~ sound("boots-and-four-very-short-legs-going-off-along-the-river")
... 4
~ sound_off("the-river-against-a-wall")
-> END
