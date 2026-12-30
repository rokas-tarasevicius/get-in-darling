# title: Claydon House
# about: He wants taking home to the Heygate. They pulled it down. He is still paying the rent.
# passengers: claydon-man
# cast: Man = claydon-man
# to: heygate-street
# when: late, jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec
# keeps: claydon_knows, claydon_met

// Drunk as a lord, and with a lord's manners. He is not confused. He has not been up there since the lift broke, and he does not open his post.
// The fella who collects is Julian. Nobody says so. From November he is in a white beard.

VAR claydon_met = false      // you have taken him home once
VAR claydon_knows = false    // you told him it was gone. Otherwise he thinks they have done it up, or that it is behind something

{ claydon_met:
  -> the_post
- else:
  -> the_lift
}

=== the_lift ===
Man: Claydon House, driver. The Heygate. #drunk
* They knocked that down years ago.
  Man: No, no. That's the lift you're thinking of. #drunk
* Whereabouts on the Heygate?
  Man: Ninth floor. You can drop me at the bottom. #drunk
* ...
  Man: I know. It's had a very unkind press. #drunk
- ... 20% 20
Man: I've been stopping at my sister's. It's only till they mend the lift. #drunk
{ shuffle:
  - Man: You can see St Paul's from my toilet. You have to leave three doors open. I do. #drunk
  - Man: All the neighbours have moved out. More fool them. I've got the whole landing. #drunk
  - Man: Number twenty-three took their front door with them. I thought, that's a bit final. #drunk
}
... 48% 40
* You still pay rent on it?
  Man: Every Friday. I've never missed. #drunk
* What's in the envelope?
  Man: That's the rent. The other one's a kebab. I've mixed them up before. #drunk
* ...
  Man: You're looking at the envelope. That's the rent. Never missed. #drunk
- ... 72% 40
Man: Lovely fella comes round the pub for it. "Hello, you," he says. He cried about my knees. #drunk
{ month() >= 11:
  Man: He's grown a beard for the winter. Great big white one. #drunk
}
-> kerb

=== the_post ===
{ claydon_knows:
  Man: Where the Heygate was, driver. I've started opening my post. #drunk
- else:
  Man: The Heygate, driver. I've started opening my post. #drunk
}
* How's that going?
  Man: I'm up to 2010. It doesn't look good. #drunk
* All of it?
  Man: From the beginning. You've got to do it in order. I'm up to 2010. #drunk
* ...
  Man: There's a carrier bag of it. I'm up to 2010. #drunk
- ... 25% 25
{ claydon_knows:
  Man: That fella came round for the rent on Friday. I gave him the kebab. #drunk
- else:
  Man: They're very worried about the lift. They don't say so. It's between the lines. #drunk
}
... 62% 50
Man: They offered me a two-bed in Sidcup. With a garden. #drunk
... 2
Man: I had to let them know by the fourteenth of March. #drunk
* What year?
  Man: It just says March. #drunk
* Did you let them know?
  Man: This morning. First class. #drunk
* ...
  Man: I know. I've put a stamp on it. #drunk
- ... 2
Man: I've said yes, please. #drunk
-> kerb

=== kerb ===
{ the_post:
  -> the_ending
- else:
  -> the_gymnasium
}

=== the_gymnasium ===
Man: You've gone wrong, driver. That's a gymnasium. #drunk
* This is it. They knocked it down.
  ~ claydon_knows = true
  ... 4 #shocked
  Man: What, all of it?
  ... 3
  Man: Then who've I been paying?
  ... 4 #hold
  Man: I've been giving him extra for the lift.
* This is it. They've done it up.
  ... 3
  Man: Have they? About time. I've been on at them about them windows. #drunk
  ... 3
  Man: They've mended the lift! #happy #drunk
  ... 3
  Man: I'll give him a bit extra Friday. #drunk
* ... #10s
  Man: No, it's there. It's just behind it. Somebody's left a gymnasium in front of it. #drunk
  ~ gets_out("claydon-man")
  ... 5
  Man: It's a very big gymnasium, driver! #outside #shout #drunk
- ~ claydon_met = true
~ leaves("half a kebab, in an envelope marked Rent")
-> END

=== the_ending ===
{ claydon_knows:
  Man: They still keep saying they'll mend the lift. #drunk
  ... 3
  Man: Don't tell me how it ends, driver. It's a gymnasium. #drunk
- else:
  Man: There's one here with red writing on. 2011. #drunk
  ... 3
  Man: Don't tell me how it ends. #drunk
}
~ leaves("a letter from Southwark Council, opened very carefully")
-> END

=== on_hard_brake ===
{ once:
  - Man: Ground floor. Doors opening. #drunk
  - Man: That's how the lift went. #drunk
}
-> DONE

=== lull ===
{ the_lift:
  { once:
    - Man: I had a party once, for my fortieth. Four floors came, to complain. Best night I ever had. #drunk
  }
}
-> DONE

=== on_stuck ===
{ once:
  - Man: It'll be the lift. #drunk
  - Man: You press it once, and you wait. It knows if you press it twice. #drunk
}
-> DONE
