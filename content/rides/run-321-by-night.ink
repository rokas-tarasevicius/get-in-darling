# title: Run 321
# about: New Year's Eve, from Laurie's end. His husband has gone out to meet somebody. He would like to get there first, so that there is somebody.
# month: 12
# shift: night
# order: 3
# next: after-the-bollards
# time: 22:55
# passengers: laurie
# cast: Nigel = nigel-bus-lane, Girl = bookshop-girl, Lad = ears, Man = suitcase-man
# pickup: percy-circus
# via: cally-phone-box, upper-woburn-place, marchmont-street, gosh-front-door, gosh-hoarding, shaftesbury-theatre, st-giles-in-the-fields, earnshaw-street
# dropoff: glass-theatre
# weather: snow
# minutes: 9
# nav: off
# goal: scenic cally-phone-box Ten past eleven
# goal: avoid street-russell-square Not the Square. Never the Square
# goal: scenic earnshaw-street It has my name on it
# keeps: arthur_badge
# satnav: There is no reason to go the way you went.

// The last night, first half, if you have been on nights. From the phone box on it is the same road as run-321, and nearly the same words.
// Laurie has had him for forty-eight years, and is going on a first date with him. Play the butterflies.
// Mr Prewitt does not contract a verb. That is the examiner. When one slips out ("I'd only turned round") it is the man, and he does not hear it.
// There is one word on his card. It is for whoever he is meeting. He never thinks that this is him, so he does not use it at the box. He uses it in the dark.
// In front of Laurie he does not say that the somebody is a "he". At the bollards he says that he has not said it.
// He goes by the laugh. Laurie does not know that, and the last time he laughed he was told to lie down, so he is sitting on it. He does not laugh once in this file. It hurts.
// They shake hands at the box and do not let go. When the cab stops he takes his back, until High Holborn. Only the two of them ever mention it.
// So there is one hand each for the shoelace, at the box, in the snow. He has been stood there in one sock.
// There is no line on the map, so a call has to come before its corner. The first is at the window: the cab cannot go until it has been answered.
// The second is at the start of the Euston Road. He speaks up about the shop as we come to its street, or there is no room left to stop.
// The right answers are the run, in order. No prompting is allowed, so all of London prompts. Both of them say "my lodger", and they are talking about each other.
// The goals are the right-hand side of the hut's wall, under RUBBISH.
// The roof light should be on all night, with people in the back. Where the game knows the row, put "# taxi: on" in the header of both halves.

VAR laurie_scarf = "heart"        // "heart", "corgi", "rainbow" or "grey": the one you chose in June. "yellow" if he never got to the shop
VAR switchboard = "driver"        // "switchboard" if you let him think you were, in May
VAR stopped_for_hat = false       // you stopped for him in October
VAR arthur_badge = false          // the girl at the bookshop gave him a pink one
VAR helped = false                // this ride only: somebody has had to help the driver with this one
VAR shy = false                   // this ride only: he takes his hand back when the cab stops
VAR hand_back = 0                 // this ride only: how many times he has done it
VAR at_red = false                // this ride only: we really are standing at a red light
VAR reds = 0                      // this ride only: how many red lights we had been through before High Holborn
VAR turns = 0                     // this ride only: how many times this cab had spun round before he asked for it
VAR waits = 0                     // this ride only: how many times we have looked out for the next street, 25 seconds at a go
VAR peeks = 0                     // this ride only: the same for a door, a few seconds at a go
VAR strayed = false               // this ride only: we were lost before the phone box, and the shop has to be put back on the way

// However long the road takes, it is still snowing, and Nigel and the lad with the ears are still there.
~ cue("snow", true)
~ cue("clipboard", true)
~ cue("sutton", false)
~ cue("ears", true)

~ sound("both-hands-on-the-bonnet")
Laurie: No, no. Take your foot off. It's all right.
... 1
Laurie: He's not lost. He's gone out to meet me. #happy
* Where?
  Laurie: The phone box on the Caledonian Road. Ten past eleven.
* But you're here.
  Laurie: I was doing his shoes. The phone box, please. The Caledonian Road.
* ...
  Laurie: You've gone white. Breathe. The phone box, dear. The Caledonian Road.
- Laurie: By York Way. I want to come at him from the top.
~ goal("do street-caledonia-street Pentonville Road, York Way, right Caledonia Street")
... 5
-> an_engagement

=== an_engagement ===
Laurie: He came out in the hall in his court suit.
Laurie: "I have an engagement," he said. "Do not wait up."
* What did you say?
  Laurie: I said, have a lovely time.
* ...
  Laurie: I told him to do his top button up.
- ... 3
Laurie: I'd only turned round to do the other shoe. He's gone out in the one.
... 5
-> my_face

=== my_face ===
Laurie: Lend me your mirror. I want to get my face right.
... 4
Laurie: How do I look?
* Like you're off to hear a voice.
  ... 2
  Laurie: I said that to a doorman, once. He promised not to breathe a word.
* Seventy-six.
  Laurie: I was hoping for an adjective.
* ...
  Laurie: I'd have lied to you.
- ... 5
Laurie: Forty-eight years I've had of him. And I've got butterflies.
... 5
Laurie: I've tried laughing. He used to like it. On purpose, in the kitchen. "Ha, ha, ha." #hold
... 2 #hold
Laurie: He asked if I'd care to lie down.
... 5
~ sound("phone-ringing-on-the-dashboard")
-> nerja

=== nerja ===
... 1
Terry: It's midnight here. I'm in next year. I've had a look round. Don't bother. #phone
* What's it like?
  Terry: Same as this one. Only with olives. #phone
* It's snowing here, Terry.
  Terry: I know. I can't hear nothing. That's snow, that is. #phone
* ...
  Terry: You're driving. I can hear you not listening. #phone
- Laurie: Happy New Year, Terry.
Terry: Is that the lodger? Is he with you? #phone
Laurie: I'm just off to meet him. #hold
... exactly 2 #hold
Terry: What, again? #phone #hold
Laurie: Again.
... 3
Terry: Give him my regards. #phone #hold
... 1 #hold
Terry: No. Don't. He'll want to know what I mean by it. #phone
... 1
Terry: Be lucky. #phone
~ sound("phone-hangs-up")
... 1
Laurie: "One is not lucky. One is prepared." He'll have been stood there since half past ten.
-> there_he_is

=== there_he_is ===
{ took("caledonia-street") or took("caledonian-road") or (near("cally-phone-box") and stopped()) or peeks > 40: -> no_coat }
~ peeks = peeks + 1
... street-caledonia-street 10
-> there_he_is

=== no_coat ===
~ peeks = 0
Laurie: There he is. No coat. And you can see that one shoe from here.
... 2
Laurie: He's got something on a card. Look at his lips. He's learning it.
... 3
Laurie: He doesn't know me from Adam. #whisper
... 2
Laurie: But he remembered.
... at cally-phone-box
* Go on, then.
  Laurie: I'm only getting my breath.
* Be lucky.
  Laurie: I'd settle for a coat on him.
* ... #10s
  Laurie: Yes. All right. I'm going.
- ... 2
Laurie: Beginners, please. #whisper
~ gets_out("laurie")
~ sound("an-umbrella-going-up")
... 3
Laurie: Excuse me. Are you using that? #outside
Prewitt: There is no telephone in it. #outside
... 1
Prewitt: I am waiting for somebody. #outside
-> is_yours_late

=== is_yours_late ===
~ no_goal("street-caledonia-street")
Laurie: So am I. #outside
... 3
Laurie: What's on your card? #outside
Prewitt: It is for somebody else. #outside
... 3
Prewitt: Is yours late? #outside #hold
... exactly 4 #hold
Laurie: A bit. #outside
... 3
Prewitt: That is my umbrella. #outside
Laurie: Then you'd better get under it. #outside
... 4
Prewitt: Arthur Prewitt. How do you do. #outside
Laurie: Laurie Beckford. How do you do. #outside
... exactly 6 #hold
Prewitt: I believe one lets go now. #outside
Laurie: After you. #outside
... exactly 5 #hold
Prewitt: You must excuse the shoe. My lodger was called away. #outside
... 2
Laurie: What size do you take? #outside
Prewitt: A ten. #outside
Laurie: I've a ten here. It's only the one. #outside #hold
... 2 #hold
Prewitt: I only require the one. #outside
~ sound("two-people-doing-up-one-shoelace-with-a-hand-each-and-an-umbrella")
... 4
-> the_candidate

=== the_candidate ===
Prewitt: Are you a candidate? #outside
* Yes, sir.
  Prewitt: Then sit up. #outside
* I've got my badge, sir.
  Prewitt: So has Noakes. #outside
* ...
  Prewitt: One cannot mark a nod. #outside
- Prewitt: Run three hundred and twenty-one. #outside
Laurie: What's wrong with three hundred and twenty? #outside
Prewitt: Nothing. That is how one ought to go. #outside
... 2
Prewitt: You will call it, driver. I have mislaid it. #outside
Prewitt: There will be no prompting, Mr Beckford. #outside
Laurie: I wouldn't dream of it. #outside
* Leave on left Caledonian Road. #call
  Prewitt: Carry on. #outside #again
* There's only three hundred and twenty, sir.
  ~ helped = true
  Prewitt: Evidently not. #outside
* ...
  ~ helped = true
- { helped:
  Laurie: You're parked on it. #outside #whisper
  Prewitt: Mr Beckford. #outside
}
~ helped = false
~ goal("do street-euston-road Left the Cally, right Gray's Inn Road, left Euston Road")
... 1
Laurie: Five, six, seven, eight. #outside
~ sound("two-people-getting-into-a-cab-without-letting-go")
~ gets_in("prewitt")
~ gets_in("laurie")
~ sound("cab-door-shuts")
-> the_run

=== the_run ===
~ sound("a-stopwatch-starting")
Laurie: Three, two, one, is it?
Prewitt: Somebody else said that. He was being facetious.
~ shy = true
... 6
Prewitt: Your light is on, driver. You have two passengers.
* I can't see anybody, sir.
  ~ tip(2, "you couldn't see anybody")
  ... 2
  Prewitt: Carry on. #again
* Nobody looks in an empty cab.
  Laurie: That's Joy's, that is. She'll want it back.
* ...
  Laurie: Leave it on. Nobody looks in an empty cab.
- -> euston_road

=== euston_road ===
{ not took("euston-road"):
  ... street-euston-road 40
}
... 2
Man: Taxi! #outside #shout
... 2
Man: Oh, come on! #outside
Prewitt: They think that there is nobody in here.
Laurie: Isn't it lovely.
-> not_the_square

=== not_the_square ===
... 4
Prewitt: Well, driver?
* Left Upper Woburn, left Tavistock Place, right Marchmont. #call
  Laurie: Left. Left.
  Prewitt: The candidate has said left, Mr Beckford.
  Laurie: I was joining in.
* Left, and straight down through Russell Square.
  ~ helped = true
  Prewitt: Not the Square. Never the Square. #scared
* ... #8s
  ~ helped = true
- { helped:
  Laurie: Left. Left! Christ, it's like being driven by him. #hold
  Prewitt: By whom?
  Laurie: My lodger. #hold
  Prewitt: He sounds excellent.
}
~ helped = false
~ no_goal("street-euston-road")
~ goal("do street-marchmont-street Left Upper Woburn, left Tavistock Place, right Marchmont")
-> there_is_writing

=== there_is_writing ===
... 5
Prewitt: There is writing on this. "A.P., so you'll stop leaving them in cabs. L.B."
... 2
Prewitt: L.B. That is a remarkable coincidence, Mr Beckford. #hold
Laurie: I was just thinking that.
{ switchboard == "switchboard":
  ... 4
  Prewitt: I ought to thank you, driver. You were very civil on the telephone.
  Laurie: What about?
  Prewitt: Waterloo Bridge.
}
-> purely_business

=== purely_business ===
{ not took("upper-woburn-place"):
  ... street-upper-woburn-place 75
  ... 2
}
... 2
Prewitt: I ought to tell you that I have somebody at home.
Prewitt: A lodger. It is purely business. He cuts my toenails.
... 2
Laurie: What does he charge?
Prewitt: I have never liked to ask.
... 5
Laurie: I've one of those. He goes out. Every night, in his slippers.
Prewitt: Is he quite well?
... 2
Laurie: He has his days.
{ not on_road("Tavistock Place") and not on_road("Marchmont Street"): -> thirty_yards }
... 1
-> to_the_shop

=== thirty_yards ===
... 3
{ coram_street: Laurie: I go after him, my lodger. Thirty yards back, with a flask. | Laurie: I go after him. Thirty yards back, with a flask. }
Prewitt: Does he not notice?
Laurie: He's reported me twice. #hold
... 1 #hold
Prewitt: Quite right.
{ coram_street: -> that_is_where_he_goes }
-> to_the_shop

// From here on, a place waits for us and not the other way round. If we are somewhere further on, or it is hopeless, he takes it as read.
// These rows ask where the cab is, and not where it has been: looking for the phone box, half of London goes down Guilford Street first.
=== to_the_shop ===
{ strayed:
  ~ strayed = false
  ~ reroute("marchmont-street")
}
{
- near("marchmont-street") or on_road("Marchmont Street"):
  -> the_shop
- on_road("Guilford Street") or on_road("Great Ormond Street") or on_road("Queen Square") or on_road("Theobalds Road") or waits > 29:
  -> gone_past
}
~ waits = waits + 1
... near marchmont-street 25
-> to_the_shop

=== the_shop ===
~ shy = false
Prewitt: There is a shop. One does not stop at the shop.
Laurie: One does tonight. Pull in when you see it, driver.
~ waits = 0
-> pull_in

=== pull_in ===
... at marchmont-street 10 #hold
{
- on_road("Marchmont Street") and stopped():
  -> together
- on_road("Bernard Street") or on_road("Coram Street") or on_road("Grenville Street") or on_road("Guilford Street") or on_road("Theobalds Road") or peeks > 18:
  -> one_does_not
}
~ peeks = peeks + 1
-> pull_in

=== one_does_not ===
Prewitt: One does not stop.
Laurie: No. We've had the practice.
-> coram_street

=== gone_past ===
Prewitt: There is a shop in Marchmont Street. One does not stop at it.
Laurie: I've not stopped at it a hundred times.
-> coram_street

=== together ===
... at marchmont-street 3 #hold
~ sound("a-stopwatch-stopping")
Prewitt: That is not the candidate's fault.
~ sound("a-party-in-a-bookshop")
Girl: Are youse two coming in? #outside
~ sound("a-hand-being-taken-back")
Prewitt: We are not together.
Girl: You're all right. It's not compulsory. #outside
... 3
Laurie: Shall we?
... 3 #hold
Prewitt: Briefly.
~ gets_out("laurie")
~ gets_out("prewitt")
~ sound("a-shop-bell")
... 9 #hold
~ sound("a-shop-bell")
... 1
Prewitt: She has given me a badge. #outside #shocked
Laurie: What for? #outside
Prewitt: Nothing. One is generally examined. #outside
... 1
Laurie: What does it say? #outside
... 2
Prewitt: "Be gay. Do crime." #outside
~ sound("somebody-trying-very-hard-not-to-laugh")
... 3
Prewitt: I shall have to hand myself in. #outside
... 1
~ sound("a-pin-going-through-a-court-suit")
~ arthur_badge = true
~ looks("prewitt", "a pink badge on a black court suit")
~ gets_in("prewitt")
~ gets_in("laurie")
~ sound("cab-door-shuts")
~ sound("a-stopwatch-starting")
-> coram_street

=== coram_street ===
~ waits = 0
~ shy = true
~ no_goal("street-marchmont-street")
Prewitt: Well? #again
* Left Bernard, right Grenville, left Guilford. #call
  Prewitt: Carry on. #again
* Right, Coram Street. It's quicker.
  ~ helped = true
  Prewitt: I did not ask you for quicker.
* ... #8s
  ~ helped = true
- { helped:
  Laurie: Ah— Bernard!
  Prewitt: Who is Bernard?
  Laurie: Nobody. He's on the left.
}
~ helped = false
~ goal("do street-guilford-street Left Bernard, right Grenville, left Guilford")
{ together:
  ... 3
  Prewitt: They have moved the poetry. #hold
  ... 2 #hold
  Prewitt: I imagine.
}
... 5
Prewitt: Are you married, Mr Beckford?
Laurie: Off and on.
-> to_guilford_street

=== to_guilford_street ===
{
- on_road("Guilford Street") or on_road("Guilford Place") or on_road("Lamb's Conduit Street"):
  -> but_i_had_it
- on_road("Queen Square") or on_road("Boswell Street") or on_road("Theobalds Road") or waits > 29:
  -> to_queen_square
}
~ waits = waits + 1
... street-guilford-street 25
-> to_guilford_street

=== but_i_had_it ===
~ no_goal("street-guilford-street")
... 1
Prewitt: Right Guilford Place. Forward Lamb's Conduit Street. Right Great Ormond Street. Left Queen Square.
~ goal("do street-queen-square Right Guilford Place, right Great Ormond Street, left Queen Square")
... 1
Laurie: You're not meant to tell us.
Prewitt: No. But I had it.
~ waits = 0
{ on_road("Guilford Street") or on_road("Guilford Place"): -> made_of_snow }
-> little_windows

=== made_of_snow ===
{ times("signal-snowman") == 0:
  ... signal-snowman 8
}
Prewitt: There is a gentleman there with his arm out. #hold
Laurie: He's made of snow, dear.
... 2
Prewitt: He has been waiting some time.
-> little_windows

=== little_windows ===
{ on_road("Guilford Street") or on_road("Guilford Place"):
  ... street-lambs-conduit-street 30
}
{ on_road("Lamb's Conduit Street"):
  Prewitt: The little windows are open.
  Laurie: All of them.
  ... 2
  Prewitt: Anybody might see in.
}
-> looking_for_somebody

=== looking_for_somebody ===
{ not thirty_yards and not on_road("Great Ormond Street") and not on_road("Queen Square") and not on_road("Boswell Street"): -> thirty_yards }
-> that_is_where_he_goes

=== that_is_where_he_goes ===
... 5
Laurie: He's looking for somebody, my lodger. That's where he goes. #hold
... exactly 3 #hold
Prewitt: And does he find them? #hold
... exactly 5 #hold
Laurie: I'll let you know.
-> to_queen_square

=== to_queen_square ===
{ on_road("Theobalds Road") or on_road("Drake Street") or on_road("Procter Street") or waits > 29: -> turn_round }
{ on_road("Queen Square") or on_road("Boswell Street"): -> a_camel }
~ waits = waits + 1
... street-queen-square 25
-> to_queen_square

=== a_camel ===
... 1
Prewitt: I failed something here.
Laurie: What was it?
Prewitt: A camel.
... 2
-> turn_round

=== turn_round ===
~ waits = 0
~ turns = times("savoy")
~ no_goal("street-guilford-street")
~ no_goal("street-queen-square")
* Left Theobalds Road, turn round, left Drake Street. #call
  Prewitt: Carry on. #again
* Left, and round by Harpur Street.
  ~ helped = true
  Prewitt: One does not go round by Harpur Street.
* ... #8s
  ~ helped = true
- { helped:
  Laurie: Ah— Theobalds! Turn round! Oh, I'm streaming.
  Prewitt: You ought to be in bed.
  Laurie: We've only just met.
}
~ helped = false
~ goal("do savoy Left Theobalds Road, turn round, left Drake Street")
{ on_road("Queen Square") or on_road("Boswell Street"): -> your_scarf }
-> to_the_hole

=== your_scarf ===
... 4
{
- laurie_scarf == "corgi":
  Prewitt: There is a dog on your scarf. In a crown.
  Laurie: It was a present.
  Prewitt: From a child?
  Laurie: You'd think so.
- laurie_scarf == "rainbow":
  Prewitt: That is a very cheerful scarf.
  Laurie: He said that, when he gave it me.
  Prewitt: Then he is a man of taste.
- laurie_scarf == "grey":
  Prewitt: That is a good plain scarf.
  Laurie: It was four pounds more than he had.
  Prewitt: Then who made it up?
  Laurie: Eyes on the road, driver.
- laurie_scarf == "yellow":
  Prewitt: That scarf is a disgrace.
  Laurie: I had it off Fagin.
  Prewitt: So did my lodger. #hold
  Laurie: He must have had a stall.
- else:
  Prewitt: Your scarf has no verb.
  Laurie: I was told I could put one in.
  Prewitt: And have you?
  Laurie: Years ago.
}
{ cold_hands: -> do_you_dance }
-> to_the_hole

=== to_the_hole ===
{
- on_road("Theobalds Road") or on_road("Drake Street") or on_road("Procter Street"):
  -> filled_in
- on_road("High Holborn") or on_road("St Giles High Street") or on_road("Earnshaw Street") or on_road("Charing Cross Road") or waits > 29:
  -> bloomsbury
}
~ waits = waits + 1
... street-theobalds-road 25
-> to_the_hole

=== filled_in ===
{ times("signal-patch") == 0 and on_road("Theobalds Road"):
  ... signal-patch 8
}
{ on_road("Theobalds Road"):
  Prewitt: They have filled it in. I did ask.
- else:
  Prewitt: That was the hole, driver. They have filled it in. I did ask.
}
{ times("savoy") == turns and on_road("Theobalds Road"):
  ... savoy 20
}
{
- times("savoy") > turns:
  -> five_point_nine
- on_road("Theobalds Road") or on_road("Drake Street"):
  -> saw_nothing
}
-> bloomsbury

=== saw_nothing ===
Ivy: I'm waiting for a bus. I saw nothing. #outside
-> bloomsbury

=== five_point_nine ===
... 1
Ivy: Five point nine. #outside
* What was wrong with it?
  Ivy: You looked pleased. #outside
* [Look less pleased.]
  Ivy: Too late. #outside
* ...
  Ivy: You looked pleased. #outside
- -> bloomsbury

=== bloomsbury ===
~ waits = 0
~ no_goal("savoy")
... 1
* Forward Procter Street, right High Holborn. #call
  { called() > 4: Prewitt: Mr Noakes never got this far. | Prewitt: Carry on. #again }
* Straight on, by Bloomsbury Way.
  ~ helped = true
  Prewitt: That is how one ought to go. #again
* ... #8s
  ~ helped = true
- { helped and (five_point_nine or saw_nothing):
  Ivy: Right at the bottom. And point your wheels. #outside
  Prewitt: Madam, this is an examination.
  { five_point_nine: Ivy: I know. I've marked it. #outside | Ivy: I know. I'm still waiting. #outside }
}
{ helped and not five_point_nine and not saw_nothing:
  Laurie: Ah— Holborn!
  Prewitt: Bless you. #again
}
~ helped = false
~ goal("do street-high-holborn Forward Procter Street, right High Holborn")
{ not took("high-holborn"):
  ... street-high-holborn 75
}
~ shy = false
~ reds = times("red-light")
... stopped 10
~ no_goal("street-high-holborn")
-> red_light

=== red_light ===
~ at_red = stopped()
{
- at_red:
  ~ sound("a-hand-being-taken-back")
  ... 1
  Laurie: You've let go.
  Prewitt: It is a red light.
- times("red-light") > reds:
  Laurie: That was red, and you never let go.
  Prewitt: I was not given time.
- else:
  ~ sound("a-hand-being-taken-back")
  ... 1
  Laurie: You've let go.
  Prewitt: I thought that it was going to change.
}
Laurie: There's nobody looking.
... 2
Prewitt: There was always somebody looking. It was generally me. #hold
... 5 #hold
{ at_red and stopped(): -> stopped_stopping }
{ at_red or times("red-light") == reds:
  ~ sound("a-hand-being-put-back")
}
-> cold_hands

=== stopped_stopping ===
* [Go through it.]
  ... 2
  Prewitt: That was red, driver.
  ... 3
  Prewitt: There is another at Endell Street.
* [Wait for green.]
  ... 8
  Prewitt: Green. You may have it back.
* ...
  ... 6
  Prewitt: Green, driver. Mr Beckford, you may have it back.
- ~ sound("a-hand-being-put-back")
-> cold_hands

=== cold_hands ===
... 5
Prewitt: You have very cold hands, Mr Beckford.
Laurie: I've only the one. You've got the other.
{ not your_scarf and not been_past("shaftesbury-theatre") and not took("st-giles-high-street"): -> your_scarf }
-> do_you_dance

// Arthur Street is a hundred and fifty yards past the theatre, and it has to be called first.
=== do_you_dance ===
{ near("shaftesbury-theatre") or been_past("shaftesbury-theatre") or took("st-giles-high-street"): -> formerly }
... 6
Prewitt: Do you dance?
Laurie: I did. The knee went.
Prewitt: Which?
Laurie: The left.
... 1
Prewitt: Then we shall go round to the right.
-> formerly

=== formerly ===
{ took("earnshaw-street") or took("charing-cross-road"): -> a_note }
{ not took("st-giles-high-street") and not took("earnshaw-street"):
  ... street-st-giles-high-street 60
}
* Right Arthur Street, left New Oxford, left Charing Cross. #call
  ... 2
  Prewitt: Carry on. #again
* Straight on, Denmark Street.
  ~ helped = true
  Prewitt: One has tried that.
* ... #8s
  ~ helped = true
- { helped:
  Laurie: Ah— Arthur Street!
  Prewitt: Bless you. #again
  ... 1
  Prewitt: What did you say?
}
~ helped = false
~ goal("do street-charing-cross-road Right Arthur Street, left New Oxford, left Charing Cross")
-> to_the_sign

=== to_the_sign ===
{ took("earnshaw-street") or took("charing-cross-road") or waits > 29: -> a_note }
~ waits = waits + 1
... street-earnshaw-street 25
-> to_the_sign

=== a_note ===
~ waits = 0
{ took("earnshaw-street"):
  Prewitt: "Earnshaw Street. Formerly Arthur Street."
- else:
  Prewitt: They have put a sign on it. "Earnshaw Street. Formerly Arthur Street."
}
... 3
Prewitt: Somebody has left me a note. #hold
Laurie: Who's it from?
... 2
Prewitt: Camden.
-> to_the_buses

=== to_the_buses ===
{ took("charing-cross-road") or waits > 29: -> wrong_year }
~ waits = waits + 1
... street-charing-cross-road 25
-> to_the_buses

=== wrong_year ===
~ no_goal("street-charing-cross-road")
... 1
{ took("earnshaw-street") or took("new-oxford-street"):
  Laurie: This is the wrong way, you know. It's all buses.
  Prewitt: It is the right way. It is the wrong year.
  ... 3
}
Prewitt: I sat down here, in October.
* { not stopped_for_hat } This cab went round you, sir.
  Prewitt: On which side?
  ... 2
  Prewitt: It matters, driver.
* { stopped_for_hat } I stopped for you, sir.
  Prewitt: In a bus lane?
* ...
  Prewitt: There was an hour left over. Nobody was using it.
- -> arriving

=== arriving ===
Prewitt: Now. Right, Sutton Row.
-> kerb

=== kerb ===
~ sound("a-stopwatch-stopping")
~ sound("four-hundred-pairs-of-rabbit-ears-flashing")
Lad: Flashing ears, gents! Last pair! #outside #shout
... 1
Prewitt: He has seen. #whisper #scared
Laurie: Seen what?
... 2 #hold
Prewitt: Us. #whisper #hold
Lad: Last pair. Fiver. #outside
* You've got a suitcase full.
  Lad: Last pair I've got in me hand. #outside
* ...
  Lad: They do flash. #outside
- ~ sound("five-pounds-changing-hands-very-quickly")
Laurie: A fiver? For those?
Prewitt: One does not haggle. #whisper
~ looks("laurie", "pink ears flashing")
... 1
Lad: Suits you, that. #outside
... 3
Prewitt: He did not say anything.
Laurie: He said it suits me.
... 3
Laurie: Do they turn off?
Lad: You'd think so, wouldn't you? #outside
... 1
Laurie: Do I look a fool?
Prewitt: You look like a level crossing.
... 3
-> the_bollards

=== the_bollards ===
Nigel: It's cancelled. Nobody's cancelled the bollards. #outside
* So what are you guarding?
  Nigel: The cancellation. #outside
* It used to go through.
  Nigel: Not since 2009. #outside
* ...
  Nigel: That was a bus lane you came down. It stays with you, that. #outside
- Laurie: It's only fifty yards.
Nigel: If I move it for you I've got to move it for everybody. #outside
... 1
Prewitt: Quite right. Again, please.
Nigel: If I move it for you. I've got to move it for everybody. #outside
Prewitt: Well? #again
... 5 #hold
~ sound("one-pair-of-boots-turning-all-the-way-round-in-the-snow")
... 3 #hold
Nigel: All right. I'll move it for everybody. #outside
~ sound("a-bollard-coming-out")
... 3
Prewitt: I stand here, you know. At night.
~ sound("a-bollard-coming-out")
Laurie: What for?
Prewitt: I'd only turned round for a minute.
~ sound("a-bollard-coming-out")
... 4 #hold
Laurie: He'll turn up.
... 2 #hold
Prewitt: I did not say "he". #whisper
Laurie: No. Nor did I. #whisper
~ sound("the-last-bollard-coming-out")
... 4 #hold
Prewitt: Do you think he will?
... 3 #hold
Nigel: I've had this in the van since 1994. It's still got the film on. #outside
~ sound("the-film-peeling-off-a-sign")
~ cue("sutton", true)
... 2
Nigel: "Road open." #outside
... 5
Man: Is this open? #outside
Nigel: It's open to everybody. #outside
~ sound("a-suitcase-with-bad-wheels-going-down-sutton-row")
... 3
-> END

// ---- When the drive butts in. One of them is out of the cab at the start, so these ask.

// When the cab stops, somebody might look in. Three times is enough for us to hear it. After High Holborn he has stopped minding.
=== on_stop ===
{ shy and hand_back < 3 and aboard("laurie") and aboard("prewitt"):
  ~ hand_back = hand_back + 1
  ~ sound("a-hand-being-taken-back-and-then-put-back")
  Prewitt: ... 3 #scared
}
-> DONE

=== on_hard_brake ===
{
- aboard("laurie") and aboard("prewitt"):
  { once:
    - Prewitt: You have made a mark on the road, driver. I have made one on the sheet.
    - Laurie: I've met your partition now. It's very nice.
  }
- aboard("laurie"):
  { once:
    - Laurie: Not yet. I've not got my face right.
  }
}
-> DONE

=== on_bump ===
{
- aboard("laurie") and aboard("prewitt"):
  { once:
    - Prewitt: That was the kerb. There is one on both sides.
    - Laurie: That's brought the knee out of retirement.
  }
- aboard("laurie"):
  { once:
    - Laurie: Mind the carrier bag. There's somebody in it.
  }
}
-> DONE

=== on_crash ===
{
- aboard("prewitt"):
  { once:
    - Prewitt: That is not the candidate's fault. ...No. It is.
  }
- aboard("laurie"):
  { once:
    - Laurie: Leave it. We'll come back for it in the spring.
  }
}
-> DONE

=== on_savoy ===
{ aboard("prewitt") and not took("theobalds-road") and not bloomsbury:
  { once:
    - Prewitt: Not yet, driver. One saves it for Theobalds Road.
  }
}
-> DONE

=== on_red_light ===
{
- stopped_stopping:
  { once:
    - Prewitt: I did not see that one, driver.
  }
- aboard("prewitt") and not bloomsbury:
  { once:
    - Prewitt: One marks that in the same colour.
  }
}
-> DONE

=== on_speeding ===
{ aboard("laurie") and aboard("prewitt"):
  { once:
    - Prewitt: We have been photographed. #scared
      Laurie: I hope they got the scarf.
  }
}
-> DONE

=== on_wrong_way ===
{ aboard("prewitt") and not to_the_buses:
  { once:
    - Prewitt: This is one way, driver. It is tonight, at any rate.
  }
}
-> DONE

=== on_smooth ===
{ aboard("laurie") and aboard("prewitt"):
  { once:
    - Laurie: I could take a hem up in this.
  }
}
-> DONE

// Nobody is ever going to have had enough tonight. Sending them on again starts their patience from the beginning.
// They only remark on it once the next street has been a long time coming. Until then it is the sat-nav that is lost, and not the driver.
=== on_lost ===
{
- aboard("prewitt") and aboard("laurie") and waits > 2:
  { once:
    - Prewitt: Go back to the last street you were sure of, driver.
    - Laurie: Is this us?
      Prewitt: No.
    - Prewitt: This is not on the run. I should like to know who lives here.
    - Prewitt: We are now merely out for a drive.
  }
- aboard("laurie") and not aboard("prewitt"):
  { once:
    - Laurie: Not this way. He'll be stood there thinking he's got the wrong night.
  }
}
{
- not is_yours_late:
  ~ strayed = true
  ~ reroute("cally-phone-box")
- not coram_street:
  ~ reroute("marchmont-street")
- else:
  ~ reroute("glass-theatre")
}
-> DONE

=== on_stuck ===
{ aboard("prewitt"):
  { once:
    - Prewitt: I have stopped the watch. One does not count a queue.
  }
}
-> DONE

=== on_street_new_oxford_street ===
{ aboard("laurie") and aboard("prewitt"):
  { once:
    - Prewitt: That is the umbrella shop.
      Laurie: I know. I've bought eleven.
  }
}
-> DONE

=== on_street_russell_square ===
{ aboard("laurie") and aboard("prewitt"):
  { once:
    - Prewitt: This is the Square, driver. #scared
      Laurie: It's all right. They've put a café in.
  }
}
-> DONE

=== resume ===
{ aboard("prewitt"): Prewitt: Carry on. #again }
-> DONE

=== lull ===
{
- aboard("laurie") and aboard("prewitt"):
  { once:
    - Laurie: What do you do with yourself, of an evening?
      Prewitt: I go out.
      Laurie: Anywhere nice?
      Prewitt: I could not tell you.
    - Laurie: You haven't asked me what I do.
      Prewitt: I took it that you were in scarves.
      Laurie: I dress actors. I can have a man out of a suit in forty-six seconds.
      ... 2
      Prewitt: Does he hang it up?
    - Laurie: Are you warm enough?
      Prewitt: You are the second man to ask me that today.
      Laurie: And are you?
      ... 2
      Prewitt: Not entirely.
      ~ sound("somebody-moving-up-three-inches")
    - Prewitt: Where do you live, Mr Beckford?
      Laurie: I've a room.
      Prewitt: Is it comfortable?
      Laurie: I've never slept in it.
    - Prewitt: Do you take pepper?
      Laurie: In everything.
      Prewitt: Then it is not only him.
    - Prewitt: Do you know any policemen, Mr Beckford?
      ... 1
      Laurie: Only the one.
  }
- aboard("laurie"):
  { once:
    - Laurie: Last year he shook my hand, and told me his name. I very nearly made one up.
    - Laurie: Not a mark on it, look. It's like somebody's ironed it.
    - Laurie: I might say, "Do you come here often?" He'd give me the dates.
  }
}
-> DONE

=== gives_up ===
{
- aboard("laurie") and aboard("prewitt"):
  Laurie: This'll do us, driver. We can walk it. He generally does.
- aboard("laurie"):
  Laurie: Never mind, driver. I'll run. I've done it before.
}
-> DONE
