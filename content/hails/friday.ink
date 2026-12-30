# title: Friday
# about: New Year's Eve is a Friday, so Jean has come with the rent. The road is shut to everybody but residents.
# passengers: coins
# cast: Jean = coins, Sergeant = shaftesbury-sergeant
# from: waterloo
# to: belvedere-road
# when: dec
# once: yes
# weight: 4

// The rent book is real, the address is real, and the road is shut to everybody who does not live there. She does.
// The sergeant knows exactly what he is looking at. He never says so, and nor does his voice.
// He is the one who says no to everybody on Shaftesbury Avenue later on. This is the only time today he has not had to.

VAR jean_rent = "still owed"       // from the-right-money: "paid", "every friday" or "still owed"

~ sound("coat-clinks")
Jean: It's Friday.
* It's New Year's Eve, love.
  Jean: That's what the man at Morden said. I said, that as well.
* Nothing's running. How'd you get here?
  Jean: Underneath.
* ...
  Jean: Belvedere Road. You know where. It hasn't moved.
- ... 2
Jean: Essential travel only, they said. I said, it's the rent.
~ sound("small-scissors")
... 25%
Jean: I've done the other side of the coat. Mum had the rent book in it.
Jean: It stops in March 1949. They put the pen away.
{
- jean_rent == "every friday":
  Jean: Then it's you, seven weeks running. I can't read one of them.
- jean_rent == "paid":
  Jean: I've written you in, for November.
- else:
  Jean: I've ruled a new line.
}
... 75% 75
Jean: I like it in the snow. You can't see what's missing.
-> kerb

=== kerb ===
Sergeant: No, madam. It's residents only. #outside
Jean: Yes.
... 2 #hold
Sergeant: Have you got anything with your address on? #outside
~ sound("a-very-old-rent-book")
... 2
Sergeant: "Nine, Tenison Street. London County Council." Is this paid up? #outside
~ sound("heavy-coins")
Jean: Twelve and six.
* [Look for a pen.]
  Sergeant: Here. Have mine. #outside
* She's good for it, Sergeant.
  Sergeant: I don't doubt it. It wants signing, though. Here. #outside
* ...
  Sergeant: It wants signing, driver. You can borrow my pen. #outside
- ~ sound("pen-on-paper")
... 2
Sergeant: And how many of you at the address? #outside
... 2
Jean: Only me, now.
... 4 #hold
~ sound("a-barrier-being-dragged-through-snow")
~ gets_out("coins")
... 2
Jean: Wipe your feet. #outside
~ sound("a-sergeant-wiping-his-boots-in-the-snow")
... 3
-> END

=== on_bump ===
~ sound("coat-clinks")
{ once:
  - Jean: That's the February ones. They're loose.
}
-> DONE

=== on_hard_brake ===
Jean: That was my button.
-> DONE

=== lull ===
Jean: The paella man won't be in, in this. We'll have the kitchen to ourselves.
-> DONE

=== on_stuck ===
{ once:
  - Jean: He never minded if you were late. He minded if you hid.
  - Jean: I've got it all in here. It won't go off.
}
-> DONE
