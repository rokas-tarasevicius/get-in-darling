# title: I always leave one on
# about: She cleans eight floors of a tower at night, on her own. There has been an email.
# passengers: lights-woman
# cast: Woman = lights-woman
# from: bank, liverpool-street
# to: street
# when: late, rain
# keeps: lights_woman_met

// Tired, private, amused. She is not sorry for herself and nobody should be.
// She never says why she does it. The boy's window is all we get, and nobody puts the two together out loud.
// The second time, the building has had another meeting. "Keith?" is a joke. She is not frightened of anything.

VAR lights_woman_met = false    // you have looked up at her tower. The next time, they think the light is a ghost

{ lights_woman_met: -> keith | -> the_tower }

=== the_tower ===
Woman: There is a bus. But when it rains, I have a taxi.
* You're soaked.
  Woman: Only the outside.
* Late one?
  Woman: At the bottom it was late. At the top it's early.
* ...
  Woman: You're tired also. Good. We'll be quiet.
  ... 4
- ... 12% 15
Woman: You see that tower? The lights, twenty-two to twenty-nine?
* Which one?
  Woman: The ugly one. No. The other ugly one.
* I see it.
  Woman: Everybody sees it. There was a petition.
* ...
  Woman: Through your roof. At the red light, please. Not now.
- ... 1
Woman: That's me.
... 38% 35
Woman: They leave a dirty cup. In the morning it's clean. They think this is a thing cups do.
{ shuffle:
  - Woman: There's a man on twenty-six, his plant is dead since March. I water it. He talks to it.
  - Woman: One man has a photo of his children. Behind it he has a photo of a boat.
  - Woman: On twenty-eight there's one who sleeps under his desk. I go round his feet.
}
... 74% 50
* Do you ever meet them?
  Woman: Once, in the lift. He said, "Are you new?" Twelve years.
* Is it just you up there?
  Woman: At Christmas there's a card. "To the night team." I'm the team.
* ...
  Woman: They're very nice. We've never met.
- -> kerb

=== keith ===
Woman: It rains, and here you are.
* How's the light?
  Woman: What light? There was an email.
* How's your boy?
  Woman: Don't say "boy". He's one metre eighty.
* ...
  Woman: You're looking up. Good. You remember.
- ... 32% 35
Woman: They had another meeting about my light. They've decided it's a ghost.
... 2 #hold
Woman: He's called Keith.
... 52% 40
Woman: They leave him a biscuit. On a plate, by the window.
* What do you do with it?
  Woman: I eat it. Poor Keith. He's so thin.
* Do they ever leave you a biscuit?
  Woman: Twelve years, no. Keith is there one month.
* ...
  Woman: Custard cream. On Fridays, two.
- ... 78% 45
Woman: Now they leave him notes. One lady asks him, should she leave her husband?
... 3 #hold
Woman: Keith said yes. #happy
-> kerb

=== kerb ===
{ lights_woman_met: -> his_window_is_dark | -> look_now }

=== look_now ===
~ lights_woman_met = true
Woman: That's us. Top floor, with the light.
... 2
Woman: He's fifteen. Every night he forgets to turn it off.
... 3
Woman: Look up now. My tower. The lights go off by a machine.
... 3 #hold
* You've missed one.
  Woman: No. I always leave one on.
* That's all eight gone.
  Woman: Seven. I always leave one on.
* ...
  Woman: You're counting. Good. I always leave one on.
- ... 3 #hold
Woman: There was an email. "Who is leaving this light on?" They sent it to the whole building.
... 2
~ tip(3, "looking up")
Woman: Not to me. They had a meeting. I did the crumbs. #laugh
-> END

=== his_window_is_dark ===
Woman: That's us. The dark one. He's at his cousin's.
~ gets_out("lights-woman")
~ sound("cab-door-shuts")
... 2
* [Keep your headlights on her door.]
  ~ tip(4, "leaving one on")
  ... 3 #hold
  Woman: Thank you, Keith. #outside #happy
* Mind that step.
  ~ tip(3, "the step")
  Woman: I know that step. I wash it. Keith doesn't lift a finger. #outside #laugh
* ...
  ~ tip(3, "a ghost story")
  ~ sound("keys-being-dropped-in-the-dark")
  ... 3 #hold
  Woman: Keith? #outside #laugh
- -> END

=== on_hard_brake ===
Woman: Careful. I've done enough floors.
-> DONE

=== on_stuck ===
Woman: It's warm. Nobody has spilled anything. Take your time.
-> DONE

=== on_thunder ===
Woman: From up there, you look down at it.
-> DONE

=== lull ===
{ once:
  - Woman: They have a sign. "Please think before you print." I've read what they print.
  - Woman: There's a room for being calm. I keep the hoover in it.
}
-> DONE
