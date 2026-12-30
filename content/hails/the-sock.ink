# title: The sock
# about: He has had a ring in his sock for six days and a limp to go with it. She has been ever so good about the limp.
# passengers: sock-man
# cast: Man = sock-man
# from: station
# to: dean-street
# when: feb, night
# once: yes
# weight: 3
# goal: smooth 0.6 It's in his sock
# keeps: sock_foot

// The other half is before-the-starter: same restaurant, same foot. Either can come first.
// The foot the driver picks here decides when she tells him there. She has only ever seen him limp on the right.
// He is wrong about everything and never once worried about the right thing. Do not let him suspect.

VAR sock_foot = "nobody"        // "left", "right" or "both": which one you told him to limp on. "nobody" until you have met him
VAR gave_up = false             // this ride only: he is walking the last bit, so nobody is in any window
VAR starter_told = "nobody"     // from before-the-starter: "before", "after" or "nothing", what you told her. "nobody" until you have met her

Man: No bumps. Please. It's in my sock. #whisper
* What is?
  Man: The ring. She's got no idea. #happy #whisper
* Is it alive?
  Man: It's a ring! She's got no idea. #happy #whisper
* ...
  Man: The ring. For her finger. She's got no idea. #happy #whisper
- Man: Six days it's been in there. I've had to tell her I hurt my foot.
... 26% 30
Man: She's been amazing. She got me a cushion for it. She got me a cream.
* Couldn't you use a drawer?
  Man: She'd find it in a drawer. She's always looking for a pen.
* Which foot does the cream go on?
  Man: The good one. It's come up lovely. #smug
* ...
  Man: She went for the sock on Thursday. I screamed. She thinks it's agony.
- ... 46% 35
Man: Her mum rang on Tuesday, about the foot. She was in tears. They're a lovely family.
... 64% 35
{
- starter_told == "before":
  Man: She's texted. "Don't order till I've seen you." She can't wait! #happy
- starter_told == "after":
  Man: She's texted. "Have whatever you like." She never lets me have whatever I like! #happy
- starter_told == "nothing":
  Man: She's texted. "Are you sitting down?" That's the foot. She worries. #happy
- else:
  Man: Every night she says, "We need to talk." I say, "Is it the foot?" She says, "It'll keep." #happy
}
* { starter_told != "nobody" } Let her speak first, mate.
  Man: She's only got to say the one word! #happy
* What if she says no?
  Man: To what?
* Have you got a speech?
  Man: I've got to get down on one knee and get my shoe off. I'm calling that the speech.
* ...
  Man: I know. I'd be crying too, if I wasn't concentrating.
- -> kerb

=== kerb ===
{ smooth():
  ~ tip(6, "no bumps")
- else:
  ~ tip(2, "it's still in there")
}
Man: Which foot was I limping on? When I got in? #scared
* Left.
  ~ sock_foot = "left"
  Man: Left. Left. So what's the right one been doing?
* Right.
  ~ sock_foot = "right"
  Man: Right. That's the one with the ring in. That makes sense.
* ...
  ~ sock_foot = "both"
  Man: You don't know either. I'll do both. #scared
- ~ gets_out("sock-man")
~ sound("one-new-shoe-limping-across-a-pavement")
... 4
{
- starter_told != "nobody" and not gave_up:
  Man: She's in the window. She's got a chair out for my foot. #outside #happy
  ... 3 #hold
  Man: Look at her face! She's guessed! #outside #happy
- sock_foot == "both":
  Man: Does this look normal? #outside #scared
- else:
  Man: She'll say yes just to get me sat down. #outside #happy
}
-> END

=== on_bump ===
{ once:
  - Man: It's gone under the heel! #shocked
  - Man: It's between the toes. It's all right. It likes it there. #scared
}
-> DONE

=== on_hard_brake ===
Man: It's turned over! I'm stood on the diamond! #scared
-> DONE

=== on_stuck ===
Man: I'd get out and walk, only I can't be seen walking.
-> DONE

=== lull ===
{ once:
  - Man: I walked round the shop on it first. The fella thought I was buying the socks.
  - Man: I've told them at work it's a sprain. I've been given a parking space.
  - Man: I can't feel it. No. There it is. It's fine. I can't feel the toe.
}
-> DONE

=== on_late ===
Man: She says there's no rush. She says take as long as I like. She's amazing. #happy
-> DONE

=== gives_up ===
~ gave_up = true
Man: Here'll do. I'll limp the rest. It'll look better if I've suffered.
-> DONE
