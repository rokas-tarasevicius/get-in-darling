# title: Half each
# about: Stan and Barbara divided everything fairly, including London. This is not his side of it.
# passengers: stan
# to: street, restaurant, market
# when: weekend

// Never a park. She got the parks.

Stan: If I duck, just keep driving.
* Who are we hiding from?
  Stan: Nobody. Eyes front.
* Fair enough.
  Stan: Don't you want to know why?
* ...
  Stan: You'd have been good in the war.
- ... 15% 20
-> the_divorce

=== the_divorce ===
Stan: The divorce was very fair. Half each. Then we got to London.
* You split London?
  Stan: A to Z and a ten pence piece. Street by street.
* Who got Oxford Street?
  Stan: Neither of us wanted it. It went to charity.
* ...
  Stan: Well, you can't both have it. You'd keep bumping into each other.
- ... 6
Stan: I got the river. She got the bridges. It's been a bastard. #clean I got the river. She got the bridges. It's been murder.
... 42% 40
{
- raining():
  Stan: If it rains, I'm allowed under her awnings. We shook on it.
- else:
  { shuffle:
    - Stan: We sent the solicitors to look at the Barbican. They've not come out.
    - Stan: She got the parks. I got the dog. Nobody thought that through.
  }
}
... 12
Stan: We were up till four, tossing a coin. Got a curry in.
... 2 #hold
Stan: Best night we'd had in years.
... 80% 50
Stan: This is all hers, round here. I'm only passing through. Most weekends.
-> kerb

=== kerb ===
Stan: Right. This bit's mine. Both pavements.
... 2
Stan: That's her. That's Barbara. #whisper
* Shall I keep driving?
  Stan: Yes. No. Hang on.
* Aren't you going to duck?
  Stan: Not on my own side.
* ...
  Stan: Don't look. You looked.
- Stan: What's she doing on my side?
... 3
Stan: She's ducked. #happy
~ leaves("half an A to Z")
-> END

=== on_savoy ===
{ the_divorce: Stan: Lovely. That was nearly her dentist. }
-> DONE

=== on_stuck ===
{ the_divorce:
  { once:
    - Stan: We never did the traffic. We both said, "No, you have it."
    - Stan: I can only stop here till ten past. It's in the agreement.
  }
- else:
  { once:
    - Stan: Not here. I'm not allowed to stand still, round here. #whisper
    - Stan: You're doing that thing where you don't ask. Keep doing it.
    - Stan: You could go round the block. Only not that side of it.
  }
}
-> DONE
