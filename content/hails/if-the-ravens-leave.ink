# title: If the ravens leave
# about: Ken has to have Gladys back in the Tower by dark, or the kingdom falls. She has his wife's voice.
# passengers: ken, gladys
# to: tower-of-london
# when: oct, day
# once: yes

// No "from": there is no hospital near enough to the Tower for a street fare.
// Gladys is a raven. She copies, and only one person ever talked to her enough to be copied.
// Six is what the law says. They have seven. Nobody points out what that means, so leave it alone.

Gladys: Wipe your feet.
* Was that the bird?
  Ken: She says it to everyone. She said it to the Chief of the Defence Staff.
* Is that a crow?
  Gladys: Cheeky sod. #clean Cheeky beggar.
  Ken: Raven. She knows the other word.
* ...
  Ken: A bishop laughed at that, once. She had his hearing aid.
- Ken: The Tower, please. If there aren't six ravens in by dark, the kingdom falls.
* Has it ever?
  Ken: We've not liked to try.
* What, all of it?
  Ken: Wales might hang on.
* ...
  Gladys: Your tea's going cold.
  Ken: I'm coming. #tired
- ... 22% 25
Gladys: Fuck off, Ken. #clean Get lost, Ken.
... 2
Ken: She gets a lot of visitors. They pick things up. #hold
... 45% 60
{ shuffle:
  - Gladys: You're not going out in that.
    Ken: It's the uniform.
  - Gladys: Have you got your tablets?
    Ken: Top pocket.
}
* Who taught her all that?
  Ken: Nobody taught her. She were listening.
* She's got your accent.
  Ken: That's not mine. That's proper Doncaster, is that.
* ...
  ... 3
- ... 72% 60
Ken: My wife used to do their breakfasts. Biscuits soaked in blood.
Ken: She'd do theirs, then she'd do mine. I always had a look first.
-> kerb

=== kerb ===
Gladys: Wipe your feet. #again
Ken: Aye. That's all seven in.
* I thought you only needed six.
  Ken: You do.
* So you've got a spare.
  Ken: No. We've not.
* ...
  Ken: I can count. #whisper
- ... 3
Gladys: Night, love.
Ken: Night, love. #whisper
... 3 #hold
Gladys: Fuck off, Ken. #again #clean Get lost, Ken.
... 1
Ken: I tell people that's the visitors. #laugh
~ leaves("one black feather, and a biscuit you do not want to look at")
-> END

=== on_hard_brake ===
{ once:
  - Gladys: Kenneth! #shout
    Ken: It wasn't me!
}
-> DONE

=== on_airborne ===
{ once:
  - Ken: That's the first time she's been up since they clipped her.
}
-> DONE

=== on_savoy ===
{ once:
  - Gladys: Make your mind up.
}
-> DONE

=== on_lost ===
{ once:
  - Gladys: Ask somebody.
    Ken: They're cabbies, love. They can't.
}
-> DONE

=== lull ===
{ once:
  - Ken: An ambassador bowed to her once. She said, "Not in them shoes."
}
-> DONE

=== on_stuck ===
{ once:
  - Gladys: Get on with it.
    Ken: She says that to the queue for the Crown Jewels.
  - Ken: It's dark by six. I'm only saying.
}
-> DONE
