# title: Ten past eleven
# about: The second of January. Laurie has been told to go home, and somebody is going to telephone him there.
# month: 1
# shift: night
# order: 1
# epilogue: yes
# time: 20:05
# passengers: laurie
# cast: Man = suitcase-man
# pickup: chadwell-lodge
# dropoff: percy-circus
# minutes: 4

// Arthur moved in this morning, and it was his birthday. Laurie tells it as gossip. He is all right. He has something to look forward to.
// Nothing has been put right. Ten past eleven is when a man used to telephone, on Mondays, to complain.
// In October a girl at a hospital asked him what relation he was, and he said lodger, and it just came out. It is the same question here.
// On the night he asked you who has got the run now. Whoever you said, this is what has become of it.
// Joy is Reet's mum, who drove them. There were nineteen names on that list, and hers was not one of either grandmother's.
// The man with the suitcase has been trying to get a cab since September.

VAR lodge_door = false           // their own front door is on his room
VAR walter_stays = true          // three behind the plant, or two
VAR merle_barred = false         // she has barred you
VAR hut_saved = true             // or there is a lorry coming for it on Tuesday
VAR reet_room = "terry's box room"   // or "crystal's sofa", or "the lodger's room"
VAR arthur_has = "never quite"   // how long he had, on the night
VAR run_kept_by = "nobody"       // from last-page: who has got the run. "nobody" is you

~ sound("last-orders-bell")
Merle: Time, gentlemen, please! Haven't you got homes to go to? #outside #shout
{ merle_barred: Merle: Not you, driver. You're barred! #outside #shout }
~ sound("cab-door-shuts")
Laurie: That's me told. Percy Circus, please.
* You all right?
  Laurie: I've been thrown out of a pub that isn't there. I'm marvellous.
* How's he settling in?
* ...
- Laurie: He likes the corridor. It goes through, he says.
... 8
Laurie: There was a cake, for his birthday. He sang, and then he asked who it was for.
... 3
Laurie: Eighty candles. He wanted to see the fire certificate.
... 26%
Laurie: He's got three of them on fifty-sixes already.
... 2
Laurie: Norman had to call the way to the lavatory. "Leave on left the day room."
... 3
Laurie: He was put back.
... 45%
{ lodge_door:
  Laurie: They've hung our own front door on his room. He got his key out.
  ... 1
  Laurie: "After you," he said. #hold
- else:
  Laurie: I told him it was an hotel. He's put his shoes out in the passage, for the night porter.
  ... 2
  Laurie: So I did them. #hold
}
... 6
{ walter_stays:
  Laurie: There's three of them smoke behind a plant. He's told them they can be seen from the road.
- else:
  Laurie: There's two of them smoke behind a plant. He's told them they can be seen from the road.
}
{ not hut_saved:
  ... 4
  Laurie: And it's Tuesday they come for your hut. Gerald's lying down in front of the lorry. In the ermine.
}
... 4
{
- run_kept_by == "yusuf":
  Laurie: Yusuf calls that run to the baby. It's all she'll go off to.
  ... 1
  Laurie: He's never got her past Queen Square.
  ... 2
  Laurie: And she's got a name. Joy. Neither grandmother's speaking.
- run_kept_by == "imogen":
  Laurie: Imogen rang. Her lights all went green last night, one after another, right round that run.
  ... 1
  Laurie: All but the one by the shop. I said, give it time.
- else:
  Laurie: He was patting his pockets at breakfast. He'd lost a run, he said.
  ... 1
  Laurie: I said, "The driver's got it." He had his egg.
}
{ run_kept_by != "yusuf":
  ... 3
  Laurie: And they've named Yusuf's baby. Joy. Neither grandmother's speaking.
}
... 66%
Laurie: I took him some soup. I'd left the pepper out.
... 3
Laurie: He said it wanted something.
... 8
Laurie: He's met me four times today.
... 5
Laurie: He's liked me every time.
... 4
{ reet_room == "the lodger's room":
  Laurie: The home rang up, to see who was at this number. It was Reet that got it.
  Laurie: "Are you family?" they said. She said, "I'm the lodger."
  Laurie: They've put "family".
- else:
  Laurie: The home rang up, to see who was at this number. What relation was I, they said.
  ... 2
  Laurie: I said husband. It just came out.
}
-> arriving

=== arriving ===
{ reet_room == "the lodger's room": Laurie: There's a light on. That's her. She's in his chair. | Laurie: I've left a light on. I don't like coming in to nobody. }
-> kerb

=== kerb ===
Laurie: Is that clock right? Only I've to be in by ten past eleven.
* You've got hours yet.
  Laurie: I want to do my face.
* What's at ten past eleven?
* ...
- Laurie: He's got a telephone in there, by the bed.
{ arthur_has == "never quite":
  Laurie: And there's somebody on his card that he's to ring. He wouldn't tell me who.
- else:
  Laurie: There's somebody he wants to ring, he says. He wouldn't tell me who.
}
... 4
* What about?
  Laurie: It'll be a complaint.
* ...
- ... 2
Laurie: I'll have to sound surprised. #happy
~ gets_out("laurie")
~ sound("cab-door-shuts")
~ sound("a-bad-knee-taking-the-steps-two-at-a-time")
... 8
Man: Taxi! #outside #shout
... 4
Man: You've stopped. #outside #shocked
* Where to?
* [Take the suitcase.]
* ...
- ... 3
Man: I don't know. I never thought I'd get this far. #outside
-> END

// ---- When the drive butts in. Not much could spoil it.

=== on_hard_brake ===
{ aboard("laurie"):
  { once:
    - Laurie: There's no rush. Well. There is a bit.
  }
}
-> DONE

=== on_bump ===
{ aboard("laurie"):
  { once:
    - Laurie: That'll be the hole coming back.
  }
}
-> DONE

=== on_savoy ===
{ aboard("laurie"):
  { once:
    - Laurie: Not tonight, driver. I've somebody ringing.
  }
}
-> DONE

=== on_lost ===
{ aboard("laurie"):
  { once:
    - Laurie: Go back to the last street you were sure of. That's what he says.
  }
}
-> DONE

=== on_red_light ===
{ aboard("laurie"):
  { once:
    - Laurie: You don't have to do that any more. There's only the one of me.
  }
}
-> DONE

=== resume ===
{ once:
  - Laurie: Where was I? The day room.
}
-> DONE

=== lull ===
{ aboard("laurie"):
  { once:
    - Laurie: They've a piano. It wants tuning. I know a man.
    - Laurie: He's timed the stairs. They're very good stairs, he says. They could do with a sign.
  }
}
-> DONE

=== gives_up ===
{ aboard("laurie"): Laurie: I'll walk it, dear. I've got to be somewhere. }
-> DONE
