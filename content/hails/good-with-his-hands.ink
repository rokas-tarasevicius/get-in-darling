# title: Good with his hands
# about: Rosa has a date with a man who says he is a plumber. She has doubts, and twenty-one years in the trade.
# passengers: rosa
# to: restaurant, pub
# when: night
# keeps: rosa_plumber

VAR rosa_plumber = false    // true once she has met the man with the spanner

Rosa: Quick one. What do you turn the water off with?
* A tap?
  Rosa: That's what he said! #angry
* The stopcock.
  ~ tip(2, "knowing a stopcock")
  Rosa: See? And you drive a cab.
* ...
  Rosa: Take your time. He did.
- Rosa: I've got a date. He says he's a plumber.
... 20%
{ shuffle:
  - Rosa: I said, what sort of plumbing? He said, "Pipes, mainly."
  - Rosa: He texted, "Can't talk, I'm inside a boiler." He's six foot three.
  - Rosa: He sent me a photo of his toolbox. There's a stapler in it.
}
... 2
Rosa: I'm a plumber! It's on my fucking van! #angry #clean I'm a plumber! It's on my van!
* Does he know that?
  Rosa: You say you're a plumber, they show you their boiler. Every time. #tired
* Maybe he's trying to impress you.
  Rosa: With plumbing? #shocked
* ...
  Rosa: And he rang back the same day. That's when I knew.
- ... 65%
Rosa: I told him I was in the City. I was under it.
-> kerb

=== kerb ===
Rosa: That's him, in the window. What's that by his fork?
... 2
Rosa: It's a spanner. He's brought a spanner to dinner. #shocked
... 2
Rosa: It's still got the price on.
* You going to tell him?
  Rosa: Tell him what? He's a plumber. #happy
* That's for a bicycle.
  Rosa: Don't you dare tell him. #happy
* ...
  Rosa: He's had to go in a shop for that.
- ~ rosa_plumber = true
... 2
Rosa: I'll go in the Ladies first. Loosen him a tap.
-> END

=== on_hard_brake ===
Rosa: Ooh. Who put those brakes in for you?
-> DONE

=== on_stuck ===
{ once:
  - Rosa: There's your trouble. You've got a blockage further down.
  - Rosa: Let him wait. He can tell the waiter about pipes.
}
-> DONE
