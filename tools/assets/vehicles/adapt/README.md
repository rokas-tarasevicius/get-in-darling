# London traffic

Run these commands at the repository root after installing the npm lockfile.
Use Python 3 with numpy, scipy, Pillow and fonttools, a C++17 compiler and Node.
The compiled visibility helper uses up to four threads.

```sh
python3 -B tools/assets/vehicles/adapt/fetch.py
python3 -B tools/assets/vehicles/adapt/build.py
npx vitest run src/view/traffic/vehicles.test.ts
```

For one car, fetch its source name from the recipe (for example `micra17`)
and build its game name (`hatch`). The source list and licence links are in
`public/credits.json`. The original geometry, extracted Unreal materials,
Archivo typeface and uncompressed GLBs stay in the ignored `data/work/fleet`.
Use `--draft` for a quick unshaded fitting. A `--level 1` rebuild uses the
last level 0 GLB for adapted vehicles. The normal build makes all three in order.

Use metres, right-hand drive, +Y up and -Z ahead. Preserve the wheel pivots,
lamp nodes, glass and paint material names when changing recipes. The renderer
combines solid parts into one draw per instanced shape and level, then draws
the glass. Beyond the middle range, closed silhouettes replace the cabins.
The Q in the second position on the number plates is deliberately invalid.
The player's cab uses its own build and is excluded here.
