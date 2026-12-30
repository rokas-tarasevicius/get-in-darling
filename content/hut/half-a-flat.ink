# title: Half a flat
# about: On Fridays Terry puts a tie on and becomes the rent man. He is not responsible for the other driver.
# passengers: terry, reet
# doing: Putting a tie on
# months: jan
# order: 2

// He really is two people, and he believes in both. The one in the tie is a stickler, and he drinks Terry's tea. The other one is on your side.
// Reet's question about Brenda is the only one he does not answer. Shelley is his daughter. She mends the cab, and talks like a consultant.
// In December the tie is yours, and so is the tea.
// If you had the day shift you may have eaten that sandwich yourself this afternoon, or sat on it. It is news to Mr Noakes, and he dreads telling the other one.

VAR noakes_sandwich = "there"     // from three-hundred-and-twenty-one: "there", "eaten" or "sat on"

~ sound("somebody-knocking-on-the-table")
... 1
Terry: Good evening. I've come about the rent.
* You're sat next to me, Terry.
  Terry: It's Mr Noakes, with the tie on.
* How much is it?
  Terry: Twenty pound a shift. I only collect it.
  Reet: It's Friday. He puts a tie on, he's the rent man. Go along with it.
* ...
  Reet: It's Friday. He puts a tie on, he's the rent man. Go along with it.
- Reet: That's Butter. First year on the road. Butter boy, butter girl, I haven't got time for both.
Terry: And is that a surname?
... 1
Terry: You've got half a cab. In the trade that's called half a flat.
~ sound("mr-noakes-helping-himself-to-terrys-tea")
... 1
Reet: That's Terry's, that tea.
Terry: He won't mind.
Terry: You don't move the seat. You don't touch the radio. Any complaints about the other driver?
* { noakes_sandwich == "there" } He's left half a sandwich in the door.
  Terry: So I've heard. I'm told he's slovenly.
* { noakes_sandwich == "eaten" } He left half a sandwich in the door. I ate it.
  Terry: ... 2 #shocked
  Terry: I'll have to break it to him.
* { noakes_sandwich == "sat on" } He left half a sandwich in the door. I've sat on it.
  Terry: ... 2 #shocked
  Terry: I shan't tell him. He had plans for that.
* It comes back with no charge in it.
  Terry: He's been spoken to.
* ...
  Terry: No. People don't like to say.
- Terry: Between you and me, I wouldn't lend him a bicycle.
~ sound("a-tie-coming-off")
... 2
Terry: What did he want? #whisper
Reet: Twenty pound.
Terry: Twenty pound! The heater only works in July! #shocked
Terry: I asked my Shelley to look at it. She asked was there somebody she could ring for me.
... 1
Terry: Who's drunk my tea?
Reet: Who d'you think?
Terry: He's got a nerve! Did he say anything about me?
* He says you're slovenly.
  Terry: Did you see his collar?
* Not a word.
  Terry: No. He wouldn't. Not to my face.
* ...
  Terry: He did, then. #sad
- Terry: Well, I shan't miss him. It's in the window. Twenty-six and a half thousand.
Terry: Soon as it goes, it's me and Brenda in Nerja.
Reet: You had a man here Tuesday with the money on him.
Terry: He wanted to serve gin out of it. He had no socks on, Reet.
Reet: Have you told Brenda it's for sale?
... 3
Terry: George, Butter. On the door at the Savoy. You want to ask after his knees.
Terry: It takes ten minutes. Then he'll whistle you up a Heathrow.
Reet: That's two teas and a bread pudding, Terry.
Terry: One of them teas was his!
Reet: Well, get him back.
Terry: You've just missed him.
-> END
