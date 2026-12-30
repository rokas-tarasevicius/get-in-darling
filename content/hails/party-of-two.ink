# title: Party of two
# about: Toby is putting back something he borrowed on his first night in London.
# passengers: toby
# to: street
# when: night, late
# keeps: toby_shirt

VAR toby_shirt = false     // true while he has your shirt: lent in smart-casual, returned in party-of-two
VAR scout_ran = false      // from going-steady

Toby: Two, please. I've done his belt up.
* That's a traffic cone.
  Toby: He is, yes. He's not mine.
* Cones go in the middle.
  Toby: Thank you. He's terrible on corners.
* ...
  Toby: I know he's a traffic cone. I'd just never forgive myself.
- ... 15%
Toby: I took him on my first night in London. I'd had two ciders.
Toby: I go home on Sunday. You put things back where you found them.
* Anywhere would do, mate.
  Toby: He's not from anywhere. He's from a particular hole.
* What's he called?
  Toby: We never named him. You learn that, on a farm.
* ...
  Toby: He's been no trouble.
- ... 45%
{ shuffle:
  - Toby: He's climbed the Monument. Three hundred and eleven steps. He got the certificate.
  - Toby: I rang the council. They said, "Keep it." They were being brave.
  - Toby: Mum sends us one Christmas card. It says, "To you both."
}
... 75%
Toby: It's been three years. It'll be flats. He won't know anybody.
-> kerb

=== kerb ===
Toby: Oh.
... 2
Toby: It's the same hole.
* They don't like to rush it.
  Toby: I've done a whole degree! #shocked
* You sure that's the one?
  Toby: I fell in it. That's how we met.
* ...
  Toby: It's not even any deeper.
- ... 2
Toby: There's a gap in the cones, look.
... 2
Toby: They've kept his place. #cry
~ tip(4, "he paid for two")
{ toby_shirt:
  ~ toby_shirt = false
  ~ leaves("your shirt, washed and ironed")
}
-> END

=== on_hard_brake ===
Toby: He didn't even flinch. He's had buses come at him.
-> DONE

=== lull ===
{ once:
  - { toby_shirt: Toby: I've got your shirt here, too. Mum's ironed it. }
  - { scout_ran: Toby: My girlfriend's coming down as well. Cockfosters doesn't know about Devon. }
}
-> DONE

=== on_stuck ===
{ once:
  - Toby: He's very good at this. You could leave him for days.
  - Toby: We could put him out behind us. He'd love that.
}
-> DONE
