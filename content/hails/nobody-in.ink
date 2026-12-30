# title: Nobody in
# about: Lydia is a bailiff in a pink jacket. The parrot on her lap has met her before.
# passengers: lydia
# to: court, station, street
# when: day
# keeps: lydia_parrot

VAR lydia_parrot = false        // you met the parrot. He lives with her now
VAR told = false                // this ride only: she has told you how she came by him

// The parrot is in a cage under a tea towel: heard, never seen. He does one family in one small flat, hiding.
// At the kerb he does the bit she never hears, because by then she has always gone.

Parrot: Everybody on the floor! It's the pink one! #shout
Lydia: That's me. I'm the pink one.
* What have you done to him?
  Lydia: Knocked.
* Is that a parrot?
  Lydia: He's a query, at the moment. I'm not allowed to take pets.
* ...
  Parrot: Nobody breathe. #whisper
- Lydia: I'm a bailiff. I wear pink so that nobody—
{ shuffle:
  - Parrot: Don't panic! Behind the sofa! #whisper
  - Parrot: Don't panic! Somebody sit on the dog! #whisper
}
... 45%
Lydia: Pimlico, fifth floor, no lift. If nobody's in, I have to go away.
Lydia: Seven times I've gone away. Today I knock, and—
Parrot: There's nobody in! #shout #again
Lydia: So the lady opens the door. "Here. You try hiding with him."
~ told = true
... 80%
-> kerb

=== kerb ===
~ lydia_parrot = true
... 2
Parrot: Has she gone? She's gone. Poor cow, there's a hole in her shoe. #whisper #clean Has she gone? She's gone. Poor love, there's a hole in her shoe.
* Is there?
  Lydia: Only the left.
* [Try not to look.]
  Lydia: You looked.
  ~ tip(2, "trying not to look")
* ...
  Lydia: You'd have to be lying on the floor to see that.
- ... 2
Lydia: I've got to put something on the form.
Parrot: There's nobody in! #shout #again
Lydia: Well. I can only put what I'm told. #happy
~ leaves("one red feather")
-> END

=== on_bump ===
Parrot: That's the door! Nobody move! #whisper
-> DONE

// Not before she has told you: it would give away the best bit of her story.
=== lull ===
{ once:
  - Parrot: Is it a parcel? #happy
    Lydia: Everyone hopes I'm a parcel.
}
-> DONE

=== on_stuck ===
{ once:
  - Parrot: It's gone quiet. Stay down! #whisper
  - Lydia: This is most of the job, this. You sit outside and look at a door.
}
-> DONE
