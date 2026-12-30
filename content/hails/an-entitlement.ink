# title: An entitlement
# about: Lionel has the ancient right to drive a sheep over the river. He has mislaid the sheep.
# passengers: lionel
# to: street
# when: sep

// The bible has him by day and the sheep by night. A fare has one set of people in it, so here they meet, on either shift.
// No "from": nowhere a street fare is allowed to go is near enough to Southwark Bridge.
// "Principal" is the sheep. Darnell has no jokes in him. He is wrong about one thing only, and he is wrong about it on the radio.

Lionel: Have you seen a sheep?
* What's it look like?
  Lionel: ... 3
  Lionel: Disappointed.
* Have you lost your pet, sir?
  Lionel: One does not lose a sheep. We have diverged.
* ...
  Lionel: I see. You have, and she's asked you not to say. #sad
- Lionel: I have been asking since Cannon Street. Drive on, please, and kindly look behind things.
... 20% 20
Lionel: It is not a pet, driver. It is an entitlement.
Lionel: Any Freeman of the City may drive a sheep over the river and pay no toll.
* What is the toll?
  Lionel: There isn't one. There hasn't been since 1782.
* Could I do it?
  Lionel: You are doing it now. It lacks something, doesn't it?
* ...
  Lionel: It sounds better with a trumpet.
- ... 45% 45
Lionel: The Clerk requires one to count them. So I counted her.
... 2 #hold
Lionel: When I woke up, she'd gone.
... 72% 60
{ shuffle:
  - Lionel: She went over the bridge without me. Quite straight, they say. She even nodded.
  - Lionel: She went over the bridge without me. People clapped. They hadn't clapped before.
}
... 2
Lionel: There is a small sherry on the other side. #hold
... 2 #hold
Lionel: She had it. #sad
-> kerb

=== kerb ===
~ sound("a-sheep-on-a-carpet")
Lionel: There! On the carpet! Madam! #shout
~ gets_out("lionel")
... 1
Darnell: Step away from the principal, sir. She's closing the show. #outside
* Is that a sheep in a hat?
  Darnell: It's Danish. #outside
  Lionel: She is from Romney Marsh! #outside #angry
* That's his sheep.
  Darnell: She's on the list. He isn't. #outside
* ...
  Darnell: Driver has seen nothing. Copy that. #outside
- ... 2
Darnell: Who are you wearing, sir? #outside
Lionel: This is not an outfit. It is an entitlement. #outside
... 2 #hold
Darnell: Got one here in Entitlement. ...Copy. Front row. #outside
~ tip(4, "bringing them together")
~ leaves("one end of a rope")
-> END

=== on_hard_brake ===
{ once:
  - Lionel: Is it her? #happy
}
-> DONE

=== on_bump ===
{ once:
  - Lionel: That wasn't her, was it? #scared
}
-> DONE

=== on_airborne ===
{ once:
  - Lionel: That is how I had hoped to cross the river.
}
-> DONE

=== lull ===
{ once:
  - Lionel: I am Master of the Worshipful Company of Quillmakers. The other one's in Portugal.
}
-> DONE

=== on_stuck ===
{ once:
  - Lionel: She does this. She simply stands. One can't get behind her.
  - Lionel: Kindly sound as if you had grass. It has worked before.
}
-> DONE
