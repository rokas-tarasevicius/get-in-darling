# title: Number 23
# about: Ifeoma has the keys, a master's in what holds buildings up, and a flat behind a front door that is painted on.
# passengers: ifeoma
# from: station
# to: leinster-gardens
# when: sep
# once: yes
# keeps: ifeoma_met

// The house is real: two false fronts, put up in the 1860s to hide the railway. Cabbies know it. So may the player.
// Everything Julian told her about the flat is true.

VAR ifeoma_met = false         // you drove Ifeoma to a front door that is painted on

Ifeoma: Twenty-three, Leinster Gardens, please. I have the keys. #happy
* Twenty-three? You sure?
  Ifeoma: I am completely sure. I have paid two months up front.
* You've put a ribbon on them.
  Ifeoma: He did. The landlord. He is the nicest man in London.
* ...
  Ifeoma: I am shaking them so that you will ask.
- ... 20%
Ifeoma: "Own front door. Windows freshly painted. Extremely close to the Underground."
* Did you see inside?
  Ifeoma: On video. The signal went when he opened the door. I thought, good, thick walls.
* That one's just a front, love.
  Ifeoma: I have been told that everything here is narrow. I'm not a big person.
* ...
  Ifeoma: You think it is too cheap. So did my uncle. He wanted me to do law.
- ... 55% 75
Ifeoma: I start structural engineering tomorrow. Show me any house. I'll tell you what holds it up. #smug
-> kerb

=== kerb ===
Ifeoma: Would you wait? I'd like somebody to see me go in. #happy
~ gets_out("ifeoma")
~ ifeoma_met = true
... 2
~ sound("a-key-scratching-on-painted-wood")
... 4
Pizza Lad: Four pizzas for number twenty-three? #outside
... 3
Pizza Lad: Every time. #outside #tired
... 3
Ifeoma: That window is paint. The whole house is paint. It is holding up nothing. #outside
~ sound("a-train-going-by-behind-a-house")
... 4
Ifeoma: Hello? There is no flat. There is a train. #outside #angry
Julian: Oh, you poor thing. And how are you? #phone
... 3 #hold
* Hang up on him, love.
  Ifeoma: I nearly said, "Fine, thank you." #outside #shocked
* Give me that phone.
  Ifeoma: The driver would like a word. He says he's going into a tunnel. #outside
* ...
  Ifeoma: I said, "Fine, thank you." Why did I say that? #outside #cry
- ~ no_charge("there was nowhere to drop her")
... 3
Pizza Lad: D'you want a pizza? Nobody ever pays for these. #outside
Ifeoma: No, thank you. #outside #sad
... 4
Ifeoma: What kind? #outside
-> END

=== on_hard_brake ===
Ifeoma: That's a very good stop. I felt it go through the frame.
-> DONE

=== on_near_paddington ===
Ifeoma: That roof is wrought iron, 1854. I looked it up on the plane.
-> DONE

=== lull ===
{ once:
  - Ifeoma: He cried when I said I was alone. I said, sir, it is only a flat.
  - Ifeoma: My mother has told the whole church. They've seen the picture of the door.
}
-> DONE

=== on_stuck ===
{ once:
  - Ifeoma: A thing that is standing still is working very hard. That is the whole degree.
  - Ifeoma: Take your time. I have been coming here for four years.
}
-> DONE
