# title: Before the starter
# about: She is going to finish with him tonight. She would have done it last Sunday, only he hurt his foot.
# passengers: starter-woman
# cast: Woman = starter-woman
# from: station
# to: dean-street
# when: feb, night
# once: yes
# weight: 3
# keeps: starter_told

// The other half is the-sock. If you have had him in, he is already in the window, limping on the foot you gave him.
// If you have not, he is still on his way, by cab. It may well be yours, and the chair will be there when he gets out.
// She has only ever seen it on the right. Nobody tells her what is in the sock unless the driver does.

VAR starter_told = "nobody"     // "before", "after" or "nothing": what you told her. "nobody" until you have met her
VAR sock_foot = "nobody"        // from the-sock: "left", "right" or "both", the one you told him to limp on. "nobody" until you have met him
VAR gave_up = false             // this ride only: she is walking the last bit, so she cannot see the window
VAR said_sock = false           // this ride only: you told her to ask him

Woman: If it was over, and you had to be told.
Woman: Would you want to know before the starter or after?
* Before.
  ~ starter_told = "before"
  Woman: They bring bread, though. He'd be sat there holding bread.
* After. Get your dinner.
  ~ starter_told = "after"
  Woman: He has the prawns. He does the voices. #sad
* ...
  ~ starter_told = "nothing"
  Woman: That's what he'll do. He'll go like that, and I'll order.
- Woman: I was going to do it last Sunday. Then he hurt his foot.
... 26% 30
Woman: You can't finish with somebody who's limping.
... 38% 25
Woman: I got him a cushion. I got him a cream. He was so pleased with the cream. #sad
... 50% 25
Woman: I told my mum on Tuesday. She's not speaking to me. She's rung him about the foot.
... 64% 30
Woman: I went to look at it, and he screamed. He won't take the sock off.
* { sock_foot != "nobody" } Ask him what's in his sock.
  ~ said_sock = true
  Woman: His foot. That's what's been holding me up.
* Is it a bad foot?
  Woman: It comes and goes. It's worse when I'm looking.
* You could do it by text.
  Woman: I tried. I put, "We need to talk." He sent me a picture of the foot.
* ...
  Woman: You're thinking, it's only a foot. That's what I thought, on the Sunday.
- -> kerb

=== kerb ===
{
- gave_up:
  Woman: He's texted. He's ordered for me.
  ... 3 #hold
  Woman: He's got it right, as well. #sad
- sock_foot == "left":
  Woman: He's in the window. He's getting up. He's limping, look.
  ... 2 #hold
  Woman: That's the other foot. #shocked
  ... 3 #hold
  Woman: Before the starter.
- sock_foot == "right":
  Woman: He's in the window. He's getting up. Oh, don't get up. #sad
  ... 2
  Woman: He's hopping round to do my chair.
  ... 3 #hold
  Woman: After the pudding.
- sock_foot == "both":
  Woman: He's in the window. He's getting up.
  ... 2
  Woman: It's spread. #shocked
  ... 3 #hold
  Woman: I'll do it in the spring.
- else:
  Woman: He's not here yet. He's had to get a cab. He can't put any weight on it. #sad
  ... 2
  -> the_chair
}
-> out

=== the_chair ===
{
- starter_told == "before":
  Woman: Before. Right. Before the bread.
  ... 3 #hold
  Woman: I'll just get him a chair to put it on.
- starter_told == "after":
  Woman: I'll get him a chair to put it on. And then after the prawns.
  ... 3 #hold
  Woman: He'll want a pudding. He always wants a pudding. #scared
- else:
  Woman: I'll get him a chair to put it on.
  ... 3 #hold
  Woman: You'd be lovely to finish with. I'd say it, and you'd just drive off.
}
-> out

=== out ===
~ gets_out("starter-woman")
{ said_sock:
  ... 3
  Woman: What do you mean, what's in his sock? #outside
}
-> END

=== on_hard_brake ===
Woman: No, that's fine. Take as long as you like.
-> DONE

=== on_stuck ===
{ once:
  - Woman: We could just sit here, couldn't we? They'd do the starters without us.
  - Woman: If they shut the kitchen, that's not my fault.
}
-> DONE

=== lull ===
{ once:
  - Woman: He always gives me the seat facing out. He looks at a wall.
  - Woman: I did a list of what's wrong with him, to be fair. It says "whistles".
  - Woman: He knows my mum's birthday. I don't know my mum's birthday.
}
-> DONE

=== on_late ===
Woman: They'll have given the table away. Would they have? #happy
-> DONE

=== gives_up ===
~ gave_up = true
Woman: I'll walk from here. I'll go the long way. I'll practise.
-> DONE
