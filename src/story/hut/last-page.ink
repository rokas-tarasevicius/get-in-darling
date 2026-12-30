# title: The day after
# months: dec
# finale: yes
# passengers: reet, laurie, prewitt, yusuf
# keeps: run_kept_by

VAR run_kept_by = "nobody"

Reet: Cabbies only through here. Mind the step, you two.
Laurie: I've brought the calendar.
Prewitt: A kitten. In a boot.
Laurie: It's been the first for a long time, Arthur.
Prewitt: Well. Let's see what's on the second.
~ sound("paper-tears")
... 3
Prewitt: Straighten your badge, Mr Miah.
Yusuf: Yes, sir.
Laurie: All that way tonight. Who's going to remember the run?
* Yusuf.
  ~ run_kept_by = "yusuf"
  Yusuf: Leave on left Caledonian Road.
* Imogen.
  ~ run_kept_by = "imogen"
  Reet: She'll only put it on a map.
* I'll keep it.
  Reet: Once a year. Keep your hand in.
* ...
  Laurie: Just between us, then.
- ... 2
Yusuf: I'll see you all home. Bags in the front, please.
... 3
Yusuf: Percy Circus. On the left.
Prewitt: Put your hand out, driver.
... 2
Prewitt: Well done. Be lucky.
... 3
Yusuf: Where to?
* Home.
  ~ where_to("home")
* Just drive.
  ~ where_to("drive")
* Go round again.
  ~ where_to("again")
* ...
  ~ where_to("silence")
- -> END
