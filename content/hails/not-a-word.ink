# title: Not a word
# about: Two people who are not speaking, and you are the post.
# passengers: ayla, abel
# to: hotel, restaurant
# when: weekend, day
# keeps: ayla_married

// Until she gets out, every line has to be true of a divorce. After that, look again.
// She is in the cardigan the whole way: you can see it in the mirror. He has not looked.

VAR abel_dog = "never met"     // from just-a-second: "yours" if you are the one holding the dog
VAR ayla_married = false       // true once you have got them here, so by-heart knows to stop asking

Ayla: We're not speaking till it's signed. If he talks, he's talking to you.
Abel: Tell her that's fine.
* He says that's fine.
  Ayla: I heard him. Tell him I heard him.
* You're sat next to each other.
  Ayla: That was not the plan.
* ...
  Ayla: See, that's how it's done. Tell him that's how it's done.
- -> the_post

=== the_post ===
... 28% 35
{ shuffle:
  - Ayla: Ask him who's got the dog.
    { abel_dog == "yours": Abel: Tell her you have. | Abel: Tell her somebody's holding him. }
  - Abel: Ask her how her mum took it.
    Ayla: Tell him she's rung Cyprus. All of it.
}
... 68% 60
Ayla: Ask him if he's eaten.
Abel: Tell her I had a banana.
* You sure about this, mate?
  Abel: Tell her yes.
  Ayla: Tell him good.
* A banana's not a meal, mate.
  Ayla: Thank you. Every single day I tell him that.
* ...
  Abel: Tell her it was quite a big banana.
- -> kerb

=== kerb ===
Ayla: That's us. Tell him count to a hundred. Then he can look.
~ gets_out("ayla")
~ sound("cab-door-shuts")
... 2
Abel: Sorry. You're not meant to see the bride. There was only one cab.
... 2
Abel: Her mum wanted a dress. I wanted the cardigan. I didn't like to say.
* She's in the cardigan.
  Abel: She knew. #happy #cry
* You'll find out.
  Abel: Nineteen. Twenty. Come on, cardigan. #whisper
* ...
  Abel: Ninety-nine. A hundred.
  ~ gets_out("abel")
  ... 2
  Abel: It's the cardigan! #outside #happy #cry
- ~ ayla_married = true
~ tip(5, "postage")
~ leaves("a banana skin")
-> END

=== on_hard_corner ===
{ the_post: Ayla: Did he look? Tell me if he looked. }
-> DONE

=== on_stuck ===
{ once:
  - Ayla: Ask him if this was his idea.
    Abel: Tell her it's a cab. They stop.
  - Abel: Tell her we'll be late.
    Ayla: Tell him they can't start without us.
}
-> DONE
