# title: One of everything
# about: A man is cooking Lydia his best dinner. She has been round once before, for work.
# passengers: lydia
# to: street
# when: night

VAR lydia_parrot = false        // from nobody-in: you met the parrot. He lives with her now

// She is a bailiff. By law you leave a table, and a chair for everybody who lives there.
// He has known who she is since the first date. Nobody says so until the kerb, and then only he does.

Lydia: He's cooking for me. I've got to not know where the spoons are.
* { lydia_parrot } Is this the parrot?
  Lydia: No. The parrot's telling everyone I'm out.
* How come you know?
  Lydia: I've got a list.
* You've been round before?
  Lydia: Once. I took the telly.
* ...
  Lydia: Second drawer, left of the cooker.
- Lydia: I'm a bailiff. Three years ago I did his flat.
Lydia: He told me he'd been burgled. I left a receipt! #shocked
... 25%
{ shuffle:
  - Lydia: He asked what I do. I said I work with families.
  - Lydia: I told Mum he's a debtor. She's told Palmers Green he's a doctor.
}
... 45%
Lydia: You write it all down. "Toaster, four-slice, one. Chairs, dining, one."
... 2
Lydia: You have to leave a chair for everyone who lives there.
* One chair, and a four-slice toaster?
  Lydia: I know. I think about it on the 29.
* You left him the chair, though.
  Lydia: I pushed it in for him. #sad
* ...
  Lydia: It had a cushion on it. #sad
- ... 65%
-> the_toaster

=== the_toaster ===
Lydia: You're meant to bring wine. I've brought him a toaster.
* Tell him before the pudding.
  Lydia: And say what? "Lovely soup. I took your telly." #scared
* Say nothing. Eat your dinner.
  Lydia: Yes. I'll just put it down where the old one— No. #scared
* ...
  Lydia: Four-slice. That's two each.
- -> kerb

=== kerb ===
~ sound("phone-buzz")
... 2
Lydia: That's him. He'll have burnt something.
... 2
Lydia: "Chairs, dining, two." #shocked #whisper
... 3
Lydia: "Toaster, none." #laugh #cry
~ leaves("a receipt for a four-slice toaster")
-> END

// Not before she has owned up to it.
=== on_bump ===
{ the_toaster: Lydia: Careful! It's got a bagel setting. #scared }
-> DONE

=== lull ===
Lydia: I've seen his airing cupboard. You'd marry him for that alone.
-> DONE

=== on_stuck ===
{ once:
  - Lydia: Don't stop outside anybody's, will you? They'll think it's for them.
  - Lydia: He said eight. He'll be doing something to a carrot.
}
-> DONE
