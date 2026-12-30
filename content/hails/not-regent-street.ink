# title: Not Regent Street
# about: A memory champion keeps everything he knows in the streets of London, and he has lost somebody's name.
# passengers: memory-man
# cast: Man = memory-man
# from: museum, station
# to: station, museum
# when: day
# keeps: memory_judith

// Soft, precise, haunted. He is walking round it all as he talks, and he flinches.
// Her name is his mother's name, so he has filed it where he never goes. Nobody explains that. You can send him there.

VAR memory_judith = false      // true once he has got her name back. The next time, she has moved in
VAR found_her = false          // this ride only: you sent him down the Haymarket and he went

{ memory_judith: -> all_shops | -> the_system }

=== the_system ===
~ goal("avoid street-regent-street Anywhere but there")
Man: Not Regent Street, if you don't mind. I keep my divorce on Regent Street.
* You keep your what?
  Man: It's a system. You put things in places. Then you go round, and there they are.
* Is that a medal?
  Man: Memory. You put things in places. Then you go round, and there they are.
* ...
  Man: It's how it's done. You put things in places. Then you can't lose them. #sad
- Man: There's a giraffe at Marble Arch. He's the seven of clubs.
... 30% 30
{ shuffle:
  - Man: I put a lobster on the divorce, to cover it up. Now it's a divorce and a lobster.
  - Man: Nelson's got my PIN. He's only got the one hand, so nothing goes above five.
  - Man: I can't go to Kew. Kew's just Belgium. Every king. #tired
}
... 50% 40
-> lost_her

=== lost_her ===
Man: I've lost somebody's name. It's never happened before. #scared
Man: She shuffles the cards for us. I did forty packs. Then she said, "What are you doing Sunday?"
* What did you say?
  Man: I said, "Six of diamonds."
* Where did you put her?
  Man: I must have put her somewhere. I've done Piccadilly. I've done the Strand twice.
* ...
  Man: I've been up all night looking. I did the whole of the Circle Line, in slippers.
- Man: I've looked everywhere. Not the Haymarket. The Haymarket's my mother.
... 72% 45
Man: She said the king of hearts hasn't got a moustache. Thirty years I've known him. I'd never looked.
-> kerb

=== all_shops ===
Man: You can go down Regent Street, if you like. Judith's had it cleared. #happy
* Where's the divorce gone?
  Man: Slough. She found it a unit.
* You got her name back, then.
  Man: Judith. Judith. It's in all the windows. #happy
* ...
  Man: I walked down it on Friday. I went the whole way, with my eyes open.
- Man: It's all shops! Did you know that? #shocked
... 35% 35
Man: I came ninth on Saturday. I got to Marble Arch, and she was feeding the giraffe.
* Sorry to hear that.
  Man: He'd never been fed. Twenty years. I felt dreadful.
* What does he eat?
  Man: Clubs, it turns out. That's how I came ninth.
* ...
  Man: She'd brought him a bucket. #happy
- ... 65% 45
Man: My mother's coming to meet her today. Judith, this is Judith. I've only got the one street. #scared
-> kerb

=== kerb ===
{ all_shops: -> both_of_them | -> waving }

=== waving ===
~ memory_judith = true
Man: That's her. By the doors. She's waving at me. #scared
* Try the Haymarket.
  Man: ... 4 #scared
  Man: It's raining. There's my mother. "You'll catch your death," she says. #whisper
  ... 2
  ~ found_her = true
  Man: They're both Judith. #shocked
* Just ask her.
  Man: I'm wearing a medal! #shocked
* ...
  Man: I'll say, "Hello, you." People do. I've seen them.
- ~ gets_out("memory-man")
... 3
{ found_her:
  ~ tip(10, "going down the Haymarket with him")
  Man: Judith! #outside #shout #happy
  ... 3
  Man: She said, "You remembered!" I said, "Well. It's a system." #outside #smug
- else:
  { did("street-regent-street"):
    ~ tip(2, "he had his eyes shut")
  - else:
    ~ tip(4, "not going down Regent Street")
  }
  Man: Hello! It's me! #outside #happy
  ... 3
  Man: It's Judith! It was on the Haymarket! #outside #shocked
}
-> END

=== both_of_them ===
Man: There they are. By the doors. They've both got the same coat. #scared
* Which one's which?
  Man: One of them's holding a bucket.
* You'll be fine.
  Man: I've got forty packs of cards in my head, and I don't know what to do with my arms.
* ...
  Man: You could come in. You could stand between them.
- ~ tip(5, "getting him to both of them")
~ gets_out("memory-man")
... 3
Man: Judith! #outside #happy
... 2
Man: No. Sorry. Judith. #outside
-> END

=== on_street_regent_street ===
{ not all_shops:
  Man: Don't look. That's the solicitor, in the toyshop window. He's got a train going round him. #scared
}
-> DONE

=== on_street_haymarket ===
{ not all_shops: Man: I've got my eyes shut. Say when. #scared }
-> DONE

=== on_near_marble_arch ===
Man: There he is. Hello. Seven of clubs.
-> DONE

=== on_hard_brake ===
Man: Oh! That's all of Holborn on the floor.
-> DONE

=== on_stuck ===
{ once:
  - Man: I've had to stop as well. There's a whale across Kingsway. He's the ace of spades.
  - Man: I could learn a pack of cards while we wait. ...There.
}
-> DONE

=== lull ===
{ once:
  - Man: Don't tell me your name. I'd only have to put you somewhere.
  - Man: I keep my first phone number on Tower Bridge. I rang it once. A man said, "Not you again."
}
-> DONE
