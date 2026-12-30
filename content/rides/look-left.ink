# title: Look Left
# about: Sol has answered London's night line for two years without ever having been there. She would like to go the way a caller once told her to.
# month: 11
# shift: night
# order: 2
# time: 20:10
# passengers: sol
# pickup: trafalgar-square
# via: banqueting-house
# dropoff: daves-flat
# minutes: 7
# goal: scenic banqueting-house Go the way he went
# keeps: sol_crossing

// The number is on the pole of every traffic light: if it is stuck at night, or a bus is, it is Sol, seven thousand miles away.
// The customer was Dave. He rang it to tell Alan what to look at, and drove himself home the long way while he did it. He took her for a recording.
// The driver has known since the cat. She does not know that, and she thinks she is not allowed to say who it was.
// Nobody says that everybody did everything right, or that it is nobody's fault.
// Words in quotation marks are Dave's. She does not do his voice. She reads them out as if they were terms and conditions, and believes every one.
// She sees London through the cameras on the lights, and they do not go up. She has never seen the top half of it. All he ever told her was to look up.
// He never got one red, the whole way home. She says so long before she says that she cannot find Alan. Nobody puts the two together.
// You ask them, is there anything else, and they say no, and then you may close the call. She says so early on, about something else, and never explains it again.
// He never said no. At the end she asks him, and the only person there to say it is the driver. "No, love" was the first thing he ever said to her.
// He told her to look left, and it was only ever the vending machine. In Centaur Street she looks, and it is there. It is the one time that she asks for anything.
// The last line comes out by itself. She does not know it is funny.
// The tape is played in the hut at eleven tonight. What has to agree with it: "Look left, Alan. No. Up." The king's head, the window, "Ask yourself why."
// A man who snores. She laughs out loud, and that is what stops him: "Is there somebody there?" "Yes, sir. There's me." "Well, I'm blowed. There is somebody."
// "This is me. Be lucky, Alan." She rang 999. Eight minutes. Every light on green. Who did his belt up is kept for the hut: do not touch it here.

VAR dave_tunnel = "his tunnel"   // from July: "leon" if you told Dave what is really on that crossing, or "his tunnel"
VAR knew_him = false             // this ride only: you let on, on the way
VAR told_light = false           // this ride only: she knows that Alan is the light
VAR sol_crossing = false         // true once she has told you what he said about the crossing. The tape is played at eleven, and it need not say it again

~ sound("a-bus-missing-somebody")
Sol: I looked right! I looked right first, and there was a bus! #outside #happy
~ sound("cab-door")
... 1
Sol: Good evening, this is Sol, how can I help you tonight?
... 1 #hold
Sol: Sorry. It comes out by itself.
* First time in London?
  Sol: I work here. I've just never been.
* I know your voice.
  Sol: People say that. Then they ask for my manager.
* ...
  Sol: That's all right. Some customers prefer not to speak. Please press one.
- Sol: Whitehall, please, southbound. Then the bridge, then the Hercules Road. I've got it written down.
-> the_bollard

=== the_bollard ===
... 2
Sol: Ay! That's the bollard! #happy
* That's Nelson, up there.
  Sol: Up where? ...Oh. We don't get him. We get the lions.
* What bollard?
  Sol: That one. We stop the traffic for it every night. I thought it would be bigger.
* ...
  Sol: There's a man up there! Has he always been there? We only get the lions.
- Sol: On my screen it doesn't go up.
-> the_cat

=== the_cat ===
... 3
Sol: I found the cat today. By myself. Behind Fleet Street.
Sol: "Cat back there's got its own statue. Ask yourself what it knew."
* It belonged to the man who wrote the dictionary.
  Sol: And who told him the words?
* I think I know who told you that.
  Sol: You can't. It's confidential.
* ...
  Sol: Somebody left it a coin. So I left it a coin. In case it's still working.
- -> the_king

=== the_king ===
... near banqueting-house 180         // it is worth sitting in Whitehall for. "He went down Whitehall" is only for somebody who has not
{
- near("banqueting-house"):
  Sol: "Look left. No. Up. That's where the king's head come off."
  ... 5 #hold
  Sol: It's there. #whisper
- been_past("banqueting-house"):
  Sol: Was that it? With the windows? "That's where the king's head come off." #shocked
  ... 3 #hold
  Sol: It was there. #whisper
- else:
  Sol: "Look left. That's where the king's head come off."
  ... 3 #hold
  Sol: That's a sandwich shop. He went down Whitehall. #sad
}
... 4 #hold
Sol: "See that window? Shut. Always shut. Ask yourself why."
... 2
Sol: I asked myself. I've been asking myself for eight weeks.
* It's a museum. They'll have air conditioning.
  Sol: Thank you. I won't put that.
* What did you come up with?
  Sol: A draught. But he'd have said, if it was a draught.
* ...
  Sol: You don't know either! #happy
- -> the_call

=== the_call ===
... 4
Sol: You know the number on the traffic lights, for if they're stuck? It's me.
Sol: So he rang it. I said, how can I help you? He said, "No, love. I'm helping you." #hold
... 2
Sol: And, "If anybody asks, I was never on this."
... 3
Sol: You get two minutes. Then you ask, is there anything else?
Sol: They have to say no, or you can't close it. He talked for forty.
... 1
Sol: "Look left," he kept saying. "Look left, Alan." So I looked left. #hold
... 2 #hold
Sol: It was the vending machine. #hold
* What was in it?
  Sol: Soup. It's only ever soup.
* He called you Alan?
  Sol: You don't correct a customer.
* ...
  Sol: I looked every time. He might have been right.
- ... 3
Sol: He never got one red, the whole way home. I looked it up, after. #hold
... 4 #hold
-> mute

=== mute ===
... 4
Sol: There's a button called Mute. It's for if you have to sneeze.
Sol: I used it for the pigeons. I used it for Belgium.
* They knock off at five, the pigeons.
  Sol: Everybody knows that? I thought it was only him. #shocked
* What's wrong with Belgium?
  Sol: It isn't there. My cousin lives in it. She's going to be very upset.
* ...
  Sol: You can laugh. He can't hear you.
- -> the_clock

=== the_clock ===
{ near("daves-flat"): -> somebody_there }
... near big-ben 60
{ near("big-ben") or been_past("big-ben"):
  Sol: "Light on top of that clock. Only on when they're sitting."
  Sol: "Four in the morning, and it's off. Ask yourself why."
  ... 3 #hold
  Sol: I didn't like to say.
}
-> the_wheel

=== the_wheel ===
{ near("daves-flat"): -> somebody_there }
... near westminster-bridge 60
{ near("westminster-bridge"):
  Sol: "Look left. That wheel. Thirty-two pods, and they're numbered up to thirty-three."
- else:
  Sol: "There's a wheel. Thirty-two pods, and they're numbered up to thirty-three."
}
Sol: I got that one! There isn't a thirteen! I looked it up, on my break. #happy
Sol: I picked up the phone to tell him. I got halfway through the number. #hold
... 7 #hold
{ time_for(40):
  ~ sol_crossing = true
  { dave_tunnel == "leon":
    Sol: There's a crossing, on the Kennington Road. "That's Leon's, that is. Slow."
    Sol: I went to put a note on it. There's already a note.
  - else:
    Sol: There's a crossing, on the Kennington Road. "That's a tunnel. Don't let on." I haven't let on.
    ... 2 #hold
    Sol: Oh. #shocked
  }
  ... 4
}
-> somebody_there

=== somebody_there ===
{ stopped() and near("daves-flat"):
  Sol: We're here. He took forty minutes.
  ... 2
}
Sol: And then there was a man who snores, and I forgot to press Mute.
... 2 #hold
Sol: And he stopped. He said, "Is there somebody there?" #hold
... 3 #hold
Sol: I said, yes, sir. There's me. #hold
... 3 #hold
Sol: He said, "Well, I'm blowed. There is somebody." #hold
... 2 #hold
Sol: "Blink twice if they're listening," he said. I said, sir, this is a phone. #hold
... 2 #hold
Sol: I did blink. #hold
... 3 #hold
Sol: He asked what I was called. And after that it was, "Look left, Sol." #hold
... 3 #hold
Sol: It was still the vending machine. #hold
-> the_angel

=== the_angel ===
{ been_past("centaur-street") or near("daves-flat"): -> no_angel }
{ on_road("Centaur Street"):                 // she was telling you about the man who snores, and here it is. It is only a hundred yards long
  Sol: Angels! They're on the wall! He said there'd be angels! #shocked
- else:
  ... junction centaur-street 75
  Sol: "Fella lived here saw angels. Up a tree, in Peckham. Wrote it all down, and did they listen?"
  { not on_road("Centaur Street"):
    ... turn centaur-street 30
  }
  { not on_road("Centaur Street") and not near("centaur-street"): -> no_angel }
  Sol: There's one on the wall! It's in the tiles! #shocked
}
Sol: Can you stop? Can I ask that? #hold
... pull over 12
{ stopped():
  ~ sound("a-cab-window-going-down")
  ... 1 #hold
  ~ sound("a-hand-on-wet-tiles")
  ... 3 #hold
  Sol: It's freezing. Nobody told me it was freezing. It doesn't say on the screen. #happy
- else:
  Sol: No. That's all right. There isn't a light. You don't have to.
}
-> alan

=== no_angel ===
Sol: He said there'd be angels. I was looking at my book. #sad
-> alan

=== alan ===
... 4 #hold
Sol: So I was never Alan. I've looked everywhere for Alan.
Sol: There was a Jackie on the form. There wasn't an Alan. Somebody should tell him.
* Alan's the light.
  ~ knew_him = true
  ~ told_light = true
  ... 4 #shocked #hold
  Sol: They have names? #whisper #hold
  ... 3 #hold
  Sol: I only had the number. #sad #hold
  ... 2 #hold
  -> you_knew_him
* I see Alan most nights. I'll tell him.
  ~ knew_him = true
  Sol: Thank you. Is he all right? #hold
  ... 4 #hold
  -> you_knew_him
* ... #12s
  Sol: I'll keep looking. It's a common name.
- -> arriving

=== you_knew_him ===
Sol: You knew him. #whisper #hold
... 3 #hold
{ stopped() and near("daves-flat"):
  Sol: Don't tell me yet. I want a clean page.
- else:
  Sol: Don't tell me yet. Tell me when we've stopped. I can't write on a corner.
}
-> arriving

=== arriving ===
Sol: It's this one. It's the one with the bins.
-> kerb

=== kerb ===
{ gives_up: -> she_rings_off }
... 3
Sol: I know those bins.
... 3
Sol: He said, "This is me." And then he said, "Be lucky, Alan." #hold
... 3 #hold
{ told_light:
  Sol: I nearly said, "You too, sir." #hold
- else:
  Sol: I didn't correct him. #hold
}
... 6 #hold
Sol: I rang 999 before he'd finished not answering.
Sol: I put every light on green, from the hospital to this door. I'm not allowed to do that.
... 2 #hold
Sol: They were eight minutes. I had those bins for eight minutes. #hold
... 5 #hold
Sol: You can see the hospital from here.
... 4 #hold
{ knew_him:
  ~ sound("an-exercise-book-being-opened-flat")
  Sol: What was he like?
- else:
  Sol: He said his name was Dave. Did you know him?
}
* He thought you were all in on it.
  Sol: We are. There's a newsletter.
* The last man in London who'd ring a helpline.
  Sol: He was never on it. I've got that written down.
* ... #12s
  Sol: I'll leave you a page.
- ~ sound("a-pencil-in-an-exercise-book")
... 4
{ been_past("banqueting-house"):
  ~ tip(9, "going the way he went")
- else:
  ~ tip(4, "going the way you know")
}
Sol: The call's still open. He never said no.
~ gets_out("sol")
~ sound("cab-door")
... 4 #hold
Sol: "Is there anything else I can help you with today, sir?" #outside #hold
* No, love.
  ... exactly 5 #hold
* ... #12s
  ~ sound("one-rocket-a-long-way-off")
  ... exactly 4 #hold
- Sol: "Thank you for calling." #outside #hold
... exactly 3 #hold
Sol: "Please stay on the line for a short survey." #outside
~ leaves("a Tupperware. It says 'Eat something' on the lid")
-> END

=== she_rings_off ===              // only if she has had enough, wherever that is
~ gets_out("sol")
... 2
Sol: "Thank you for calling. Your call is important to us." #outside
... 2
Sol: Which way is left? #outside
-> END

// ---- When the drive butts in. She has seen all of this before, from the top of a pole, with the sound off.
// From the man who snores to the end, nothing does.

=== on_bump ===
{ not somebody_there:
  { once:
    - Sol: I know that one! I put that one on the map! #happy
    - Sol: That one's not on the map.
  }
}
-> DONE

=== on_hard_brake ===
{ not somebody_there:
  { once:
    - Sol: Oh! It pushes you! #shocked
  }
}
-> DONE

=== on_hard_corner ===
{ not somebody_there:
  { once:
    - Sol: You lean! Nobody said you lean!
  }
}
-> DONE

=== on_near_miss ===
{ not somebody_there:
  { once:
    - Sol: I have to ring people for that. I say sorry, and they say, what for?
  }
}
-> DONE

=== on_crash ===
{ once:
  - Sol: Are you hurt? Is there somebody with you? #scared
    ... 1
    Sol: It's me. I'm with you.
}
-> DONE

=== on_red_light ===
{ not somebody_there:
  { once:
    - Sol: There's a form for that.
  }
}
-> DONE

=== on_speeding ===
{ not somebody_there:
  { once:
    - Sol: I've never seen it go past this fast. Is it better for the trees?
  }
}
-> DONE

=== on_wrong_way ===
{ not somebody_there:
  { once:
    - Sol: They're all facing us. On my screen they're never all facing us.
  }
}
-> DONE

=== on_savoy ===
{ not somebody_there:
  { once:
    - Sol: You all do that! I thought you'd forgotten something! #happy
  }
}
-> DONE

=== on_airborne ===
{ not somebody_there:
  { once:
    - Sol: We've gone off the map!
  }
}
-> DONE

=== on_lost ===
{ not somebody_there:
  { once:
    - Sol: He didn't go this way.
  }
}
-> DONE

=== on_stuck ===
{ not somebody_there:
  { once:
    - Sol: I know this traffic jam. It's very nice to meet it.
  }
}
-> DONE

=== on_smooth ===
{ the_call and not somebody_there:
  { once:
    - Sol: Nobody would ring up about this.
  }
}
-> DONE

=== on_street_parliament_street ===
{ not somebody_there:
  { once:
    - Sol: "Number ten. Never once seen them put a bin out."
  }
}
-> DONE

=== resume ===
{ once:
  - Sol: Thank you for holding.
}
-> DONE

=== lull ===
{ not somebody_there:
  { once:
    - Sol: My auntie says, have you eaten? It isn't a question. There's a box.
    - Sol: I'm not allowed to say, "Don't worry." I have to say, "I understand."
    - Sol: I've got a coat! I've never needed one. It's got a pocket inside the pocket.
    - { the_call: Sol: There's a man who rings every Friday. He's only checking. }
  }
}
-> DONE

=== gives_up ===
Sol: I'm going to close this call now, if that's all right.
-> DONE
