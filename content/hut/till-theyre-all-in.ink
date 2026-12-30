# title: Till they're all in
# about: An old man sat down in the road, and sixty-one people drove round him. One of them was this cab. Everybody is sorry for Terry.
# passengers: terry, reet, yusuf, imogen
# doing: Stood up. Waiting for everybody
# months: oct
# order: 1
# keeps: owned_up

// Sunday, five o'clock, and dark. By day: Terry had the priest and the rabbi in the back last night, telling him how Maxie Gold went.
// He practised it at the charger. He has never told a joke well in his life, and he tells this one perfectly. He leaves the gaps where they left them.
// The hut has not laughed since September. The hat is the end of it. It takes them all a second, and nobody helps.
// By night: you went round him, with all of you crying laughing. Imogen knows. So does Terry: he told her that you go halves. "Drink up, Butter" is him giving you a way out.
// Whoever was driving, it is Terry they are sorry for. He has had it since March. In February it was a letter, and nobody read the date.
// Dave told them, in March, in June, and in capitals with the eighty-five pounds. He is the only one who did.
// Reet fines him fifty pence. She has not done that for eight months. After this nobody ever calls him "darling" again.
// The dog has the last word, on Dave's chair.

VAR owned_up = false               // true if whoever was driving said so in front of everybody. By day it was Terry, and he does
VAR stopped_for_hat = false        // from on-the-other-side: true if you stopped
VAR terry_letter = "put back"      // from door-pocket: "put back", "reet" or "terry"

{ day_shift():
  -> the_joke
- else:
  -> the_list
}

=== the_joke ===
Reet: Shut the door, Butter. He's been stood up there ten minutes, and he won't start.
Terry: Is that everybody?
Yusuf: Yes, Mr Noakes.
Terry: I had the priest and the rabbi in the back last night. They told me how Maxie Gold went.
... 1
Terry: So there's a man dying. He's wrote jokes all his life. And he has the ward ring for a priest.
Terry: And a rabbi. And an imam. And there's not one of them knows about the others.
Reet: And there's one cab.
Terry: It's ours.
... 1
Terry: So they get to the door. And the priest says, "After you." And the rabbi says, "No, after you."
... 2
Terry: And then they all go.
~ sound("a-hut-full-of-people-starting-to-laugh")
... 1
Terry: And there he is. Eyes shut. Nothing of him. And they think, we've missed him.
... 4 #hold
Terry: And he opens one eye. #hold
... 4 #hold
* What does he do?
  Terry: I'm getting there. #hold
* Go on, Terry.
  Terry: Don't rush me. #hold
* ...
  Terry: That's it. That's what you do. You wait. #hold
- ... 2 #hold
Terry: He looks at the priest. #hold
... 1 #hold
Terry: He looks at the rabbi. #hold
... 1 #hold
Terry: He has a good long look at the imam. #hold
... 4 #hold
Terry: And he says, "Oh, good. The strippers." #hold
~ sound("a-hut-full-of-people-falling-about")
... 5
Reet: Oh, my God. Oh, I've got to hold on to something. #laugh
Yusuf: You told it right, Mr Noakes! You did it right! #laugh
Terry: I did, didn't I? #happy
... 4
Terry: And I looked out the side, just as she said it. #hold
... 1 #hold
Terry: I saw a hat. #hold
... 2
Reet: What hat? #laugh
Terry: Sat in the road. I thought, that's good, that is.
... 7 #hold
Terry: I was laughing. #hold
~ owned_up = true
... 6 #hold
-> so_kind

=== the_list ===
Reet: Animals! An old man, sat in the road, and they've gone round him! Sixty-one of them! #angry
Reet: Is she still out there? You can tell her we're shut.
Imogen: I can hear you, Reet. #outside
Yusuf: What's in the bag, miss?
Imogen: It's a list of number plates. I can't show you. #outside
Reet: Is there cabs on it?
... 2
Imogen: Yes. #outside
Reet: Read it out! They'll never have another tea off me as long as they live! #angry
... 4
Terry: Drink up, Butter. It'll go cold.
* One of them was me.
  ~ owned_up = true
  -> it_was_me
* [Drink your tea.]
  -> it_was_ours
* ... #12s
  -> it_was_ours

=== it_was_me ===
... 6 #hold
{ stopped_for_hat:
  Imogen: That one stopped. For forty seconds. It's the only one on here that did. #outside
  ... 2
}
Terry: Half of that was me. It's half my cab.
... 2
Reet: Oh, darling. #whisper
Terry: No. Butter was driving. I was in bed.
Yusuf: You're being very brave, Mr Noakes. #cry
Terry: I was in bed! #shout
-> so_kind

=== it_was_ours ===
... 5 #hold
Terry: One of them was ours.
... 3
Imogen: I didn't say anything. #outside
Terry: No. You didn't. Nor's nobody else.
... 2
Reet: Oh, darling. #whisper
Terry: It's our plate. I'm not saying who was in it.
Reet: You don't have to say a word. #cry
Terry: I was in bed! #shout
-> so_kind

=== so_kind ===
Reet: You mustn't upset yourself, darling. It could have been anybody.
Yusuf: It was very foggy, Mr Noakes.
Reet: And he's got enough on his plate, poor man. With, you know.
Terry: With what?
Reet: Sit him down. Get him a sausage.
~ sound("a-chair-going-over")
Terry: I fucking snore! #shout #hold #clean I flaming well snore!
... 4 #hold
Reet: You what, darling?
Terry: I snore! All right? I've got a machine! It's got a hose on it! #shout
Terry: Brenda says she's not going to Spain with a pig in a skip!
Terry: I've been legal since Christmas! You could have asked me, any day, for eight months! #shout
... 4
Reet: It said you stop breathing. In the letter.
Terry: What was the date on it?
... 2
Reet: What date?
Terry: At the top!
... 2
{
- terry_letter == "reet":
  Reet: I had Butter read it to me. I said, "Never mind the top." #whisper
  ... 1
  Reet: I blame you, Butter.
- terry_letter == "terry":
  Terry: Butter's known since February.
  Reet: Butter! #shocked
- else:
  Reet: You'd seen that letter, Butter. Hadn't you?
}
... 2
Reet: Eight months! Eight months I've been nice to you! #angry
Terry: It was horrible!
Yusuf: I let you win at dominoes. #shocked
Reet: You owe me for two hundred and six sausages! And that's fifty pence!
Terry: One person told you! One! He told you in March! He put it in writing! #shout
... 7 #hold
~ sound("a-dog-sighing")
... 2 #hold
Reet: He did say. #whisper
... 5 #hold
~ sound("a-small-dog-snoring-like-a-big-one")
... 2
Reet: Is that what it sounds like?
Terry: That's not me.
-> END
