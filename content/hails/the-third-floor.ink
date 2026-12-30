# title: The third floor
# about: Blessing cleans at the big green building by the river. She is not allowed to say so, and she has not said so.
# passengers: blessing
# from: vauxhall, albert-embankment, vauxhall-bridge
# to: street
# when: late, jan, feb, mar, apr, may, jun, jul, aug, sep, oct, nov, dec
# keeps: blessing_met, blessing_file

// She has signed something. She is half asleep, so it leaks. All of it is true, including the fridge.
// The man who waves is Dave, from the hut. She never knows his name and nobody tells her. He dies on 6 September.
// No company's name anywhere near him.

VAR blessing_met = false     // you have taken her home. She will tell you that you have never met
VAR blessing_file = false    // she has told you she took the file on the waving taxi out of the bin

{ blessing_met:
  -> never_met
- else:
  -> the_fridge
}

=== the_fridge ===
Blessing: Home, please. And don't ask where I've been. I've signed a thing. #tired
* You've just come out of MI6.
  Blessing: I came out of a door.
* I won't, then.
  Blessing: Good. It's disgusting in there. The state of the cups.
* ...
  Blessing: You see? They'd have you tomorrow.
- ... 20% 20
Blessing: They're not listening to your phone. Everybody asks me that. #hold
~ sound("an-enormous-yawn")
... 3 #hold
Blessing: It's the fridge. #tired
{ shuffle:
  - Blessing: They can read a newspaper from space. They can't find out who's had the milk.
  - Blessing: There's one with six passports. He can't work the dishwasher.
  - Blessing: They shred everything. I've seen a birthday cake go in.
}
... 45% 35
* And the lizards?
  Blessing: That's the third floor.
* So who shot Kennedy?
  Blessing: There's a mug I'm not to wash. That's the third floor.
* ...
  Blessing: I know that face. You want to ask me about the lizards. That's the third floor.
- ... 2
Blessing: I don't do the third floor.
... 70% 45
-> the_wave

=== never_met ===
Blessing: Home, please. We've never met. #tired
* How's the fridge?
  Blessing: What fridge?
* Pleased to meet you.
  Blessing: Very good. You've been practising.
* ...
  Blessing: That's it. That's how we've never met.
- ... 22% 20
Blessing: They've got a leak. They've had everybody in, one at a time.
* It's you, isn't it?
  Blessing: Me? Who would I tell?
* What did they ask you?
  Blessing: Did I ever talk to taxi drivers. I said, I get the bus.
* ...
  Blessing: Yes. That's what all the others said.
- ... 2
Blessing: It's the dishwasher. I showed them the bucket.
... 72% 60
{ month() < 9 or blessing_file:
  -> the_file
- else:
  -> the_wave
}

// The first time she tells you about him. From September he has stopped.

=== the_wave ===
{ month() < 9:
  Blessing: There's a taxi goes by every night, and he waves at us. They've opened a file.
- else:
  Blessing: There was a taxi used to go by every night, and he'd wave at us. He's stopped.
}
* Does anybody wave back?
  { month() < 9:
    Blessing: I'm only doing the windows. If the cloth goes side to side, it goes side to side.
  - else:
    Blessing: I was only doing the windows. If the cloth went side to side, it went side to side.
  }
* Who is he?
  { month() < 9:
    Blessing: They've had four meetings. They think he's Belgium.
  - else:
    Blessing: They never found out. They'd got as far as Belgium.
  }
* ...
  Blessing: You know him. Don't tell me. I'd have to tell somebody.
- { month() > 8:
  ~ blessing_file = true
  ... 3 #hold
  Blessing: They've closed the file. I put it in the bin myself.
  ... 3 #hold
  Blessing: I took it out again.
}
-> kerb

// The next time. Before September they are watching him. After it, she has the file at home.

=== the_file ===
{ month() < 9:
  Blessing: That taxi, the one that waves. They've put a man at the window to watch him.
  ... 3 #hold
  Blessing: Now he waves as well.
- else:
  Blessing: You know that file I haven't got? It's eleven photographs of a hand.
}
* What do they make of him?
  { month() < 9:
    Blessing: They've got one team on the left hand and one on the right.
  - else:
    Blessing: It says, "Male. Cheerful."
  }
* What's it got to do with you?
  { month() < 9:
    Blessing: I hold the binoculars. The man's only got two hands.
  - else:
    Blessing: Nothing. I've signed to say I burnt it.
  }
* ...
  { month() < 9:
    Blessing: You're smiling. I'll have to put that down.
  - else:
    Blessing: No. I didn't say hand.
  }
- { month() > 8:
  ... 3 #hold
  Blessing: I've got the best one on my fridge.
}
-> kerb

=== kerb ===
{ never_met:
  -> the_bus
- else:
  -> the_butter
}

=== the_butter ===
Blessing: This is me. You never saw me.
* Never saw who?
  Blessing: Very good. Tomorrow, I'm telling you.
* Your pass is showing.
  Blessing: That's my gym.
* ...
  Blessing: That's it. Like that.
- ~ blessing_met = true
~ tip(3, "nothing. She was never here")
~ gets_out("blessing")
... 4
Blessing: You're out of butter. #outside
~ leaves("a flask, and a form saying you never found it")
-> END

=== the_bus ===
Blessing: This is me. I got the bus.
* What number?
  Blessing: That's good. They'll ask me that.
* There isn't one at this hour.
  Blessing: Then I'm still at work.
* ...
  Blessing: And it was very quiet.
- ~ tip(3, "the bus")
~ gets_out("blessing")
... 4
{ shuffle:
  - Blessing: You got the butter, then. #outside
  - Blessing: Eat that yoghurt. It goes off Thursday. #outside
  - Blessing: It does go off, you know. The little light. When you shut it. #outside
}
~ leaves("a mug, with a note on it: not to be washed")
-> END

=== on_hard_brake ===
Blessing: I'm awake! I've done the stairs! #shocked
-> DONE

=== on_savoy ===
Blessing: They do that, to see if they're followed. You looked very natural.
-> DONE

=== lull ===
{ once:
  - Blessing: They all say "Good morning, Blessing." Then they jump, because they're not supposed to know.
}
-> DONE

=== on_stuck ===
{ once:
  - Blessing: Why've we stopped? Don't look round. ...No, it's all right. It's a bin. #tired
  - Blessing: I'm not asleep. I'm not saying anything. That's different. #asleep
}
-> DONE
