# title: The nicest man in London
# about: Julian remembers what you told him in March. You never told him a thing.
# passengers: julian
# from: hotel, restaurant
# to: street
# when: mar, jun

// The con man from January, before most players could pick him out. He means every word while he is saying it.
// He calls everybody "you" because he has run out of names. Nobody points it out until October.
// Didcot is Donna, Slough is Sanjay, and his wife is in Swindon. The bump is Donna's, and in June that was not Donna. The flat with its own front door is number-23.

{
- month() == 6:
  -> the_thing
- else:
  -> the_train
}

=== the_train ===
Julian: D'you know, you're the first person all day who's asked how I am.
* And how are you?
  Julian: Do you know what? I'm blessed. #happy
* I didn't ask.
  Julian: No. But I could feel you wanting to.
* ...
  Julian: And you listen. You really listen.
- ... 8
~ sound("phone-buzzing")
... 2
Julian: Hello, you. I'm on the train, darling. We're just pulling in to—
Julian: Would you say "Didcot Parkway"? Bored, if you can. #whisper
* Didcot Parkway.
  Julian: Hear that? Nearly home. Put the kettle on.
* You're in a taxi, mate.
  Julian: There's somebody here who isn't well, darling. I'm going to sit with them.
* ...
  Julian: We've stopped, darling. In a field. They never tell you why.
- ... 2
Julian: I love you more.
... 50% 75
~ sound("phone-buzzing")
... 2
Julian: Hello, you. No, darling, just leaving Slough.
Julian: Would you mind? #whisper
* Slough. This is Slough.
  Julian: And that's exactly how it feels, darling. I love you more.
* Didcot Parkway.
  Julian: Darling, I'm on the wrong train. I'll be hours. I love you more.
* ...
  Julian: It's the quiet coach, darling. I love you more. #whisper
- ... 3
-> kerb

=== the_thing ===
Julian: Hello, you! Now. How did it go? The thing you told me about in March. #happy
* It went all right, thanks.
  Julian: I knew it would. I said so to my wife.
* What thing?
  Julian: That's exactly what you said in March. So brave.
* ...
  Julian: Oh, no. Oh, I'm so sorry. #sad
- ... 20%
Julian: And your mother?
* Never better.
  Julian: That'll be the candle.
* She's been dead for years.
  Julian: I know. I still think about her.
* ...
  Julian: No. Not while you're driving.
- ... 60% 75
~ sound("phone-buzzing")
... 2
Julian: Hello, you. And how's the bump? #happy
... 3 #shocked
Julian: In the road, darling. Outside yours. Has the council been? #scared
... 4
-> kerb

=== kerb ===
{ the_thing:
  -> front_door
- else:
  -> good_luck
}

=== good_luck ===
~ tip(14, "one railway station, or thereabouts")
Julian: Twenty. No, please. You've been a friend.
... 2
Julian: And good luck with the thing.
* What thing?
  Julian: That's the spirit.
* Thanks. I'm dreading it.
  Julian: I know you are. You've been so funny about it.
* ...
  Julian: I know. One day at a time.
- -> END

=== front_door ===
Julian: You're not looking for somewhere, are you? W2. It's got its own front door.
* What's it like inside?
  Julian: You're so right to ask.
  ... 2
  Julian: It's mostly front door.
* I'm all right, thanks.
  Julian: You are. You're more than all right.
* ...
  Julian: No, you think about it. I've a student who's very keen.
- ... 3
~ tip(14, "somebody else's money")
Julian: Keep the change. It isn't mine. #happy
-> END

=== on_hard_brake ===
Julian: Don't you dare say sorry.
-> DONE

=== on_lost ===
Julian: I love that you've gone your own way.
-> DONE

=== lull ===
{ once:
  - Julian: I cry at adverts. Not the sad ones. Mortgages.
}
-> DONE

=== on_stuck ===
{ the_train and progress() > 55:
  { once:
    - Julian: Could you do "signal failure"? In case she rings back. #whisper
  }
- else:
  { once:
    - Julian: I'm never in a hurry. People notice that about me.
  }
}
-> DONE
