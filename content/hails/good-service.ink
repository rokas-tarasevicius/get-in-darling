# title: A good service
# about: At the end of a first date, Lil has made an announcement.
# passengers: lil
# to: street
# from: restaurant, pub
# when: night

VAR lil_dom = false        // from hands-free

Lil: Drive away, please. Is he still stood there?
* He's waving.
  Lil: Don't wave back! They run if you wave. #shocked
* He's stood well back.
  Lil: Yeah. He would be. #tired
* ...
  Lil: Go, go. If you hesitate, they run.
- ... 12%
-> the_voice

=== the_voice ===
Lil: He went to kiss me, and I did the voice.
* What voice?
  Lil: "Stand clear of the doors, please." That voice.
* It can't have been that bad.
  Lil: I said, "Stand clear of the doors, please." To his mouth.
* ...
  Lil: "Stand clear of the doors, please." He had his eyes shut.
- ... 4
Lil: I do last trains at Goodge Street. It just comes out.
... 45%
{ shuffle:
  - Lil: He took my hand. I said, "Please keep your belongings with you."
  - Lil: At my uncle's funeral, I told them all to move right down inside.
  - Lil: I got stuck in a lift once. "Please use all available doors."
}
... 75%
Lil: Six years, and nobody listens. I've had a harp in those doors. #hold
-> kerb

=== kerb ===
Lil: "Stand clear of the doors." Who the fuck says that? #clean "Stand clear of the doors." Who on earth says that?
* And did he?
  ~ tip(4, "asking the right question")
  Lil: Did he what?
  ... 2
  Lil: He did. One big step. Right back.
* ...
  Lil: He did it, though. One big step. Right back.
- ... 3
Lil: Nobody's ever stood clear. #happy
-> END

// ---- Once the voice is out, everything the cab does sets it off again.

=== on_stuck ===
{ the_voice: Lil: "We are being held here to regulate the service." Sorry. Sorry. }
-> DONE

=== on_hard_brake ===
{ the_voice: Lil: "Please hold on while the bus is moving." I don't even do buses! }
-> DONE

=== on_smooth ===
{ the_voice: Lil: "There is a good service on all lines." I meant that one. }
-> DONE

=== lull ===
{ the_voice:
  { once:
    - { lil_dom:
        Lil: My ex never texts. His cab driver does. He's very supportive.
      - else:
        Lil: First one in a year. I'd ironed my jeans.
      }
  }
}
-> DONE
