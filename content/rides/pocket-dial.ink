# title: Pocket dial
# about: Crystal needs a steady cab and one quiet minute, and her dad has sat on his phone again.
# month: 3
# shift: night
# order: 1
# time: 22:25
# passengers: crystal
# cast: Dad = crystal-dad
# pickup: wellington-street
# dropoff: lower-marsh
# via: waterloo-bridge
# weather: rain
# minutes: 5
# goal: smooth 0.6 She has a brush in her eye
# goal: arrive-by 35 On stage at eleven
# keeps: crystal_goodnight, crystal_glazing

VAR crystal_goodnight = "nobody said"   // "told", "kettle" or "nobody said": what the driver let her know her dad said
VAR crystal_glazing = false             // true if she tried to sell her own father double glazing

Crystal: Lower Marsh, darling. And drive like there's a baby in the boot.
* Is there a baby in the boot?
  Crystal: There's a wig in a bread bin. Same rules. #smug
* Big night?
  Crystal: Third show. The first one was a christening. Don't ask. #tired
* ...
  Crystal: Ooh, a quiet one. I was brought up by one of those.
- -> eyeliner

=== eyeliner ===
Crystal: Right. Liquid eyeliner, moving vehicle. Pray for us both.
... 6
{
- rough():
  Crystal: That's my ear. You've had me draw on my ear. #shout
- else:
  Crystal: Left eye, done. Look at that. You could cut glass with it. #happy
}
... 8
-> the_phone

=== the_phone ===
~ sound_on("phone-buzzing")
... 2
Crystal: Oh, here he is. I've got him down as "Dad Do Not Answer". #tired
* You get that, I don't mind.
  Crystal: No, it's not him, love. It's his back pocket.
* Bit late for him, isn't it?
  Crystal: He doesn't know he's ringing. He's sat on it.
* ... #6s
  Crystal: Don't worry, he's not ringing me. He's sat on it.
- Crystal: Nine years we've not spoken. But his arse keeps in touch. #laugh #clean Nine years we've not spoken. But his backside keeps in touch.
Crystal: I'm still in his favourites, as Chris. My sister says he can't work out how to delete me.
Crystal: Shush now. I'm putting him on speaker. #whisper
~ sound_off("phone-buzzing")
-> speaker

=== speaker ===
... 2
Dad: Shift over, Duchess. That's my side. #phone
Crystal: That's the dog. Couldn't look at me in a frock. Then he goes and gets a Duchess. #whisper
~ sound("humming-a-show-tune-down-the-phone")
... 6
Crystal: That's my closing number. #shocked #whisper
Crystal: He's never seen me close. He's never even seen me open. #whisper
* Go on. Say something to him.
  ~ crystal_glazing = true
  Crystal: Good evening, sir. Have you ever considered double glazing? #scared
  Dad: We've got it, thank you, love. #phone
  Crystal: He's always lovely to the double glazing. #sad #whisper
* Don't say anything. Just listen.
  Crystal: That's all I ever do. #whisper
  ... 6
* ... #10s
  Crystal: No, you're right. What would I say? #sad #whisper
- ~ sound("kettle-down-the-phone")
... 4
Crystal: That's the kettle. He has it like tar. #whisper
Crystal: He never hangs up. He thinks it does it by itself. #whisper
Crystal: I did a whole show last month with him still on. He was in the bread bin. #laugh
-> the_bridge

=== the_bridge ===
{ time_for(8):
  Crystal: I was going to be a roofer, you know. Like him. I've got the calves for it.
}
... near waterloo-bridge
{
- near("waterloo-bridge"):
  Crystal: Best view in London, this. I only ever see it with one eye shut.
- been_past("waterloo-bridge"):
  Crystal: That was my bridge, back there. Best view in London. I was looking at my own eyelid.
- else:
  Crystal: You've missed my bridge. Best view in London, and for once I had an eye free.
}
... 12
{ time_for(30): -> his_dinner }
-> right_eye

// ---- From the bridge to the bins is two minutes of road, and he is still on.
// He is talking to the dog. She knows he is, and she answers him, and she does her coat up. June is when we find out who he was talking to.

=== his_dinner ===
Dad: You've not touched your dinner. #phone #hold
Crystal: I've not had time. #whisper #hold
... 2 #hold
Crystal: He means the dog. #whisper
{ time_for(28): -> the_loft }
-> right_eye

=== the_loft ===
... 16
~ sound("a-loft-ladder-down-the-phone")
... 3
Dad: Dry as a bone. #phone
... 1
Crystal: He goes up every time it rains. He did that roof himself. #whisper
Crystal: He stands up there and listens to it not leaking. #whisper
{ time_for(22): -> her_coat }
-> right_eye

=== her_coat ===
... 16
Dad: You're not going out in that without your coat on. #phone #hold
... 1 #hold
~ sound("an-enormous-fur-coat-being-done-up")
... 3 #hold
Crystal: I was cold. #whisper
-> right_eye

=== right_eye ===
... 3
Crystal: Right eye. Hold her steady.
-> arriving

=== arriving ===
Crystal: Just past the bins, darling. That's the stage door. It's also the bins.
{ late(): Crystal: I was on two minutes ago. They'll be clapping the landlord. #laugh }
-> kerb

=== kerb ===
{ smooth():
  Crystal: Two matching eyes. First time since the Jubilee. #happy
  ~ tip(8, "two matching eyes")
- else:
  Crystal: One eye's Cleopatra and the other one's been in a fight. #laugh
  ~ tip(2, "one good eye")
}
Crystal: Mind my phone a sec while I get the bread bin out.
~ gets_out("crystal")
~ sound("cab-door-shuts")
... 4                                   // just you and him
{ crystal_glazing: Dad: Double glazing. #phone #laugh }
Dad: Night, Chris. #phone
~ sound("phone-hangs-up")
... 3
Crystal: Did he say anything? #outside
* He said, "Night, Chris."
  ~ crystal_goodnight = "told"
  Crystal: He'll have meant the dog. #outside
  ... 4
  Crystal: The dog's called Duchess. #outside #whisper
* Just the kettle.
  ~ crystal_goodnight = "kettle"
  Crystal: Yeah. That's all it ever is. #outside #sad
* ... #12s
  Crystal: No. Well. It's late for him. #outside #sad
- ~ leaves("a liquid eyeliner with the lid off")
-> END

// ---- When the drive butts in. Nobody goes to these: the game does.

=== on_hard_brake ===
{ eyeliner:
  { once:
    - Crystal: That's my eyelid! #shout
    - Crystal: Congratulations. You've given me a moustache. #angry
    - Crystal: Are you doing this for a bet? #tired
  }
- else:
  Crystal: Mind the bread bin! #shout
}
-> DONE

=== on_bump ===
{
- speaker:
  Crystal: Shh! He'll hear you. #whisper
- eyeliner:
  Crystal: Speed hump. Lovely. That's gone up my nose. #shocked
- else:
  Crystal: Mind the bread bin! #shout
}
-> DONE

=== on_late ===
Crystal: I'm on at eleven. It's a small crowd, darling, they'll notice.
-> DONE

=== on_street_strand ===
Crystal: I did panto just there. Back end of the horse. Dad waited in the van.
-> DONE

=== resume ===
{ shuffle once:
  - Crystal: Anyway.
  - Crystal: Now, where was I?
  - Crystal: As I was saying, before you tried to kill me.
}
-> DONE

=== lull ===
{ once:
  - Crystal: You've got a very kind back of the head. Has anyone ever told you that? #flirt
  - Crystal: I like a cab in the rain. It's like being in the wings.
}
-> DONE
