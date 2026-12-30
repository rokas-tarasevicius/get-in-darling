# title: For Ruth
# about: Two dozen roses, a card with a name on it, and a woman who very nearly has that name.
# passengers: ruth
# cast: Ruthie = ruth
# to: street
# when: feb, night
# weight: 3
# keeps: ruthie_roses

// Ruth in Payroll gets roses from her mum. This year they went to Other Ruth's desk, and she kept them till six.
// Nobody but the driver ever sees the back of the card.

VAR ruthie_roses = false       // true if you drove Ruthie round there with the roses. You have seen the back of the card
VAR door_open = false          // this ride only: she has asked you to leave it open, to run back to

Ruthie: Two dozen roses. "For Ruth." They were on my desk, so they're mine.
* Who are they from?
  Ruthie: I've not looked on the back.
* Somebody loves you.
  Ruthie: Somebody loves Ruth. It's on the card. #smug
* ...
  Ruthie: I'm only saying. That's the law, with desks.
- ... 25% 40
Ruthie: There is another Ruth. In Payroll. ...No. She's Ruth. I'm Other Ruth. #hold
* So whose are the roses?
  Ruthie: I've had a lovely day. #sad
* They call you that?
  Ruthie: Eleven years. It's on my pass.
* ...
  Ruthie: I got her birthday cake once. ...I made a wish.
- ... 60% 75
Ruthie: She was crying in the loos. I passed a tissue under the door.
Ruthie: I said, "Men, Ruth." #whisper
-> kerb

=== kerb ===
Ruthie: This is hers. I'm going to ring the bell and run. I'm forty-six. #scared
* Just tell her the truth.
  Ruthie: I've told you. That's me done.
* I'll wait here.
  ~ door_open = true
  Ruthie: Leave the door open.
* ...
  ~ door_open = true
  Ruthie: You're right. I couldn't run for a bus. Leave the door open.
- ~ gets_out("ruth")
~ sound("a-doorbell")
... 3
First Ruth: Other Ruth? #outside #shocked
Ruthie: They're yours. They were always yours. #outside
... 3
First Ruth: They've been on your desk all day. You were working up to it. #outside #cry
First Ruth: Oh, Other Ruth. #outside #cry
... 3
Ruthie: It's Ruthie. #outside
{ door_open:
  ... 3
  Ruthie: You can shut the door, driver. #outside #happy
  ~ sound("cab-door-shuts")
}
~ ruthie_roses = true
~ leaves("a florist's card. On the back: love, Mum")
-> END

=== on_hard_brake ===
Ruthie: Mind my roses! ...Mind the roses. #scared
-> DONE

=== lull ===
{ shuffle once:
  - Ruthie: I moved my monitor, so people could see them from the lift.
  - Ruthie: The post room rang up and said, "Who's died?"
  - Ruthie: I took them round Postman's Park at lunch. Three people smiled at me.
}
-> DONE

=== on_stuck ===
{ once:
  - Ruthie: Somebody's looking in. They think they're mine. #happy #whisper
  - Ruthie: We could just stop here. We could just not go. #scared
}
-> DONE
