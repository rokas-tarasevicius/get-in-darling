# title: More normally
# about: She has all six numbers in her hands and has left a man standing at her till with a leg of lamb.
# passengers: lottery-woman
# cast: Woman = lottery-woman
# from: shop, street
# to: street
# goal: smooth 0.6 Normally
# once: yes

// She hardly moves her lips. If she breathes out it might not be true. She only breathes on the last line.

Woman: Drive normally. #whisper
* I am.
  Woman: More normally. #whisper
* Are you all right?
  Woman: I don't know yet. Drive normally. #whisper
* ...
  Woman: Good. Like that. Only more normally. #whisper
- ... 1
Woman: If I die in this cab, I'm going to be fuming. #whisper
... 22% 30
Woman: I've walked out on a queue. I said I was checking a price. #whisper
... 1
Woman: There's a man still stood there with a leg of lamb. #whisper
* What's that you're holding?
  Woman: What's what? #scared #whisper
* Shall I take you back?
  Woman: Don't you dare. #whisper
* ...
  Woman: Don't look at my hands. Look at the road. #whisper
- ... 2
Woman: It's all six. I've got my thumb over how much. #whisper
-> all_six

=== all_six ===
... 48% 35
{ shuffle:
  - Woman: I sold it to myself. I said, "Good luck." I didn't mean it. #whisper
  - Woman: The machine plays a little tune. I turned round to see who'd won. #whisper
}
* Go on. Move your thumb.
  Woman: I can't. It's gone stiff. #whisper
* What'll you do with it?
  Woman: I've been thinking about that lamb. #whisper
* ...
  Woman: One of us should breathe. You do it. #whisper
- ... 76% 50
Woman: They're my husband's numbers. He'd never say what they were. #whisper
* Birthdays, usually.
  Woman: That's what I said. He went ever so red. #whisper
* Does he still do them?
  Woman: He does the Thunderball now, I hear. #whisper
* ...
  Woman: That's what he said. Nothing. He went ever so red. #whisper
- ... 1
Woman: He went to Margate to look at a caravan. He's still looking. #whisper
-> kerb

=== kerb ===
Woman: Don't stop suddenly. Have we stopped? #whisper
... 3
Woman: They were her birthday. The woman with the caravan. #whisper
... 3 #hold
Woman: I kept them on. Out of spite. #whisper
... 3 #hold
~ tip(1, "the pound for the trolleys")
~ leaves("a name badge. Happy to help")
Woman: I'll have to get her something. #happy
-> END

=== on_bump ===
{ all_six:
  { once:
    - Woman: My thumb's moved. There's another nought. #shocked #whisper
    - Woman: There's another one. #scared #whisper
  }
}
-> DONE

=== on_hard_brake ===
{ shuffle once:
  - Woman: Normally! #scared
  - Woman: Is that normal? #scared #whisper
}
-> DONE

=== on_stuck ===
Woman: Nobody's moving. That's very normal. Well done. #whisper
-> DONE

=== on_crash ===
Woman: I'm alive. I'm fuming. #whisper
-> DONE

=== on_airborne ===
Woman: That was not normal. #whisper
-> DONE

=== lull ===
{ all_six:
  { once:
    - Woman: Don't be nice to me. I'll only want to give you some. #whisper
    - Woman: That queue'll be back to the yoghurts by now. #whisper
  }
}
-> DONE
