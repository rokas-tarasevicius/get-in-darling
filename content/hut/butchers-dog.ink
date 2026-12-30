# title: Butcher's dog
# about: Terry has been passed as fit, and nobody believes him. Then his daughter asks Reet to sit down.
# passengers: terry, reet, yusuf, shelley
# doing: Waving a certificate
# months: jul
# order: 2

// Shelley is talking about the cab. She always talks about it like that. Reet thinks she is talking about her dad, and nobody ever puts her right.
// Shelley is outside the hatch, and as kind as a consultant from start to finish. Never let her sound as if she is joking.
// The two buttons are real, they are under your dashboard, and every word she says about them is exact.
// The red one gets you off the ground, and in August you need it. The brass one is for the last minute of the year. Nobody knows that, and she does not hint.
// The parking tickets are what Mr Prewitt saw, in 1984. It comes out in November. She has no idea they matter.

VAR terry_letter = "put back"     // from door-pocket. "terry" means he knows what they think, and is making the most of it

Terry: "Fit as a butcher's dog." He's signed it. Look.
~ sound("three-people-hugging-one-man")
... 1
Terry: What's that for? Get off! It's only my medical!
Yusuf: We're very proud of you, Mr Noakes. #sad
Terry: What of? I'm well! It says so!
Reet: You're ever so brave. #cry
{ terry_letter == "terry":
  Terry: I'd like that framed, Reet. For after. #sad
- else:
  Terry: I don't know what a man's got to do in here to be left alone. #scared
}
Terry: My Shelley's outside. It's only about the suspension. Don't let her upset you.
~ sound("the-hut-door")
... 1
{ not day_shift():
  Shelley: I know it's four in the morning. I didn't like to leave it. #outside
}
Shelley: Is he out of the way? #outside
Reet: He's gone, love.
Shelley: I'd like you to sit down. #outside
... 2
Shelley: I've had a look underneath. It isn't good. #outside
Reet: You've looked? #shocked
Shelley: I had the poor old thing up on the ramp for two hours. #outside
Reet: What, by yourself? #whisper
Shelley: I've got the tools. #outside
Shelley: It's the back end. It's all that sitting about. #outside
Reet: I've told him! I've told him to walk!
Shelley: And now there's a knocking. On left-hand bends. #outside
Yusuf: I think she might mean the—
Reet: Not now, Yusuf.
Reet: Can't you open him up? #whisper
Shelley: I could. I don't think it'd be kind. #outside
... 2
Reet: How long? #whisper
Shelley: Christmas. If nobody does anything silly on a speed hump. #outside
~ sound("a-nose-being-blown-on-a-tea-towel")
... 1
Shelley: I've made everything comfortable. And I've put in two buttons. #outside
Reet: Two buttons. #whisper
Shelley: The red one's for leaving the ground. #outside
... 3
Reet: Oh, God. #cry
Shelley: The brass one's for being heard. That's sealed. It's got one go in it. #outside
Reet: One go. #cry
Shelley: Don't waste it on a van. #outside
... 1
Shelley: They're in yours, driver. Under the dashboard. It's a present from my dad. He hasn't been told. #outside
Reet: She's rambling. It's the shock, poor girl. #whisper
* What does the red one do?
  Shelley: It's not for you. #outside
* In my cab?
  Shelley: We found some room. It's got a flap on it. It's not for you. #outside
* ...
  Shelley: People often go quiet. It's got a flap on it. It's not for you. #outside
- ... 1
Shelley: That's what they told me. I had one over my bed, in Great Ormond Street. I was five. #outside
* Did you press it?
  Shelley: Every night. #outside
* ...
  Shelley: I pressed it every night. #outside
- ... 2
Shelley: Dad'd be up four flights before I'd let go of it. He'd left the cab in the road with the door open. #outside
Shelley: He got a hundred and four parking tickets. He says he's appealing. #outside
... 4
~ sound("the-hut-door")
... 1
Terry: She's told you, then.
Reet: She has, darling. #cry
Terry: I've known since Tuesday. I can hear it when I sit down.
-> END
