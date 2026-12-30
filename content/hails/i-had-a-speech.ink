# title: I had a speech
# about: She has been turned down twice tonight, and she has come prepared.
# passengers: peckham-girl
# cast: Girl = peckham-girl
# from: old-compton-street, club
# to: elephant
# when: late
# keeps: peckham_yes

// She has won before she starts and does not know where to put it. Fast, to get it over with.
// The Act is real. So is the twelve miles. She is right about everything, and she works on the tills.
// The one about the light is said lightly, and then left alone. The driver may be nice about it. She would rather have a row.

VAR peckham_yes = false        // true once you have said yes before she could do the speech

{ peckham_yes: -> dont_say_yes | -> before_you_say }

=== before_you_say ===
Girl: Before you say anything, it's Peckham.
* Get in.
  Girl: Seriously?
* Peckham. All right.
  Girl: No, you can't just— What, really?
* ...
  Girl: Is that a yes? What's that face? Is that a yes?
- Girl: I'd prepared a whole speech. #shocked
Girl: I'd got us down to the Elephant by page two. Just do me the Elephant. My brother'll come.
-> be_horrible

=== dont_say_yes ===
Girl: It's Peckham. Don't say yes! I've rewritten it. #happy
* Not a chance.
  Girl: Thank you! #happy
* Get in.
  Girl: You've done it again! #angry
* ...
  Girl: Yes! Like that! Stay like that! #happy
- Girl: Just the Elephant. Marlon's meeting me. He's promised on Mum.
-> be_horrible

=== be_horrible ===
... 25% 25
Girl: Go on, then. Say what they say. Be horrible.
* I don't go south this time of night.
  Girl: You do! I've seen you! You go there to get your tyres done!
* I'm on my way home.
  Girl: With your light on? Who's that for? Moths?
* ...
  Girl: Oh, that's nasty. That's what the first one did. Do it again.
- Girl: London Hackney Carriage Act, eighteen thirty-one! It's four miles! You've got to do twelve! #happy
Girl: I'm on the tills in Boots, and I know that.
... 60% 45
{ dont_say_yes:
  Girl: The first one tonight put his light out again. Same one as last time.
  ... 2
  Girl: He didn't even remember me.
- else:
  Girl: The second one tonight, he put his light out.
  ... 2
  Girl: I hadn't said Peckham yet.
}
... 3 #hold
* Did you get his number?
  Girl: Why, what are you going to do? Tell his mum?
* Can I have a chip?
  Girl: Are you asking or telling? ...Go on. Not that one.
* ...
  Girl: Don't do that. Don't go nice. Have a chip.
- -> kerb

=== kerb ===
{ dont_say_yes: -> not_with_chips | -> not_this_far }

=== not_this_far ===
~ peckham_yes = true
~ sound("phone-buzzing")
... 2
Girl: That's Marlon. My brother. He's not coming. He's in his pants. #shocked
Girl: He says he doesn't go north this time of night. #shocked #hold
-> the_speech

=== not_with_chips ===
Girl: He's here! That's his car! He actually came! #happy
... 3
Girl: He's locked the doors. #shocked
Girl: He says not with chips. #shocked #hold
-> the_speech

=== the_speech ===
* Stay there, I'll take you.
  ~ tip(5, "saying yes, twice")
  Girl: No, no. In a minute. Hold my chips.
* Read him page one.
  ~ tip(5, "legal advice")
  Girl: Oh, I'm going to. Hold my chips.
* ...
  ~ tip(4, "holding the chips")
  Girl: Hold my chips.
- ~ gets_out("peckham-girl")
... 2
{ dont_say_yes: -> twelve_miles | -> page_one }

=== page_one ===
Girl: Marlon! Before you say anything! #outside #angry
... 2
Girl: Eighteen thirty-one, Marlon! #outside #shout
~ leaves("half a bag of chips and page three of a speech")
-> END

=== twelve_miles ===
Girl: Eighteen thirty-one, Marlon! It's the law! You've got to do twelve! #outside #shout
... 3
Girl: He says it's a Corsa. #outside
~ leaves("half a bag of chips and the new page one")
-> END

=== on_hard_brake ===
Girl: My chips! ...That's all right. That's still a yes. You're still going.
-> DONE

=== on_stuck ===
{ once:
  - Girl: You're thinking it, aren't you? You're thinking, "Peckham".
  - Girl: Peckham's not doing this. We're not even in Peckham.
}
-> DONE

=== on_left ===
{ be_horrible: Girl: You're not turning round, are you? #scared }
-> DONE

=== on_near_elephant ===
Girl: See? It's just more road. Nobody died.
-> DONE

=== lull ===
{ once:
  - Girl: Page four was going to be crying. I'm so glad we didn't get to page four.
  - Girl: There was a bit about my nan. I haven't got a nan. It was going to be really moving.
}
-> DONE
