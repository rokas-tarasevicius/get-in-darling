# title: Size five
# about: Jackie has found a pair of pink slippers beside Dave's bed. She is not cross. She would just like to know.
# passengers: jackie, reet
# doing: At the hatch, with a carrier bag
# months: sep
# shift: night
# order: 3

// Reet gave them to him in June, when somebody had shrunk his shoes. (It was his ankles.)
// The form is the one from St Thomas'. By day she shows it to you in the cab. By night this is where you see it.
// On the back it says "Don't tell Reet". Jackie does not tell her. An Argos slip and a hospital form are both filled in with a very small pen.
// Jackie does not leave gaps. Where there is one, leave it.

VAR dave_told = false      // from the hut in August: you told him to let them look

Jackie: I'm not stopping. I'll just ask you, and then I'll go. #outside
~ sound("a-carrier-bag")
... 1
Jackie: These were by his bed. Pink. Size five. #outside
... 4
Jackie: I'm not cross. We've been divorced twelve years. I'd only like to know who she is. #outside
... 3
Reet: They're mine.
... 4
Jackie: Right. #outside
Reet: No! No. He couldn't get his shoes on.
... 2
Reet: He'd took them off in here, and they wouldn't go back on. I give him mine to go home in.
... 3
Jackie: Somebody'd shrunk them. #outside
Reet: That's what he said.
Jackie: He rang me up about it. He wanted to know, had I had a key cut. #outside #laugh
... 3
Jackie: He's gone right through these. Look. He's been to the shops in them. #outside
... 3
Reet: You'll have a tea. You're not having it in paper.
~ sound("the-tea-urn")
... 1
Jackie: Quick. Read that. It was in his good trousers. #outside #whisper
~ sound("a-form-being-unfolded")
... 1
Jackie: He went to Tommy's, the Tuesday before. He told me he was in Argos. #outside #whisper
Jackie: That's his writing. "Left arm?" No. "Chest?" No. "Breathless?" No. #outside #whisper
Jackie: So they gave him the fourth of October. #outside #whisper
* Somebody should have—
  Jackie: Don't you dare. He did that. #outside #whisper
* ...
  Jackie: I can hear you thinking it. Don't you dare. He did that. #outside #whisper
- ... 2
{ dave_told:
  Jackie: That's you, on the back. "Butter said go. Butter's all right." #outside #whisper
  ... 4
}
Jackie: And underneath. "Don't tell Reet." #outside #whisper
... 1
Reet: Here we are. What's that you've got?
... 2
Jackie: It's from Argos. #outside
Reet: What did he get?
... 5
Jackie: Nothing. He'd filled it in wrong. #outside
-> END
