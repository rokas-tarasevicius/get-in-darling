# title: You're a liar
# about: Somebody has jumped Tower Bridge. Nobody at the hut believes it, and Terry does not like how they don't believe him.
# passengers: terry, reet, yusuf, dave
# doing: On the subject of Tower Bridge
# months: aug
# order: 1

// Butter gets called a liar, which is an honour. Terry gets told how lovely it must have been.
// Whoever was on days in August was on it when it opened. If it was Terry, he jumped it. If it was you, only you know, and either way it is true.
// He swears at the lot of them and waits to be charged for it. That is how low he has got.
// "Shut up, Terry" is the kindest thing she can think of, and she can hardly get it out.

VAR terry_letter = "put back"     // from door-pocket. "terry" means he knows what they think, and is making the most of it
VAR bridge_jumped = false         // from ten-pounds-and-a-day-off: you went over the gap this afternoon. Terry always did, on his days

{ day_shift():
  -> your_bridge
- else:
  -> his_bridge
}

=== your_bridge ===
Reet: You never.
* { bridge_jumped } It opened, and I jumped it.
  Reet: You're a liar, Butter.
* { not bridge_jumped } It opened. I could have jumped it.
  Reet: You're a liar, Butter.
* There's a button.
  Reet: There's a button on my kettle. You're a liar, Butter.
* ...
  Reet: And you needn't sit there looking modest. You're a liar, Butter.
- Yusuf: They do put the times on a website.
Reet: There you are. Butter's looked it up.
Dave: I believe you, Butter. #whisper
* Thanks, Dave.
  Dave: So what didn't they want you to see? #whisper
* ...
  Dave: What was it they didn't want you to see? #whisper
- Terry: I've jumped it. 1991. In fog. I had a nun in the back.
... 2
Reet: Did you, darling?
Yusuf: You must have been terrified, Mr Noakes.
... 2
Terry: I made that up.
Reet: Well, you told it lovely.
Terry: So Butter's a liar. What am I?
Reet: You're tired, darling.
-> the_counter

=== his_bridge ===
Terry: It opened, and I was on it, and I jumped it! I've lost a filling! #shocked
... 2
Reet: Have you, darling?
Yusuf: That must have been very frightening, Mr Noakes.
... 2
Terry: Well, go on. "You're a liar, Terry."
Reet: Nobody's saying that.
Terry: "They put the times on a website, Terry. You looked it up."
Yusuf: You couldn't have, Mr Noakes. You think it's for fishing.
Dave: He never jumped nothing. He gets out and walks at a speed hump.
Terry: Thank you! #happy
Reet: Shut up, Dave!
Terry: See? You tell him to shut up!
-> the_counter

=== the_counter ===
~ sound("a-fist-on-a-wooden-counter")
Terry: What the fuck do you lot know? #shout #clean What the hell do you lot know?
... 4
Yusuf: Nothing. #scared
Reet: Nothing.
... 2
Terry: And that's fifty pence! Go on! Somebody ask me for fifty pence!
Reet: You have that one on me, darling.
... 3
Terry: Nobody's told me to shut up since February. #sad
Reet: Would you like me to, darling?
... 2
Terry: Go on, then.
... 3
Reet: Shut up, Terry. #cry #whisper
... 2
~ sound("a-plate-being-put-down")
... 1
Terry: What's that?
Reet: It's only a sausage.
... 2
Terry: That's three. #scared
{ terry_letter == "terry":
  ... 2
  Terry: Pass the sauce, Butter. #happy #whisper
}
-> END
