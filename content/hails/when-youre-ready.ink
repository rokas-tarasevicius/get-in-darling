# title: When you're ready
# about: Julian gets into the wrong cab. The doors lock when it pulls away. They always have.
# passengers: julian
# from: street
# to: kings-cross
# when: oct, day
# needs: ifeoma_met
# once: yes

// You have heard this voice once, down Ifeoma's phone, asking her how she was. So that is what he asks you.
// Her college is on the way. He never hurries, never shouts and never stops being nice, all the way to the steps.
// He has never known anybody's name. Either way he will need a beard by the middle of November.

VAR ifeoma_met = false         // from number-23: you drove her to a front door that is painted on

Julian: Hello, you! King's Cross, please, when you're ready. #happy
... 1
~ sound("the-doors-locking")
... 2
Julian: And how are you?
* Fine, thank you.
  Julian: I knew you would be.
  -> no_trouble
* I know where we're going.
  -> the_college
* ... #10s
  Julian: You've got such a kind way of not talking.
  -> no_trouble

=== the_college ===
Julian: Do you? So few people do.
~ reroute("gower-street")
... 20%
Julian: Only this isn't King's Cross, is it?
... 1
-> still_locked

=== still_locked ===
~ sound("a-door-handle-being-tried-politely")
... 2
* They lock when we're moving. Always have.
  Julian: That's so thoughtful.
* I drove one of your tenants home.
  Julian: Oh, I'm so glad she had somebody.
* ...
  Julian: I'm hearing that you're upset.
- ... 45% 60
Julian: Is this about the thing? The thing you told me?
... 75% 60
Julian: What if I gave you two months up front? #whisper
-> kerb

=== no_trouble ===
... 20%
Julian: I'm meeting somebody off a train. First time in London. She's been so trusting.
... 55% 60
Julian: I've found her the sweetest place. Own front door.
* What's it like inside?
  Julian: D'you know, you're the first person who's asked.
* I've seen that front door.
  Julian: Isn't it lovely? They've just done the windows.
* ...
  Julian: She cried. I cried. It's a very emotional thing, a door.
- ... 75% 60
-> kerb

=== kerb ===
{ the_college:
  -> the_steps
- else:
  -> the_station
}

=== the_steps ===
Ifeoma: That is him. That's the voice. #outside
~ sound("the-whole-of-structural-engineering-standing-up")
... 3
Julian: Hello, you! #happy
Ifeoma: What is my name? #outside
... 5 #scared
Julian: It's on the tip of my tongue. #scared
Ifeoma: It is on the contract. #outside
... 3
* [Unlock the doors.]
  ~ gets_out("julian")
  Julian: Is this your college? It's charming. #outside #scared
  ... 2
  Ifeoma: Come and see. It has an inside. #outside
* [Leave them locked.]
  Julian: No, no. There's no hurry. I'm very comfortable. #scared
  ... 2
  Ifeoma: There is no hurry. Concrete takes twenty-eight days. #outside
* ... #10s
  Julian: Driver? You've been such a friend. #scared #whisper
  ... 2
  Ifeoma: Hands up, please, who has the key to number twenty-three. #outside
  ~ sound("a-great-many-keys-with-ribbons-on")
  ... 3
- ~ no_charge("not one of his cards was his")
-> END

=== the_station ===
Julian: There she is, with the big case. Would you wait? She'll want Leinster Gardens.
* It's painted on, love! The door's painted on!
  ... 3
  Julian: The driver isn't well, darling. #outside #whisper
  ... 2
  Julian: No, don't go. Darling? You? #outside
  ~ leaves("a set of keys with a ribbon on")
* What's her name?
  ... 5 #scared
  Julian: It's on the tip of my tongue.
  ... 2
  Julian: She's getting back on the train. Why's she getting back on the train? #shocked
  ~ leaves("a set of keys with a ribbon on")
* ...
  ~ tip(14, "waiting")
  Julian: You're an angel. I'd forget my own head.
  ... 3
  ~ leaves("a carrier bag with nine sets of keys in it, all with ribbons on")
- -> END

=== on_stop ===
{ still_locked:
  { once:
    - ~ sound("a-door-handle-being-tried-politely")
      ... 1
      Julian: Just checking. You're so careful.
  }
}
-> DONE

=== on_hard_brake ===
Julian: Don't you dare say sorry.
-> DONE

=== lull ===
{
- still_locked:
  { once:
    - Julian: I've got somebody waiting for me, you know. Several, really.
  }
- no_trouble:
  { once:
    - Julian: I always bring a ribbon. It's the little touches.
  }
}
-> DONE

=== on_stuck ===
{
- still_locked:
  { once:
    - Julian: I could hop out here. I'd hate to be any trouble. #scared
  }
- no_trouble:
  { once:
    - Julian: You've stopped. People don't stop, do they? They just rush past each other.
  }
}
-> DONE
