# title: Just a second
# about: Abel has a dog with him. It is not his dog.
# passengers: abel
# to: street, shop, park
# when: weekend
# keeps: abel_dog

VAR abel_dog = "never met"     // "yours" if he left the dog with you, "his" if you managed to say no

{                              // the first two are for when he comes round again
- abel_dog == "yours":
  Abel: Is a dog all right? It's a different one.
- abel_dog == "his":
  Abel: Is a dog all right? He's still not mine.
- else:
  Abel: Is a dog all right? He's not mine.
}
* What's his name?
  Abel: I don't know. I've been calling him "excuse me".
* Whose is he?
  Abel: I don't know. We only spoke for a second.
* ...
  Abel: He'll go on the floor. So can I, if it helps.
- ... 20% 20
Abel: I was outside the chemist on Marchmont Street.
Abel: A lady said, "Could you hold him a second?"
... 3 #hold
{ abel_dog == "his": Abel: That was a Thursday. | Abel: That was Thursday. }
* Thursday?
  Abel: I waited till they shut. Then I waited till they opened.
* You could ring someone.
  Abel: I don't want to get her in trouble. She's only running late.
* ...
  Abel: I know. But what if she's just in a queue?
- ... 48% 45
Abel: The vet said, "Name?" I said, "Abel." So now we're both Abel.
... 78% 50
{ shuffle:
  - Abel: I bought him a bed. He wanted mine. So I'm in his.
  - Abel: My flat's no pets. I've told next door the barking's me.
}
-> kerb

=== kerb ===
Abel: Just here's fine. Sorry, could you hold him a second?
* No.
  ~ abel_dog = "his"
  Abel: You can just say that? #shocked
  ... 3
  Abel: No. Oh, that's lovely. #happy #whisper
  ~ tip(5, "a new word")
  ... 1
  ~ sound("a-dog-sighing")
  ... 1
* Go on, then. One second.
  Abel: One second. He has his tea at six.
  -> holding_him
* ...
  Abel: That's so kind. He has his tea at six.
  -> holding_him
- -> END

=== holding_him ===
~ abel_dog = "yours"
~ gets_out("abel")
~ sound("cab-door-shuts")
... 3
~ sound("a-dog-sighing")
... 3
~ leaves("a dog called Abel")
-> END

=== on_hard_brake ===
Abel: Sorry! That was probably us.
-> DONE

=== on_savoy ===
Abel: He does that before he lies down.
-> DONE

=== on_stuck ===
{ once:
  - Abel: We could stop here. He's only just got comfy.
  - Abel: I don't mind waiting. I've had a lot of practice this week.
}
-> DONE
