# title: Can I use that?
# about: Tamsin has been a curate for three weeks. A dying man has asked for a vicar, preferably a stupid one.
# passengers: tamsin
# to: st-thomas, uch, guys, st-marys
# when: late
# keeps: tamsin_row

// The row is what he wants, because everybody else is being kind to him. Nobody says so. In the second one it is keeping him alive.
// She is much better at being him than at being her, and it frightens her. "That wasn't in the notes" is all she says about it.

VAR tamsin_row = false       // you have rehearsed her once. After that he asks for her by name
VAR wasps = false            // this fare only: you asked about wasps

{ tamsin_row:
  -> the_stupid_one
- else:
  -> any_vicar
}

=== any_vicar ===
Tamsin: The hospital, please. A man's asked for a vicar. "Any vicar. Preferably a stupid one."
... 2
Tamsin: They rang me.
* How long have you been doing it?
  Tamsin: Three weeks. One christening, one hamster.
* You don't look stupid.
  Tamsin: Thank you. It might be the helmet.
* ...
  Tamsin: The bishop did that. That exact silence.
- ... 18% 15
Tamsin: He's an atheist, and he's dying. He wants a row, and they keep plumping his pillow.
Tamsin: You be him. I've got notes.
* All right. Why wasps?
  ~ wasps = true
  ~ sound("somebody-turning-pages")
  ... 6
  ~ sound("somebody-turning-pages")
  ... 5
  Tamsin: Three years at college. Nobody said wasps.
* I'm dying, and they've sent a child.
  Tamsin: I'm so sorry. ...No. I've got a note here. "Don't say sorry." Sorry.
* ...
  Tamsin: Oh, that's good. He just lies there. I haven't got anything for that. #scared
- ... 58% 45
Tamsin: Swap. I'll be him.
... 2
{ shuffle:
  - Tamsin: "Forty years I asked, every night, and He sends me a girl in a bike helmet." #angry
  - Tamsin: "My wife lit candles. Thirty years of candles. So where is she, then?" #angry
}
... 2
Tamsin: Sorry. That wasn't in the notes. #scared
* You rang, sir. And I came.
  Tamsin: Can I use that?
* I don't know, sir.
  Tamsin: Are we allowed to say that? Can I use it?
* ...
  ... 3
  Tamsin: You didn't say anything. Can I use that?
- -> kerb

=== the_stupid_one ===
Tamsin: The hospital, please. He's asked for me again. By name. "The stupid one." #happy
* He's still going, then?
  Tamsin: They gave him a fortnight. That was before he met me.
* Who's winning?
  Tamsin: He is. I've lost the whole of Genesis.
* ...
  Tamsin: Oh, I've missed that.
- ... 22% 20
Tamsin: He says he's not going anywhere while I'm still wrong.
... 48% 45
Tamsin: On Tuesday I made a really good point. By accident. About love. #hold
... 2 #hold
Tamsin: He went ever so pale. I had to take it back.
... 74% 40
Tamsin: I need something stupid for tonight. Really stupid. Something that'll sit him up.
* Tell him wasps are a test.
  Tamsin: Oh, he'll be FURIOUS. Can I use that? #happy
* Tell him everything happens for a reason.
  Tamsin: He threw a yoghurt at the last one who said that. Can I use it?
* ...
  Tamsin: Nothing at all. And smile. Oh, he'd hate that. Can I use that?
- -> kerb

=== kerb ===
{ the_stupid_one:
  -> his_teeth
- else:
  -> the_notes
}

=== the_notes ===
~ tamsin_row = true
~ tip(3, "one row, with notes")
~ gets_out("tamsin")
... 2
* Your collar's on back to front.
  Tamsin: They all are. I think. ...Are they? #outside
* Give him hell.
  Tamsin: He doesn't believe in it. #outside
* ...
  Tamsin: You're doing it again. It's really good. #outside
- ... 3
Tamsin: Oh, my notes. ...No, you keep them. He did ask for a stupid one. #outside
{ wasps:
  ... 4
  Tamsin: Is it the stripes? #outside
}
~ leaves("eleven pages of notes about God, with a gap marked: wasps")
-> END

=== his_teeth ===
~ sound("phone-buzz")
... 2
Tamsin: That's the night sister.
* Is he all right?
  Tamsin: I don't know. She doesn't use full stops.
* Don't look, then.
  Tamsin: No. ...I've looked.
* ...
  ... 2
- { shuffle:
  - Tamsin: "He's sat up. He's got his teeth in." #happy
  - Tamsin: "He's sat up. He's asked for his other glasses." #happy
}
~ tip(4, "something stupid")
~ gets_out("tamsin")
... 3
Tamsin: "He's made a list." #outside #happy
-> END

=== on_hard_brake ===
Tamsin: Oh my God. Sorry. Oh my goodness. Sorry.
-> DONE

=== on_thunder ===
Tamsin: That's not aimed at anybody. I don't think.
-> DONE

=== lull ===
{ once:
  - { any_vicar: Tamsin: My first funeral was a hamster. They thought he was probably a Methodist. }
  - { any_vicar: Tamsin: They gave me the last prayers on a card. It's laminated. I said, what for? They said, you'll see. }
  - { the_stupid_one: Tamsin: I came on the bike last time. I did the whole visit with my trousers in my socks. }
}
-> DONE

=== on_stuck ===
{ once:
  - Tamsin: I could say something. I don't know one for this. I know one for rain.
  - Tamsin: No, this is good. I can do my breathing. ...I've forgotten how it goes. #scared
}
-> DONE
