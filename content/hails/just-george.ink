# title: Just George
# about: Everybody asks after the doorman's knees. A lady from Oslo has gone one further.
# passengers: savoy-guest
# cast: Lady = savoy-guest, George = pettifer
# from: savoy
# to: station
# when: apr, may, jul
# once: yes
# weight: 3
# keeps: george_knees

// He is dead by October, and nobody at the hut will have known his other name. Play none of that here.
// She is not joking about the uncle.

VAR george_knees = false       // true once the lady from Oslo has left him two knitted knee warmers in your cab

George: Lady for her train. No hurry, she's early. #outside
* How's the knees, George?
  {
  - hot():
    George: They think there'll be a storm. I've told the kitchen. #outside
  - raining():
    George: They said this would happen. #outside
  - else:
    George: They think it's going to rain. #outside
  }
* Any airports going, George?
  George: You want to ask after my knees first. #outside
* ...
  George: They're shocking, thank you for asking. #outside
- ~ sound("a-doorman-whistling-for-the-next-one")
... 15%
Lady: May I ask? Is it a password?
* Is what?
  Lady: The knees.
* Yes.
  Lady: I knew this.
* ...
  Lady: I understand. You cannot say.
- -> nine_times

=== nine_times ===
Lady: Nine times I have stayed. Every driver says, "How's the knees, George?"
... 35%
Lady: So this morning I said it also. We stood in the door for an hour and ten.
-> the_left_one

=== the_left_one ===
Lady: The left one is football. The right one is a duchess. He caught her.
... 45% 40
Lady: In Oslo a man has a knee for ten years, and we hear of it from his widow.
... 65% 50
~ sound("knitting-needles")
Lady: I have made him something. I must write his name. He is George what?
* Just George.
  Lady: George Just. #happy
* I've never asked.
  Lady: No. ...At the desk they said, "Oh, just George." #sad
* ...
  Lady: At the desk also they had to think. They said, "Oh, just George."
- ... 2
Lady: We have Justs in Bergen. My uncle was a Just.
-> kerb

=== kerb ===
Lady: You will give it to him? When I hand him something, he carries it to my room.
~ george_knees = true
~ leaves("two knitted knee warmers, for Mr G. Just")
... 2
Lady: And there are no porters any more, I think.
* Not for thirty years, love.
  Lady: No.
* I'll give you a hand.
  Lady: No, no. You are sitting so nicely.
* ...
  Lady: No.
- ~ gets_out("savoy-guest")
~ sound("a-whistle-they-can-hear-at-waterloo")
... 3
Lady: Ah. Here are two. #outside
... 1
Lady: He showed me. It is all in the knees. #outside
-> END

=== on_hard_brake ===
Lady: You have dropped me a stitch.
-> DONE

=== lull ===
{ the_left_one: Lady: Six people had to carry their own bags. One was a king. I think he enjoyed it. }
-> DONE

=== on_stuck ===
{ nine_times:
  { once:
    - Lady: I have time. I have brought my knitting.
    - Lady: The train is not for two hours. I am always early. It is a sickness.
  }
}
-> DONE
