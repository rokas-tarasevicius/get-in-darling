# title: Reason for incident
# about: The bridge master has had you on film since August. The form has to be in by midnight.
# passengers: bridge-master
# cast: Master = bridge-master
# from: tower-of-london, street
# to: street
# when: dec
# needs: bridge_jumped
# once: yes
# weight: 3

// It may have been Terry at the wheel. Nothing here says who it was, only which cab. If nobody jumped it, there is no film and there is no fare.
// He is not cross. He is a man describing a miracle to an insurance company.

VAR bridge_jumped = false       // from ten-pounds-and-a-day-off: this cab went over the gap in August

Master: I thought it'd be a bigger cab. #whisper
... 2
Master: I'm the bridge master. Tower Bridge.
* Are you.
  Master: I'd know your undercarriage anywhere.
* It wasn't me.
  Master: No. It can't have been anybody. I've done the sums.
* ...
  Master: That's how I went. For about a week.
- -> from_underneath

=== from_underneath ===
Master: Bank holiday Monday. I've got you on camera. From underneath. #hold
... 3
Master: We've never had anybody on that camera.
... 30%
Master: I've watched it every day since. I have it with my sandwiches.
... 60%
Master: Twenty-two years I've stood next to that gap.
... 3 #hold
Master: It never crossed my mind. #whisper
... 2
Master: There's a form. "Vehicle", taxi. "Damage", none. "Speed", I've put "yes".
-> kerb

=== kerb ===
~ sound("a-clipboard")
Master: It's got to be in by midnight. "Reason for incident." What shall I put?
* The passenger was French.
  Master: That's gone under "weather".
* We were late.
  Master: You weren't. You got there before the road did.
* ...
  Master: No. I've had four months, and I couldn't think of one.
- ... 2
~ sound("pen-on-paper")
Master: "Taxi continued. Bridge did not."
... 2
* Am I in trouble?
  Master: It goes in a drawer. I've moved the drawer next to my chair.
* Can I see it?
  ~ sound("two-people-screaming-on-a-very-small-phone")
  ... 3
  Master: The low one's a French gentleman. The high one's the driver.
* ...
  Master: You don't say much. It's all screaming, on the film.
- ~ tip(10, "the film rights")
Master: We're lifting Tuesday, for a barge. Twenty to three. It's on the website.
... 2
Master: I've had the camera cleaned. #whisper
-> END

=== on_hard_brake ===
Master: You never did that in August. I've looked.
-> DONE

=== on_bump ===
{ from_underneath:
  { once:
    - Master: ... 2 #shocked
      Master: Was that it?
  }
}
-> DONE

=== on_airborne ===
Master: I'll need another form. #happy
-> DONE

=== on_near_tower_bridge ===
Master: She's down. I looked before I got in.
-> DONE

=== lull ===
{ shuffle once:
  - Master: My wife says, "You're not watching that again." Then she does the noise.
  - Master: There was a bus did it in 1952. That form's just got a tea ring on it.
}
-> DONE

=== on_stuck ===
{ once:
  - Master: You didn't hang about like this in August.
  - Master: They do stop, as a rule. They get a flask out. #whisper
}
-> DONE
