# title: How we met
# about: Ruth loves telling people how she met Ruthie. Ruthie would love her to stop.
# passengers: ruth, first-ruth
# cast: Ruthie = ruth
# to: street, park
# when: jun, day
# weight: 3

// Two Ruths. On screen they are Ruth, who tells it, and Ruthie, who has not slept since February.

VAR ruthie_roses = false       // from for-ruth: true if you drove Ruthie round there with the roses, so you know

First Ruth: They're shutting Piccadilly for us, love! Go on, ask us how we met. #happy
{ ruthie_roses:
  Ruthie: Oh no. It's you. #whisper
}
* How did you meet?
  Ruthie: Work.
* Have I got a choice?
  First Ruth: No.
* ...
  Ruthie: See? Nobody wants to know.
- First Ruth: Valentine's night. My bell goes. It's her, shaking, with two dozen roses.
Ruthie: I was shaking. That bit's true.
First Ruth: "They were always yours," she says. Well, I was made up. #cry
* Two dozen. That's not cheap.
  Ruthie: I've no idea what they cost. #scared
* Was there a card?
  First Ruth: She'd lost it on the way. That's nerves.
* { ruthie_roses } Where'd you get them, then?
  Ruthie: You know where I— A shop. #scared
* ...
  Ruthie: I paid for them. #scared #hold
  First Ruth: Nobody said you didn't, queen.
- ... 60% 90
First Ruth: I'm telling it off the float. There's a microphone. There's a million people.
Ruthie: ... 4 #shocked
-> kerb

=== kerb ===
Ruthie: I nicked them. They came to my desk. I was giving them back. #scared
... 4
First Ruth: I know, queen. They were from my mum. She rang that night.   // "queen" is what Liverpool calls anybody it loves
Ruthie: Why didn't you say? #shocked
First Ruth: You'd already got your shoes off.
... 3
First Ruth: I told Mum they'd come with a woman.
First Ruth: "For ninety quid," she says, "so they should." #laugh
{ ruthie_roses:
  ~ tip(9, "not a word since February")
}
-> END

=== on_hard_brake ===
Ruthie: Is it the police? #scared
First Ruth: She's been like this since February.
-> DONE

=== lull ===
{ once:
  - First Ruth: She put a shelf up that night. She'd a spirit level on her.
    Ruthie: You never know.
  - First Ruth: I told the gas man that story. He had to sit down.
}
-> DONE

=== on_stuck ===
{ once:
  - First Ruth: Ooh, we've time for the long version. #happy
    Ruthie: There isn't a long version. #scared
  - Ruthie: Why have we stopped? Who is it? #scared
    First Ruth: It's a road, queen.
}
-> DONE
