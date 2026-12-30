# title: Follow that bike
# about: A woman in a dressing gown would like her dinner back. She has never shouted at anybody before.
# passengers: biryani-woman
# cast: Woman = biryani-woman
# from: lambs-conduit-street
# to: street
# when: night
# once: yes
# goal: follow moped Follow that bike

// She has a towel on her head, one slipper and a fork. She has just found out she can shout, and she likes it.
// Nobody explains what the two plates are.

Woman: Follow that bike! #shout
* What's he done?
  Woman: He's got my biryani! #shout
* You've only got one slipper on.
  Woman: He's got my BIRYANI! #shout
* ...
  Woman: That's my biryani! Go! Go! #shout
- ... 3
Woman: Sorry. I'm so sorry. I'm not a shouter. #scared
... 2
Woman: FASTER! #shout #happy
... 20% 20
Woman: I'd run a bath. I'd laid a tray. He went straight past my window. He waved.
* Did you wave back?
  Woman: I had a fork in my hand. It might have looked like a threat.
* What sort of biryani?
  Woman: Lamb. The one with the egg in. #sad
* ...
  Woman: It's the one with the egg in. I can smell it from here. #sad
- ... 45% 40
~ sound("phone-buzz")
... 1
Woman: "Your order is nearly home." #shocked
* That's good, isn't it?
  Woman: It's the wrong home. It's Adrian's. #scared
* Whose home?
  Woman: Adrian's. #scared
* ...
  Woman: Oh, no. Not home. Not that home. #scared
- -> old_address

=== old_address ===
Woman: I moved out. I did the bank, and the doctor. I never told the biryani.
... 70% 40
Woman: Twelve years, I never raised my voice. He put it in the letter. "You never even shouted."
-> kerb

=== kerb ===
{ winning("follow"):
  Woman: There! He's ringing the bell! That was my bell!
- else:
  Woman: Too late. He's rung the bell. That was my bell.
}
... 2
Woman: That's my husband. He's tipping him. He's never tipped anybody! #shocked
... 1
~ gets_out("biryani-woman")
~ sound("one-slipper-and-one-bare-foot-running")
... 3
Woman: ADRIAN! That is MY BIRYANI! #outside #shout #hold
... 5
Woman: He thought I'd sent it. #outside
... 2
Woman: He's got two plates out. #outside #sad
... 3 #hold
* Are you going in?
  { winning("follow"):
    ~ tip(4, "following that bike")
  - else:
    ~ tip(2, "getting her there anyway")
  }
  Woman: Well. I've brought my own fork. #outside
* Shall I wait?
  { winning("follow"):
    ~ tip(6, "following that bike")
  - else:
    ~ tip(4, "getting her there anyway")
  }
  Woman: Give me till the naan. #outside
* ...
  { winning("follow"):
    ~ tip(4, "following that bike")
  - else:
    ~ tip(2, "getting her there anyway")
  }
  Woman: I'm only going in for the egg. #outside
- ~ leaves("one slipper, left")
-> END

=== on_hard_brake ===
Woman: Don't stop! He's not stopping! HE'S NOT STOPPING! #shout
-> DONE

=== on_bump ===
{ once:
  - Woman: He went over that as well. That'll be the raita.
  - Woman: It'll be all rice one side by now.
}
-> DONE

=== on_stuck ===
{ once:
  - Woman: He's going between them. That's not fair. He's THIN! #shout
  - Woman: He'll be sat at the lights with my poppadoms. I can hear them. #angry
}
-> DONE

=== lull ===
{ once:
  - Woman: I had a biscuit at eleven. That's all I've had. It was a Rich Tea.
  - Woman: There's a chutney, as well. In a little pot. All by itself. #sad
}
-> DONE
