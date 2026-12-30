# title: The usual bench
# about: Mrs Adler gets so many cabs a year off the council and spends them all on a bench and a young man.
# passengers: adler
# to: st-jamess-park
# when: day, feb, apr, nov
# keeps: adler_met

// Not in September: she is in St Thomas' with her hip, and a guardsman is looking for her shoes.
// In February she makes you hoot at whoever is on the bench. In November it is him, and you are not to.
// What she tells him here he answers there, by date: the dentist on the ninth of February, the curtains, the nephew.

VAR adler_met = false          // true once she has told you about the bench

{
- month() == 11:
  -> new_hip
- month() == 4:
  -> tape_measure
- else:
  -> the_dentist
}

=== the_dentist ===
Adler: The park, please. My usual bench.
* Which one's that, love?
  Adler: Second from the pelicans.
* Bit cold for a bench.
  Adler: I am not going for the weather.
* ...
  Adler: You are meant to ask which one. The last driver asked.
- Adler: If somebody is on it, you will hoot.
... 15%
Adler: I met my husband on it. 1961. He said, "Is anyone sitting there?" I said, "I am."
* Then what?
  Adler: Then fifty-one years. Mind the bus.
* Smooth.
  Adler: He was in ball bearings. Mind the bus.
* ...
  Adler: He sat down anyway. Mind the bus.
- ~ adler_met = true
... 50% 75
Adler: On the ninth I bit the dentist. And then I apologised.
* Quite right.
  Adler: Is it? He had his whole thumb in there.
* I wouldn't have.
  Adler: Bitten, or apologised?
* ...
  Adler: No. You don't want to say. I'll ask my young man.
- -> kerb

=== tape_measure ===
Adler: The park. My usual bench. And I am in a temper, so you may go fast.
* { adler_met } Second from the pelicans.
  Adler: You listened. My nephew does not listen.
* What's happened?
  Adler: My nephew came to tea.
* ...
  Adler: Good. You don't interrupt. My nephew came to tea.
- ... 2
Adler: He brought a cake, and a tape measure.
* What did he measure?
  Adler: The hall. The window. Then he looked at me.
* What sort of cake?
  Adler: Small.
* ...
  Adler: He says it is for a shelf. The shelf is four metres.
- ... 50% 75
Adler: And my sister says I have my curtains inside out. The flowers face the street.
Adler: Of course they face the street. I know what they look like.
-> kerb

=== new_hip ===
Adler: The park, please. My usual bench. Not fast. I have a new hip.
* How is it?
  Adler: It is from Sheffield. The rest of me is from Vienna. They don't speak.
* What did you do?
  Adler: I fell over a cushion. My sister's cushion.
* ...
  Adler: You drive very nicely. You I would let measure the hall.
- ... 20%
Adler: He spoke to me. My soldier. Did you know that they can speak?
* What did he say?
  Adler: Everything. In order. With the dates.
* I thought they weren't allowed.
  Adler: He came to the hospital. On his knees. He was looking at shoes.
* ...
  Adler: Over a year I tell him everything, and he says nothing. Then I fall down, and he can't stop.
- ... 50% 75
{ shuffle:
  - Adler: He says I should not have apologised to the dentist. He has been thinking about it since February.
  - Adler: He says my sister is wrong about the curtains. So now I have to ring her.
  - Adler: He offers to have tea with my nephew. In the hat.
}
-> kerb

=== kerb ===
{
- new_hip:
  -> he_may_stay
- tape_measure:
  -> twice
- else:
  -> young_man
}

=== young_man ===
Adler: There is somebody on it. Hoot.
... horn 8
{ did("horn"):
  Adler: Look at him go. He has left us his sandwich. #happy
- else:
  Adler: You are too polite. I will sit on him.
}
... 2
Adler: Ten minutes for the bench. Then across the road, to my young man.
* Your young man?
  Adler: Twenty years old. Red coat. Beautiful posture.
* Does he know about the bench?
  Adler: He knows about everything. My hip, my sister. He is a soldier, he can't walk away.
* ...
  Adler: He guards the palace. I stand at the fence and shout.
- ... 2
Adler: He never says one word. It is the best conversation in London.
... 3
~ tip(1, "out of her own purse")
Adler: Today he gets the dentist. #happy
-> END

=== twice ===
Adler: Ten minutes for the bench. Then I go and tell my soldier.
* What does he say?
  Adler: Nothing. He is on guard. He is not allowed.
* What's he going to do about it?
  Adler: He has a bayonet. But no, he just stands. It's enough.
* ...
  Adler: The one in the red coat, by the fence. He never says a word.
- ... 2
Adler: But last week I told him what my nephew says the flat is worth. And he blinked.
... 2
~ tip(1, "out of her own purse")
Adler: Twice. So I'm not selling.
-> END

=== he_may_stay ===
Adler: I am very angry with him. It was the best conversation in London, and he has joined in.
... 3
Adler: Tuesdays, he telephones. He asks how I am. I had nothing ready.
... 3
* Is that him? On your bench?
  Adler: With his hat on his knee. Like a dog. #shocked
* Somebody's on your bench, love.
  Adler: Don't hoot. #whisper
* ...
  Adler: Somebody is on my bench. #shocked
- ... 4
~ tip(1, "out of her own purse")
Adler: He can stay. If he doesn't talk.
-> END

=== on_hard_brake ===
{ new_hip:
  Adler: Sheffield felt that. Vienna is asleep.
- else:
  Adler: In my day the horses did this. But they looked sorry.
}
-> DONE

=== on_lost ===
Adler: This is not the way. But go on, I have nobody waiting. Only a regiment.
-> DONE

=== lull ===
{ once:
  - Adler: The council gives us each so many taxis. My neighbour takes hers to the chiropodist.
    ... 2
    Adler: Wonderful feet. Nowhere to go.
}
-> DONE

=== on_stuck ===
{ once:
  - Adler: At my age you don't sit still for nothing. What are we looking at?
  - Adler: They feed the pelicans at half past two. I only mention it.
}
-> DONE
