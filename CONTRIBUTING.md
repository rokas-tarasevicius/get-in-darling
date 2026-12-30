# Helping with Get In, Darling

**You do not have to write code.** The most useful thing is to look at a street you know and say what is wrong with it: [this building is wrong](../../issues/new?template=wrong-building.yml). If something stops working, [this form](../../issues/new?template=something-broke.yml) asks what we need to know.

## If you want to change something

```sh
npm install
npm run dev         # the game, at the address it prints
npm run check       # types, the rules between folders, and the tests
```

1. Read [the architecture](docs/ARCHITECTURE.md) first, then the document for the part you want to change. The one rule that everything hangs on: `src/sim`, `src/map`, `src/story` and `src/game` run without a browser, so they never touch the page, the picture or the sound, and never ask the clock or `Math.random()`. `npm run check` finds it when they do.
2. For anything big, open an issue before you start. It would be a pity to do the work twice.
3. One pull request for one thing. Say what changes for the player, how you tried it, and add a picture from before and after if one can see it.
4. **Look at it in the game.** `npm run shot -- --at soho --time 23:40 --weather rain --out picture.png` takes a picture with the real graphics chip, and `npm run bot -- --shift jan-night --seed 7` drives a whole shift and prints it as a script.

## What we may use

- Code and material of your own, or under CC0, CC BY, CC BY-SA, MIT, Apache, BSD, OFL, the Open Government Licence or the ODbL. Every outside file needs a line in `public/credits.json`: name, author, source, licence. `npm run rights` says what is missing.
- Photographs: your own, or from Mapillary, Panoramax, Geograph or Wikimedia Commons, with the photographer's name.
- **Nothing from Google, Apple or Bing.** No street pictures, no aerial pictures, no 3D cities, not even to look something up.
- No recognisable people and no number plates.

What you send in is published under the terms of the folder it goes into: [LICENCES.md](LICENCES.md).

## The story

The story and the characters are not open for other works, and the year is finished: twelve months whose rides lean on each other. Mistakes in it are welcome as an issue: a street that does not exist, a turn that cannot be made, a word nobody in London would say.
