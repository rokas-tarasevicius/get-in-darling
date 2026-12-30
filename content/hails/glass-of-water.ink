# title: A glass of water
# about: Pearl is vouching for a young man at his interview. She will not tell a lie to do it.
# passengers: pearl
# to: street, shop
# when: day, rush
# keeps: pearl_young_man

VAR pearl_young_man = false     // you drove her to vouch for him. He got the job
VAR code = false                // this ride only: she has explained how a reference works

// Every word she says about him is true, and is what she noticed that night. Do not play it as a wink.
// What she thinks of the driving goes on the receipt, in the same language.

Pearl: I'm a young man's reference. I've told him I won't lie.
* Is he any good?
  Pearl: He's very good. That's been the trouble.
* What's wrong with him?
  Pearl: How far is it?
* ...
  Pearl: The last one they rang just coughed.
- Pearl: Thirty-one years in a Peckham school office. You learn how to put things.
{ shuffle:
  - Pearl: "Lively" is the fire brigade. "Popular" is cigarettes.
  - Pearl: "Imaginative" is four dead grandmothers. "Independent", we've not seen him since Easter.
}
~ code = true
* What would you put for me?
  Pearl: "Gets there in the end."
* Mine said "easily distracted".
  Pearl: Eyes on the road, love.
* ...
  Pearl: "A good listener." That's asleep.
- ... 50%
Pearl: So far I've got "quiet", "light on his feet", "happy to work nights".
* What's the job?
  Pearl: Locksmith. He's self-taught.
* Known him long?
  Pearl: Not socially.
* ...
  Pearl: And marvellous with dogs. Mine never made a sound.
- -> kerb

=== kerb ===
~ pearl_young_man = true
{
- smooth():
  ~ tip(6, "a pleasure to have in the class")
- late():
  ~ tip(3, "gets there in the end")
- else:
  ~ tip(2, "lively")
}
Pearl: There he is, in my husband's tie. He asked, this time.
... 2
Pearl: I'd come down for a glass of water.
... 2
* You ring the police?
  Pearl: I rang his mother.
* [Lock the doors.]
  Pearl: That won't help, love. He's very good.
* ...
  Pearl: He was shaking. I made him an egg.
- Pearl: Look at him. Hands in his pockets.
... 2
Pearl: His own. #happy
-> END

=== on_hard_brake ===
{ code: Pearl: "Decisive." }
-> DONE

=== lull ===
{ code: Pearl: "Adventurous" is the roof. "Very adventurous" is somebody else's roof. }
-> DONE

=== on_stuck ===
{ code:
  { once:
    - Pearl: "Never one to rush." That's a sick note every Monday.
  }
- else:
  { once:
    - Pearl: They like you to be early. I've told him to look as if he isn't.
  }
}
-> DONE
