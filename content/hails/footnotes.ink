# title: Footnotes
# about: Everything on Dr Geddes's ghost walk is true, except the one she made up. He drives a cab.
# passengers: dr-geddes
# to: station, street
# when: oct, night
# weight: 3

// Say nothing all the way and the driver is the ghost. That is the best way through.

Dr Geddes: Halloween. Three ghost walks, and not one person asked for my sources. #tired
* Seen any ghosts?
  Dr Geddes: There's no such thing. I've a doctorate.
* What sources?
  Dr Geddes: Burial registers. Nobody's ever screamed at a burial register.
* ...
  Dr Geddes: Aye. That's how they looked at me.
- ... 20% 25
Dr Geddes: It's all true, bar one. High Holborn's dull, so I made one up.
Dr Geddes: Now he's on Wikipedia. I tried to delete him. They wanted a source.
-> the_cab

=== the_cab ===
Dr Geddes: It's a black cab. The driver never says a word.
* I know him. Does nights.
  Dr Geddes: Don't. #scared
* Who'd fall for that?
  Dr Geddes: Everybody. It's the only bit they film.
* ...
  Dr Geddes: You can speak, can't you? #scared
- -> the_eyes

=== the_eyes ===
... 55% 60
Dr Geddes: You never hear him coming. You just see the eyes, in the mirror. #whisper
* It's electric, love.
  Dr Geddes: I wrote that in 2016. They were diesel. #scared
* [Look at her in the mirror.]
  Dr Geddes: Don't do the eyes! #scared
* ...
  Dr Geddes: Could you blink? #scared
- Dr Geddes: And he never takes your money. That's how you know. #hold
-> kerb

=== kerb ===
Dr Geddes: What do I owe you? #scared
* What it says on the meter.
  ~ tip(5, "being alive")
  Dr Geddes: Oh, thank fuck. #happy #clean Oh, thank God.
  Dr Geddes: Could I get a receipt? They'll want a source.
* Have this one on me.
  ~ no_charge("you were only being nice")
  Dr Geddes: No. No, no. Charge me. Please charge me! #scared #shout
* ...
  ~ no_charge("he never does")
  Dr Geddes: I made you up! #scared #shout
  ~ gets_out("dr-geddes")
  ~ sound("boots-running-away")
  ~ leaves("one lantern, flickering by itself")
  ... 2
- -> END

=== on_hard_brake ===
{ the_eyes: Dr Geddes: Oh, good. He's a much better driver than you. #happy }
-> DONE

=== on_smooth ===
{ the_eyes: Dr Geddes: He's a beautiful driver. I put that in. #whisper #scared }
-> DONE

=== on_savoy ===
{ the_eyes: Dr Geddes: I didn't put that in. Who put that in? #scared }
-> DONE

=== on_stuck ===
{ the_cab:
  { once:
    - Dr Geddes: There's nothing there. Why've we stopped, if there's nothing there? #scared
    - Dr Geddes: I'm not frightened. I'm checking the door. #scared
  }
- else:
  { once:
    - Dr Geddes: This is where somebody asks me if it's haunted. It's a kerb. #tired
    - Dr Geddes: I could do you the plague while we wait. It's mostly parish accounts.
  }
}
-> DONE
