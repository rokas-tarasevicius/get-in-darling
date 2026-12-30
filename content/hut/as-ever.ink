# title: As ever
# about: There is some post. One of them is a hamper for Dave, and only the driver knows what it is for.
# passengers: dave, reet, yusuf
# doing: There's some post come for him
# months: dec
# order: 4

// His name is back on the board, because there is post for him. He is not in it.
// Kieran, the squash, and a letter every year. He told one person, by the river, in August.
// Nobody here finds out. If you say his line for him, she thinks you are being funny.
// The lemon is Helen, if nobody has told her husband anything true. If there is no card, nobody mentions that there is no card.
// The fence is a heart, an hour of it, and the Captain is the driver (the-worst-road-in-london). Thirty-two weeks on Bonfire Night is forty tonight.
// Nobody has ever asked the driver's name. Terry read it once, in November, and decided against it.
// The eight numbers are everybody who is left out of the ten. They are at the river wall tonight.
// They drink the squash after midnight.

VAR helen_safe = true         // from a-very-nice-man: false if you told her husband anything true
VAR dave_squash = false       // from indigestion: true if he told you about Kieran, by the river
VAR bex_due = false           // from the-worst-road-in-london: true if they asked you for your name, to call the baby after you

Reet: Get off that phone, Yusuf. Who are you ringing now?
Yusuf: Nobody.
Reet: That's eight nobodies since Monday.
{
- helen_safe:
  -> a_lemon
- bex_due:
  -> the_captain
- else:
  -> the_hamper
}

=== a_lemon ===
Reet: This one's for the driver. It's got a lemon on the front.
... 1
Reet: There's no name on it. There's nothing in it at all.
* How's the cat?
  Reet: What cat?
* [Pin it up, next to the badger.]
  Reet: Well, it's cheerful.
* ...
  Reet: You know who that's from. I can see you do.
- ... 3
{ bex_due: -> the_captain }
-> the_hamper

=== the_captain ===
Reet: This one's to "The Captain". There's a yard of paper in it. It looks like a fence.
* It's a heart.
  Reet: It wants a lie-down, then.
* It's a really good fence.
  ... 1
  Reet: It's all spikes.
* ...
  Reet: Don't breathe on it, it says.
- ... 1
Reet: "Any day now. What's your NAME?"
... 3
Reet: Well, I can't help them. I've never asked.
... 3
-> the_hamper

=== the_hamper ===
~ sound("something-heavy-being-put-on-a-counter")
... 1
Reet: And then there's this. "Mr D. Leggett, care of the shelter, Temple Place."
... 5
Yusuf: Who'd send Dave a hamper?
Reet: "With best wishes, as ever, from all in Customer Care."
... 2
Reet: As ever?
* { dave_squash } He used to write to them.
  Reet: He never said. What about?
  ... 4
* Ask yourself why.
  ... 2
  Reet: Don't you start. #cry #laugh
  ... 2
* ... #10s
  ... 2
- Reet: Port. Biscuits. A small cheese.
... 1
Yusuf: And a litre of orange squash.
... 7
Reet: Who puts squash in a hamper?
... 4
Yusuf: Somebody ought to write to them. They won't know.
... 4
Reet: No.
... 2
Reet: You leave it. Let them think he's still on to them.
-> END
