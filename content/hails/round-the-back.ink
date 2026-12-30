# title: Round the back
# about: Ray has every intention of paying. Ask him anything except that. Nobody has ever just waited to see.
# passengers: ray
# to: pub, club, street
# when: night
# keeps: ray_came_back

// He runs. It is what he does, and he is cheerful about it. He has been chased, followed and asked for his phone, and it has always worked.
// The one thing nobody has tried is saying nothing and waiting. Then he comes back, and it frightens him.
// The next time, he cannot stop paying for things. He thinks he is ill, and he thinks you did it. Nobody tells him what it is called.
// "Round the back" and "The front, please" are the whole story. Say them the same way.

VAR ray_came_back = false      // you let him go to the cashpoint and never said a word, and he came back. The next time, it has got worse

{ ray_came_back: -> the_front | -> the_back }

=== the_back ===
Ray: Round the back, if you can. Not the front.
* What's round the back?
  Ray: Less front.
* You all right for the fare?
  Ray: Am I all right for the fare. #smug
  ... 2
  Ray: That's a good question.
* ...
  Ray: You're not a talker. That's good. Less for you to say in court.
- ... 14
{ fare() > 9:
  Ray: Is that the price, or is that the time?
- else:
  Ray: That number's going up. Do you know that number's going up?
}
... 12
{ shuffle:
  - -> legging_it
  - -> the_locks
}

=== legging_it ===
Ray: You ever get anyone just leg it?
* All the time.
  Ray: Shocking. #sad
* Not twice.
  Ray: Okay. #scared
* ...
  Ray: Just making conversation.
- -> kerb

=== the_locks ===
Ray: Do these doors lock, or is that a myth?
* They lock.
  Ray: From your side. Right. Clever.
* ...
  Ray: Great silence, that. Really full.
- -> kerb

// ---- The next time you have him, if he came back the first time.

=== the_front ===
Ray: The front, please. Not the back. I use the front now. #sad
* You came back.
  Ray: I know. I've not been right since.
* What's happened to you?
  Ray: You did. You just sat there.
* ...
  Ray: That's what you did last time. You just sat there.
- ... 25% 20
{ shuffle:
  - Ray: I paid for a newspaper on Tuesday. I stood there holding it.
  - Ray: I got a minicab, off my phone. You pay before you get in. I thought, that's handy. #scared
  - Ray: I went over the wall at the dogs. Then I went round the front and queued.
}
... 50% 35
Ray: I had a curry with the lads. They've all legged it, and I'm sat there asking for the bill. #scared
... 76% 45
Ray: That number's going up. I've got it here, look. I've had it in my hand since I got in.
-> kerb

=== kerb ===
{ the_front: -> not_enough_for_a_tip | -> the_cashpoint }

=== the_cashpoint ===
Ray: I'll just pop to the cashpoint.
* I'll come with you.
  Ray: All right! All right. It was on me the whole time. #tired
  ~ tip(-1, "had to be asked")
* Leave me your phone.
  Ray: That's fair. That's very fair. #smug
  ~ leaves("a phone with a picture of somebody else's family on it")
  ~ runner()
* ...
  -> two_minutes
- -> END

=== two_minutes ===
Ray: Two minutes. Tops. #happy
~ gets_out("ray")
~ sound("cab-door-shuts")
... 8 #hold
~ ray_came_back = true
~ tip(1, "two minutes. Tops")
Ray: I came back. #outside #shocked
... 3 #hold
Ray: What do I do now? #outside
-> END

=== not_enough_for_a_tip ===
Ray: I haven't got enough for a tip. I'll just pop to the cashpoint.
* You don't have to do that.
  Ray: I know I don't! That's what's wrong with me! #shocked
* [Drive off while he's gone.]
  -> you_did_a_runner
* ...
  Ray: Two minutes. Tops. #happy
- ~ gets_out("ray")
~ sound("cab-door-shuts")
... 6 #hold
~ tip(8, "one minute forty")
Ray: One minute forty! #outside #happy
-> END

=== you_did_a_runner ===
~ gets_out("ray")
~ sound("cab-door-shuts")
... 3 #hold
~ sound("a-cab-leaving-in-a-hurry")
... 3 #hold
~ no_charge("you did a runner")
Ray: Oi! I've got your money! #outside #shout
-> END

=== on_speeding ===
{ the_front: Ray: That's all right. They can have me. I've got a receipt. #happy | Ray: Easy! I can't be in anything with a camera. #scared }
-> DONE

=== on_stuck ===
{ the_front:
  { once:
    - Ray: We've stopped, and I never even looked at the door. #scared
    - Ray: D'you want something on account? I've never said that before. #shocked
  }
- else:
  { once:
    - Ray: We've stopped. The number hasn't. Have you seen that?
    - Ray: I could walk it from here. I'm only saying. I've got legs.
  }
}
-> DONE
