# title: Visiting hours
# month: 1
# shift: night
# order: 1
# epilogue: yes
# time: 20:05
# minutes: 4
# pickup: chadwell-lodge
# dropoff: percy-circus
# passengers: laurie

VAR lodge_door = false
VAR walter_stays = true
VAR reet_room = ""
VAR hut_saved = true

~ sound("visitors-bell")
Laurie: Percy Circus, please. She's ringing the bell up there.
Laurie: Eight sharp. Visitors out. I was halfway through a biscuit.
... 4
{ lodge_door:
  Laurie: He's got his own front door on his room.
  Laurie: Had to go back to the flat for his key.
- else:
  Laurie: He's got a nice room. You can see who's coming up the hill.
}
... 5
{ walter_stays:
  Laurie: They've got three of them smoking behind that great plant.
- else:
  Laurie: They've got two of them smoking behind that great plant.
}
{ not hut_saved:
  Laurie: You tell them they're not taking that hut anywhere on Tuesday.
  Laurie: Where would I find you?
}
... 50%
Laurie: He's been introduced to me nineteen times.
... 3
Laurie: He's liked me every time.
-> arriving
=== arriving ===
Laurie: Just here, please.
-> kerb
=== kerb ===
{ reet_room == "the lodger's room":
  Laurie: There's a light on. Reet's in.
  Laurie: The home rang her this morning. They wanted to know if she was family.
  Laurie: She said she was the lodger.
  ... 3
  Laurie: They've put family.
}
Laurie: Tomorrow, then?
-> END
