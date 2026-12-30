// What a ride can ask about the drive, and what it can make happen.
// The tools add this file to every ride: you never INCLUDE it.
// The answers written here are only used when a ride is played outside the game.

// ---- Questions: use them in conditions, { late(): ... }

EXTERNAL late()
EXTERNAL lost()
EXTERNAL stuck()
EXTERNAL stopped()
EXTERNAL smooth()
EXTERNAL rough()
EXTERNAL bumps()
EXTERNAL crashes()
EXTERNAL mph()
EXTERNAL raining()
EXTERNAL snowing()
EXTERNAL foggy()
EXTERNAL hot()
EXTERNAL dark()
EXTERNAL satnav()
EXTERNAL near(place_)
EXTERNAL on_road(name_)
EXTERNAL been_past(place_)
EXTERNAL progress()
EXTERNAL time_for(seconds_)
EXTERNAL minutes_left()
EXTERNAL beating_satnav()
EXTERNAL month()
EXTERNAL going_to(place_)
EXTERNAL aboard(who_)
EXTERNAL fare()
EXTERNAL winning(goal_kind_)

=== function late() ===
~ return false
=== function lost() ===
~ return false
=== function stuck() ===
~ return false
=== function stopped() ===
~ return false
=== function smooth() ===
~ return true
=== function rough() ===
~ return false
=== function bumps() ===
~ return 0
=== function crashes() ===
~ return 0
=== function mph() ===
~ return 20
=== function raining() ===
~ return false
=== function snowing() ===
~ return false
=== function foggy() ===
~ return false
=== function hot() ===
~ return false
=== function dark() ===
~ return true
=== function satnav() ===
~ return false
=== function near(place_) ===
~ return false
=== function on_road(name_) ===
~ return false
=== function been_past(place_) ===
~ return false
=== function progress() ===
~ return 50
=== function time_for(seconds_) ===
~ return true
=== function minutes_left() ===
~ return 2
=== function beating_satnav() ===
~ return true
=== function month() ===
~ return 1
=== function going_to(place_) ===
~ return false
=== function aboard(who_) ===
~ return true
=== function fare() ===
~ return 9
=== function winning(goal_kind_) ===
~ return true

// ---- Orders: put them on their own line, ~ tip(5, "kept your mouth shut")

EXTERNAL tip(pounds_, why_)
EXTERNAL no_charge(why_)
EXTERNAL runner()
EXTERNAL leaves(thing_)
EXTERNAL mess(how_bad_)
EXTERNAL reroute(place_)
EXTERNAL sound(name_)
EXTERNAL sound_on(name_)
EXTERNAL sound_off(name_)
EXTERNAL goal(what_)
EXTERNAL no_goal(goal_kind_)
EXTERNAL looks(who_, how_)
EXTERNAL gets_in(who_)
EXTERNAL gets_out(who_)
EXTERNAL change_weather(weather_)

=== function tip(pounds_, why_) ===
~ return 0
=== function no_charge(why_) ===
~ return 0
=== function runner() ===
~ return 0
=== function leaves(thing_) ===
~ return 0
=== function mess(how_bad_) ===
~ return 0
=== function reroute(place_) ===
~ return 0
=== function sound(name_) ===
~ return 0
=== function sound_on(name_) ===
~ return 0
=== function sound_off(name_) ===
~ return 0
=== function goal(what_) ===
~ return 0
=== function no_goal(goal_kind_) ===
~ return 0
=== function looks(who_, how_) ===
~ return 0
=== function gets_in(who_) ===
~ return 0
=== function gets_out(who_) ===
~ return 0
=== function change_weather(weather_) ===
~ return 0

EXTERNAL did(what_)
EXTERNAL times(what_)
EXTERNAL took(street_)
EXTERNAL called()
EXTERNAL gentle()
EXTERNAL day_shift()
EXTERNAL clock()
EXTERNAL metres_left()

=== function did(what_) ===
~ return false
=== function times(what_) ===
~ return 0
=== function took(street_) ===
~ return false
=== function called() ===
~ return 0
=== function gentle() ===
~ return true
=== function day_shift() ===
~ return true
=== function clock() ===
~ return 720
=== function metres_left() ===
~ return 250

EXTERNAL props(things_)
EXTERNAL cue(id_, active_)
EXTERNAL tunnel(inside_)
EXTERNAL where_to(answer_)

=== function props(things_) ===
~ return 0
=== function cue(id_, active_) ===
~ return 0
=== function tunnel(inside_) ===
~ return 0
=== function where_to(answer_) ===
~ return 0
