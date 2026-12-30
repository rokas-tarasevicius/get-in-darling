# title: A Camel
# about: Mr Prewitt calls the turns and will not say where they go. You know where they go. You learnt it second.
# month: 3
# shift: day
# order: 3
# time: 16:20
# passengers: prewitt
# pickup: percy-circus
# via: marchmont-street
# dropoff: queen-square
# vague: He will say when.
# minutes: 7
# nav: off
# goal: avoid street-russell-square The way he calls it, and no other
# satnav: By the quick way.

// This is the daytime man: exact, dry, and pleased with himself, because he has a bit of it back. The turns are the middle of Run 321.
// Nothing here is played for sympathy, least of all by him. When he loses a thread he stops dead, and waits, and goes on.
// He never shortens a word. He tells the camel on the road as somebody else's very poor examination, because that is how he saw it.
// The sat-nav is off, so his voice is the only map there is: every call comes before its turn. Keep it that way.
// The man in the camel coat is Laurie, thirty yards off with a flask, as in January. Mr Prewitt does not know him and nobody says so.

Prewitt: Left, Vernon Rise. For Marchmont Street.
* Whereabouts on Marchmont Street, sir?
  Prewitt: One goes past.
* Good afternoon, sir.
  Prewitt: It is twenty past four.
* ... #6s
  Prewitt: Good. The last one asked me how I was.
- ~ sound("a-stopwatch-starting")
Prewitt: Left, King's Cross Road. Right, Acton Street. #hold
... 5
Prewitt: Is that woman still with you?
* I've switched her off, sir.
  Prewitt: You were right to. She was guessing.
* She means well, sir.
  Prewitt: She has never been to Finsbury.
* ...
  Prewitt: Then we shall not wake her.
- ... 8
Prewitt: There was a sandwich in this vehicle.
* That was Mr Noakes's, sir. He's retiring.
  Prewitt: Already?
* It's been eaten, sir.
  Prewitt: That is one way of removing it.
* ...
  Prewitt: There are crumbs.
- ... 14% 60
Prewitt: Left, Gray's Inn Road. Then right, Sidmouth Street. #hold
-> the_boy

=== the_boy ===
... junction sidmouth-street 40
... 4
Prewitt: There is a boy over there on a moped. #hold
Prewitt: He has a map on his handlebars, and he is about to cry.
* We've all been lost, sir.
  Prewitt: I have not.
* Shall I stop, sir?
  Prewitt: Certainly not. I can do it from here.
* ...
  Prewitt: He is trying to look as if he meant it.
- ~ sound("a-cab-window-going-down")
... 2 #hold
Prewitt: Go back to the last street you were sure of, sir! #shout #hold
~ sound("a-moped-falling-over")
... 3 #hold
~ sound("a-cab-window-going-up")
... 1 #hold
Prewitt: He will remember Sidmouth Street until he dies. #smug
... 6
Prewitt: He will be going back now. He will be reading the sign, out loud. #hold
... 2 #hold
Prewitt: Good.
... 30% 60
Prewitt: Forward, Tavistock Place. Right, Judd Street. Left, Leigh Street. #hold
{ time_for(45): -> the_hat }
-> marchmont

=== the_hat ===
... 9
Prewitt: Where would you take a hat, driver?
* St James's Street, sir. To the hatter.
  Prewitt: It is already a hat.
* Wherever it wanted to go, sir.
  Prewitt: Correct.
* ...
  Prewitt: Come along. It is waiting on the kerb.
- -> marchmont

=== marchmont ===
... 41% 75
... junction marchmont-street 40
Prewitt: Left, Marchmont Street. #hold
... turn marchmont-street 25
... 4
Prewitt: There is no need to slow down.
* There's a nice bookshop along here, sir.
  Prewitt: I have never noticed it. They close at six.
* [Slow down.]
  Prewitt: One goes past, driver.
* ...
  Prewitt: Thank you.
- ... 2
Prewitt: Left at the end, Bernard Street. #hold
-> coram_street

=== coram_street ===
... junction coram-street 40
Prewitt: You are looking at Coram Street, driver.
* It's quicker, sir.
  Prewitt: I did not ask you for quicker.
* I wouldn't dream of it, sir.
  Prewitt: Good. I did not ask you for quicker.
* ... #6s
  Prewitt: It is quicker. I did not ask you for quicker.
- { not on_road("Bernard Street"):
  ... turn bernard-street 60
}
{
- on_road("Coram Street") or on_road("Woburn Place") or on_road("Russell Square"):
  Prewitt: Not the Square, driver. Never the Square. #scared #hold
  ... 2 #hold
  Prewitt: Right, Herbrand Street. Left, Bernard Street. #hold
- else:
  Prewitt: One is never right at Coram Street.
}
... 2
Prewitt: Right, Grenville Street. Left, Guilford Street. Right, Guilford Place. #hold
... 5
Prewitt: That came back to me at breakfast. #hold
... 2 #hold
Prewitt: One sits very still. #hold
... 2 #hold
Prewitt: There is a man who does my buttons. He is very civil.
... 6
-> the_picture

// ---- On the road this is one examiner on another. It is only afterwards that it is anything else.

=== the_picture ===
Prewitt: On Tuesday, a young woman held up a picture, and said, "What is this?" #hold
... 2 #hold
Prewitt: I said, "It is a camel." #hold
... 2 #hold
Prewitt: They looked so pleased.
* Was it a camel, sir?
  Prewitt: There was never any doubt about the camel.
* What else did they ask you?
  Prewitt: Nothing about London.
* ...
  Prewitt: One hump.
- ... 71% 45
Prewitt: Forward, Lamb's Conduit Street. Then right, Great Ormond Street. #hold
-> the_lamb

=== the_lamb ===
... near lambs-conduit-street 45
Prewitt: There is a public house. It has little windows, along the bar, so that one— #hold
... 7 #hold
* Snob screens, sir.
  Prewitt: That is what they are called. It is not what they are for.
* So that one what, sir?
  Prewitt: That is not in the Book, driver.
* ... #10s
  Prewitt: It has gone. Carry on.
- { not on_road("Great Ormond Street"):
  ... turn great-ormond-street 45
}
{ on_road("Great Ormond Street"):
  Prewitt: That was a rank.
}
... 83% 45
... junction queen-square 30
Prewitt: Left. #hold
... turn queen-square 30
-> run_two

=== run_two ===
... 3
* This is run two, sir. Thornhill Square to Queen Square.
  Prewitt: Quite so. #happy
* It's Hospital Square, this.
  Prewitt: That is slang. It is the end of run two. Thornhill Square to Queen Square.
* ...
  Prewitt: Run two, driver. Thornhill Square to Queen Square. You have forgotten it already.
- ... 4
Prewitt: Forward Boswell Street. Left Theobalds Road, and turn round. #hold
* There's a hole in Theobalds Road, sir.
  Prewitt: Then they should fill it in.
* It ends here, sir.
  Prewitt: It goes on, driver. There is a hole in it. They should fill it in.
* ...
  Prewitt: I know there is a hole in it. They should fill it in.
- ... 6
-> arriving

=== arriving ===
Prewitt: Set down on the left.
-> kerb

=== kerb ===
{ gives_up: -> somewhere_else }
~ sound("a-stopwatch-stopping")
... 3
Prewitt: "Memory Clinic. Please ring." #hold
... 6 #hold
Prewitt: I was here on Tuesday. #hold
* It's Friday, sir.
  Prewitt: I know what day it is. They asked me that.
* What do they do in there, sir?
  Prewitt: What I used to do. Only they smile.
* ... #10s
  Prewitt: You are being tactful, driver. So were they.
- ... 4
Prewitt: They asked who the Prime Minister was. I said I was not aware that anybody was still keeping count.
... 6
-> the_coat

=== somewhere_else ===          // he has walked away from worse traffic than this. There is no brass plate here
Prewitt: I was there on Tuesday.
... 4
-> the_coat

=== the_coat ===
Prewitt: There is a man over there in a camel coat. #hold
* Do you know him, sir?
  Prewitt: One nods.
* He's got a flask with him.
  Prewitt: He had it on Tuesday.
* Shall I wait, sir?
  Prewitt: He appears to be doing that.
* ... #10s
  Prewitt: He was there on Tuesday. One nods.
- ... 5 #hold
{
- smooth():
  ~ tip(4, "braking: B minus")
- else:
  ~ tip(1, "braking: D")
}
~ gets_out("prewitt")
~ sound("cab-door-shuts")
~ leaves("a mint wrapper, folded into a perfect square")
{ gives_up:
  ... 3
  ~ sound("another-pair-of-shoes-thirty-yards-behind-his")
  ... 3
  -> END
}
... 2
~ sound("a-brass-doorbell")
... 3
Prewitt: Manor House Station to Gibson Square. #outside #smug #hold
... 3 #hold
Prewitt: If they cannot call it, I shall see them again in fifty-six days. #outside
-> END

// ---- When the drive butts in. He is marking it.

=== on_hard_brake ===
{ once:
  - ~ sound("a-pencil-writing-something-down")
    Prewitt: That is noted.
  - ~ sound("a-pencil-writing-something-down")
    Prewitt: That is also noted.
}
-> DONE

=== on_bump ===
{ once:
  - Prewitt: That was not called.
}
-> DONE

=== on_crash ===
{ once:
  - Prewitt: You were looking at it, driver. That is why you hit it.
}
-> DONE

=== on_red_light ===
{ once:
  - Prewitt: Red, driver. It is one of the easier ones.
}
-> DONE

=== on_speeding ===
{ once:
  - Prewitt: It says twenty. It says it on the road.
}
-> DONE

=== on_smooth ===
{ once:
  - Prewitt: That was adequate.
}
-> DONE

=== on_lost ===
{ the_boy:
  { once:
    - Prewitt: You heard what I told the boy, driver.
  }
- else:
  { once:
    - Prewitt: That is not what I called, driver.
  }
}
-> DONE

=== on_wrong_way ===
{ once:
  - Prewitt: This was two-way, once. You are too late for it.
}
-> DONE

=== on_street_russell_square ===
{ once:
  - Prewitt: Keep moving, driver. One does not stop here. #scared
}
-> DONE

=== on_savoy ===
{ once:
  - Prewitt: Very neat. I did not call it.
}
-> DONE

=== on_stuck ===
{ once:
  - Prewitt: Use the time, driver. What is behind you?
}
-> DONE

=== resume ===
{ once:
  - Prewitt: Where were we? No. Do not tell me.
}
-> DONE

=== lull ===
{ once:
  - Prewitt: You are holding that wheel as if it were hot.
  - Prewitt: A candidate fainted once, on the way to Pall Mall. He was doing rather well.
}
-> DONE

=== gives_up ===
Prewitt: I shall walk from here. It is left, and left again. #tired
-> DONE
