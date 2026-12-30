# title: Soft spoken
# about: Del has some wonderful stories, and a voice nobody has ever stayed awake for.
# passengers: del
# to: street
# when: late

VAR del_tray = false        // from medical-advice: true once he has gone down the slope himself

Del: I'd better not talk to you. It's nothing personal.
* Suits me.
  Del: You say that now. In a minute you won't be saying anything.
* Why's that, then?
  Del: It's the voice. My last driver's still parked in Lewisham.
* ...
  Del: That's it. Eyes open. Don't listen to me.
- ... 2
Del: I'm an anaesthetist. They call me the Shipping Forecast.
... 25%
{ shuffle:
  - Del: I've been struck by lightning twice. Same trousers. Now, the first time—
  - Del: I was a bishop once, for a weekend. It started with the hat—
  - Del: I won a horse in a Catford raffle. The trouble with the horse—
}
Del: No. You did a long blink.
* I'm wide awake. Go on.
  Del: They all say that. Nobody's got past seven.
* You can't stop there.
  Del: I've never got any further.
* ...
  Del: Driver? Count for me. Up. Count up. #scared
- ... 60%
Del: Twenty-two years married. She's heard the start of everything.
-> kerb

=== kerb ===
Del: Light's on upstairs. She's awake. #happy
* Your wife?
  Del: No. I rang her at ten. The phone'll be on her face.
* You never finished the story.
  Del: She knows how it ends. Ask her.
* ...
  Del: All done. You did very well.
- ~ tip(4, "staying awake")
Del: My granddaughter. Nine weeks old. It doesn't work on her.
... 2
Del: I started at the beginning. We're up to 1994. #happy
-> END

=== on_smooth ===
Del: This is too smooth. Find a pothole.
-> DONE

=== lull ===
{ del_tray:
  Del: The wrist? That's twenty-seven. My mum got further.
}
-> DONE

=== on_stuck ===
{ once:
  - Del: Driver? Open your eyes for me. Both of them. #scared
  - Del: Are we parked? I haven't said anything. I've hardly started. #scared
}
-> DONE
