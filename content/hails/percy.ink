# title: Percy
# about: Tunde tried to hand in a man two thousand years old. The museum has said no to one of them.
# passengers: tunde
# from: bridge
# to: street
# when: nov
# once: yes
# weight: 3
# keeps: jubilee_found

// Thursday is a job interview. He gets the job in December, on the radio. Nobody here says so, and he has no idea.
// The mug went into the river at Temple Stairs at midnight on New Year's Eve 1979. He has no idea about that either.

VAR jubilee_found = false      // true once a Silver Jubilee mug off the foreshore is in your cab

Tunde: Sorry about the mud. This is Percy. He's Iron Age.
* Is that a skull?
  Tunde: Yeah, but don't say it like that. He's sat here.
* He'll want a seat belt.
  Tunde: He's done two thousand years in the Thames. He can do a taxi.
* ...
  Tunde: People do go quiet. He's all right with quiet.
- ... 2
Tunde: If it's a head you ring the police. They sent the one who did me for the moped.
Tunde: I said, he's two thousand years old. He goes, "And where were you?"
... 30%
-> the_museum

=== the_museum ===
Tunde: So I took him up the museum. They've got twenty thousand of him.
Tunde: She goes, "Could you put him back?"
* That's a bit harsh.
  Tunde: I had my hands over his ears. Where they'd go.
* Twenty thousand heads?
  Tunde: There's a lady knows them all. She's got a lanyard. #happy
* ...
  Tunde: He can't go back till low water. So he's having an evening out.
- ... 2
Tunde: See that hole in his jaw? I said, that's an abscess. I've had one. You'd have killed someone.
... 60%
Tunde: She went a bit funny. Wrote my name down. I've got to go in Thursday, in a tie. #scared
* That sounds good to me.
  Tunde: That's what my solicitor said last time.
* What've you done?
  Tunde: That's what I said! She goes, "Quite a lot, by the sound of it."
* ...
  Tunde: Yeah. My mum did that face.
- Tunde: Last time I got told to wear a tie, I got eighty hours.
-> kerb

=== kerb ===
Tunde: This is my solicitor's. He's lending me the tie. It's the same tie.
~ sound("two-very-muddy-pockets-being-turned-out")
... 2
Tunde: I've got four quid and a Tudor pin. D'you want a mug?
* Whose is it?
  Tunde: Dunno. It was by Temple Stairs, right way up. Like they'd be back in a minute.
* I've got a mug.
  Tunde: Not a Jubilee. Nineteen seventy-seven. There's hardly a chip on it.
* ...
  Tunde: It's a good one. It's only been in since the seventies. It's basically new.
- ~ jubilee_found = true
~ leaves("a Silver Jubilee mug, 1977, rinsed in the Thames")
~ mess(2)
... 3
Tunde: Thursday, though. How do I plead? #scared
-> END

=== on_hard_brake ===
Tunde: Percy! ...Got him. It's all right. He's had worse.
-> DONE

=== on_bump ===
Tunde: That was a tooth. ...No. That was mine. #shocked
-> DONE

=== on_near_st_pauls ===
Tunde: That's new, Percy.
-> DONE

=== lull ===
{ shuffle once:
  - Tunde: I don't know he's a Percy. He just didn't look like a Keith.
  - Tunde: He'd have had a mum. She'd have been on at him for weeks about them teeth.
}
-> DONE

=== on_stuck ===
{ once:
  - Tunde: He's not bothered. He's waited longer than this.
  - Tunde: Not next to a copper, though, yeah? It takes ages to explain.
}
-> DONE
