# title: Two Janines
# about: Janine is not dying. She has spent a week telling people things on the understanding that she was.
# passengers: janine
# from: hospital
# to: street
# when: sep, day
# once: yes

// No hospital is ever named. She is not meant to know about Penge, and knows it.
// The letter has to be heard on every way through: it is what she has left to give.
// Once she has said it the second time she is not funny again until the last line. Everything that butts in checks for that.

Janine: I'm not dying! They've just told me! There's been a mix-up! #happy #shout
* That's wonderful!
  Janine: It's not! I've got work on Monday! #laugh
* Where to, then?
  Janine: I don't know! Anywhere! I've got years! #happy
* ...
  Janine: I know! I didn't know what to say either! I said, "Are you sure?" #laugh
- ... 15% 15
Janine: I've had a week. I've told everybody what I think of them.
* What did you say?
  Janine: My sister's got twins. I told her which one I like. #shocked
* You'll laugh about it one day.
  Janine: One day? I haven't got one— Oh. I have! #happy
* ...
  Janine: Don't look at the tattoo. I don't even like dolphins.
- Janine: And I've resigned. Four pages. There's a drawing of him. #laugh
... 42% 40
{ shuffle:
  - Janine: This hat's Peruvian. I got it in Croydon. There wasn't time for Peru.
  - Janine: I told Roger in Accounts I loved him. He's put a meeting in.
}
... 72% 60
* How d'you mix that up?
  Janine: That's what I said! #laugh
* So whose was it?
  Janine: Whose was what? #happy
* ...
  Janine: You want to know how. I wanted to know how! #laugh
- Janine: They had two Janines! Same floor, same week, same—
-> same_week

=== same_week ===
... 3 #hold
Janine: They had two Janines.
-> kerb

=== kerb ===
Janine: She'll have got my letter. "Nothing to worry about."
... 3
Janine: She'll have had a lovely week. #sad
... 3
Janine: It was up on his screen. What's quickest to Penge?
* Train from Victoria.
  Janine: Right. What do you take? You can't take a cake.
* You can't just turn up.
  Janine: No. ...Nobody turned up at mine.
* ...
  Janine: I'm not supposed to know it's Penge.
- ... 2
Janine: I'll take her my resignation. It's really good.
... 2 #hold
Janine: She won't even have to change the name. #laugh #cry
~ leaves("a list headed People To Tell, all crossed off except Mum")
-> END

=== on_hard_brake ===
{ not same_week: Janine: Don't kill me now! I'd look ridiculous! #laugh }
-> DONE

=== on_near_miss ===
{ not same_week: Janine: Not today! I've only just got it back! #shocked }
-> DONE

=== on_airborne ===
{ not same_week: Janine: That was on my list! #happy }
-> DONE

=== lull ===
{ same_week: Janine: You can put the radio on, if you want. | Janine: I've eaten nothing but trifle since Wednesday. }
-> DONE

=== on_stuck ===
{ not same_week:
  { once:
    - Janine: Take your time! I've got loads of it! #happy
    - Janine: I'd have been furious, last week. A whole minute! #laugh
  }
}
-> DONE
