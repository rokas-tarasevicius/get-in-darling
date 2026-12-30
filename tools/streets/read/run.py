"""Consume published photo folders, check each reading and emit street-facing Front files."""
import argparse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, wait, FIRST_COMPLETED
import fcntl
from pathlib import Path
import re
import shutil
import time

import boards
from cache import ask, load, save, save_tile, stamp
from hand import claims, snapshot, survey_pictures
from measure import align, measure
from parts import refine
from pixels import Photo
from vision import VisionError, DETAIL_MODEL
from survey import sweep, expand, batches

KEY = re.compile(r"-?\d+_-?\d+/\d+_\d+")
MODEL = "gpt-6.1-terra"
REVIEW = DETAIL_MODEL
VERSION = 4


def usable(m):
    return bool(m["pictures"] and m["coverage"] >= .18 and m["sure"] > 0 and
                re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", m["seen"]))


def read_one(folder, target, model, review, first_only=False):
    fingerprint = stamp(folder)
    m = load(folder / "meta.json")
    old = target / "report.json"
    # Give Soho a detailed first pass. Keep previous first readings and re-read failures.
    if m["priority"] == 1:
        prev = target / "vision.json"
        if not prev.exists() or load(prev)["key"][:2] != [fingerprint, model]:
            model = DETAIL_MODEL
    version = [VERSION, fingerprint, model, review]
    if old.exists():
        state = load(old)
        if (state["version"] == version and (first_only or state["status"] != "pending")
                and state["published"] == (target / "front.json").exists()):
            return "cached"
    report = dict(version=version, pictures=[str(p["id"]) for p in m["pictures"]],
                  priority=m["priority"], status="unseen", checks=[], published=False)
    result = None
    if usable(m):
        survey = target / "survey.json"
        provisional = survey.exists() and load(survey)["key"] == fingerprint
        first = expand(load(survey)["answer"]) if provisional else ask(folder, target, m, fingerprint, model)
        photo = Photo(folder, m)
        report["colourSure"] = photo.colour_sure
        result, flags = measure(m, first, photo)
        selected = first
        report.update(status="accepted", checks=flags)
        if flags:
            if first_only:
                report["status"] = "pending"
            else:
                second = ask(folder, target, m, fingerprint, review, flags)
                checked, issues = measure(m, second, photo)
                report["review"] = issues
                if second["view"] == "wrong":
                    result = None
                elif checked and (not result or len(issues) <= len(flags)):
                    result = checked
                    selected = second
                if (issues or provisional and result is not checked) and result:
                    result["sure"] = min(.35, result["sure"])
                report["status"] = "rejected" if not result else ("limited" if issues else "reviewed")
        if result and review == DETAIL_MODEL and not first_only and selected["view"] != "poor":
            detailed = refine(folder, target, selected, review, fingerprint)
            enriched, issues = measure(m, detailed, photo)
            if enriched:
                enriched["sure"] = min(result["sure"], enriched["sure"])
                result = enriched
                report["details"] = issues
                report["status"] = "limited" if issues else "reviewed"
    if stamp(folder) != fingerprint:
        raise VisionError("updated")
    output = target / "front.json"
    if result:
        save(output, result)
        report.update(published=True, sure=result["sure"])
    else:
        output.unlink(missing_ok=True)
    save(old, report)
    return report["status"]


def publish(root, dest, tiles=None, manual=None):
    """One writer per tile. Rebuild from the full shared cache even for a single changed wall."""
    data = root / "read"
    if manual is None:
        manual = snapshot(data)
    full = tiles is None
    credits, archives = {}, {}
    # Reopening a street can replace the panorama set on its sheet. The drawings
    # made from the earlier set still need credit, including directly landed ones.
    if full and (dest/"sources.json").exists():
        previous = load(dest/"sources.json")
        credits.update((i, by) for i, by in previous.get("photographers", {}).items() if by)
        archives.update(previous.get("archives", {}))

    def credit(picture):
        ident = str(picture["id"])
        if picture.get("provider","Mapillary") == "Mapillary" and ident.isdigit():
            credits[ident] = picture.get("owner") or credits.get(ident,"")
        elif ident.startswith(("pm-","geo-")):
            link = ("https://panoramax.xyz/#pic="+ident[3:] if ident.startswith("pm-")
                    else "https://commons.wikimedia.org/?curid="+ident[4:])
            archives[ident] = dict(source=link,licence=picture["licence"],provider=picture["provider"])

    book = boards.directory()
    current = boards.outlines(root)
    registered = root/"photos/good.json"
    good = set(load(registered)) if registered.exists() else None
    if full:
        tiles = sorted({f.name for f in data.iterdir() if f.is_dir() and re.fullmatch(r"-?\d+_-?\d+", f.name)}
                       | set(manual) | {p.stem for p in dest.glob("*_*.json")})
    for tile in tiles:
        keep = manual.get(tile, [])
        signs = boards.read_tile(root, tile)
        if full:
            for front in keep:
                key = f'{front["building"]}_{front["edges"][0]}'
                observed = data/"hand-sources"/tile/(key+".json")
                meta = root/"photos"/tile/key/"meta.json"
                if observed.exists():
                    for picture in load(observed):
                        credit(picture)
                elif meta.exists():
                    for picture in load(meta)["pictures"]:
                        credit(picture)
        taken = claims({tile: keep})
        items = []
        for path in sorted((data / tile).glob("*/front.json")):
            folder = root / "photos" / tile / path.parent.name
            if not (folder / "meta.json").exists() or not (path.parent / "report.json").exists():
                continue
            try:
                report = load(path.parent / "report.json")
                if not report["published"] or report["version"][1] != stamp(folder):
                    continue
                front = load(path)
                meta = load(folder / "meta.json")
            except FileNotFoundError:
                continue
            if not any((front["building"], edge) in taken for edge in front["edges"]):
                starts = boards.offsets(current, meta)
                if starts is None:
                    continue
                # A review can improve the transcription but cannot register a camera. This
                # also protects readings made before `photos` published the fit list.
                if good is not None and (meta["key"] not in good or meta.get("quality") != "good"):
                    front["sure"] = min(front["sure"], .35)
                boards.merge(front, meta, starts, signs, book)
                items.append((meta, front))
                if full:
                    for picture in meta["pictures"]:
                        credit(picture)
        aligned = align(items)
        out = dest / (tile + ".json")
        if aligned or keep:
            save_tile(out, dict(v=1, tile=tile, fronts=keep+[front for _, front in aligned]))
        elif out.exists():
            out.unlink()


    if full:
        for picture in survey_pictures(root, manual):
            credit(picture)
        save(dest/"sources.json", dict(source="https://www.mapillary.com/app/?pKey={id}",
             licence="https://creativecommons.org/licenses/by-sa/4.0/",
             use="Rectified wall views and street survey panoramas used to measure elevations",
             photographers=credits, archives=archives))
    save(dest/"index.json", {"tiles": sorted(p.stem for p in dest.glob("*.json")
                                             if re.fullmatch(r"-?\d+_-?\d+", p.stem))})


def discover(root, priority, selection, preferred):
    # Prefer whole shop fronts. Small piers and returns still get a turn.
    dirs = []
    done = claims(snapshot(root/"read"))
    current = boards.outlines(root)
    registered = root/"photos/good.json"
    good = set(load(registered)) if registered.exists() else set()
    for meta in (root / "photos").glob("*/*/meta.json"):
        key = "/".join(meta.parts[-3:-1])
        if not KEY.fullmatch(key) or (selection is not None and key not in selection):
            continue
        try:
            m = load(meta)
            if m["key"] != key or m["priority"] > priority or boards.offsets(current,m) is None:
                continue
            if any((m["building"], e) in done for e in m["edges"]):
                continue
            # The street registration index can arrive before the individual wall is replaced.
            ready = key in good and m.get("quality") == "good"
            rank = (m["priority"], usable(m), not ready, key not in preferred,
                    m["length"] < 3, not m["shops"], -m["sure"], key)
            dirs.append((rank, key, meta.stat().st_mtime_ns))
        except (FileNotFoundError, ValueError, KeyError):
            continue
    return sorted(dirs)


def queue(args):
    root = args.root
    seen, errors, completed = {}, Counter(), Counter()
    batch_failures = Counter()
    selection = set(args.keys.read_text().split()) if args.keys else None
    preferred = set(args.prefer.read_text().split()) if args.prefer else set()
    start = time.monotonic()
    next_update = 0
    dest = root/"read"/"tiles"
    publish(root, dest)
    with ThreadPoolExecutor(args.workers) as pool:
        while True:
            weak = root/"read/weak.json"
            focus = {r["key"] for r in load(weak) if r["nearbyScore"] is not None} if weak.exists() else set()
            jobs = discover(root, args.priority, selection, preferred | focus)
            if (root/"read/pause").exists() or (args.hours and time.monotonic()-start > args.hours*3600):
                return
            if args.survey:
                for priority in range(1, args.priority+1):
                    phase = [job for job in jobs if job[0][0] == priority]
                    if not phase:
                        continue
                    if next(batches(root, phase, batch_failures), None):
                        if shutil.disk_usage(root).free < 20*1024**3:
                            raise SystemExit("Less than 20 GiB free. Paused.")
                        until = start + args.hours*3600 if args.hours else float("inf")
                        paused = sweep(root, phase, args.workers, publish, min(until, time.monotonic()+300), batch_failures)
                        if paused:
                            if not args.watch:
                                raise SystemExit("Provider paused.")
                            time.sleep(paused)
                        break
                else:
                    priority = None
                if priority is not None:
                    continue
            # Finish the available first sweep everywhere before reviewing, again in priority order.
            todo = []
            for rank, key, ns in jobs:
                for first in ([True, False] if args.rough else [False]):
                    if seen.get((key, first)) != ns:
                        todo.append(((rank[0], not first, *rank[1:]), key, ns, first))
                        break
            if not todo:
                if not args.watch:
                    break
                time.sleep(30)
                if args.hours and time.monotonic()-start > args.hours*3600:
                    return
                continue
            queue_items = iter(sorted(todo))
            changed, running = set(), {}
            pause = 0
            rescan = time.monotonic()+300
            while True:
                stopping = ((args.hours and time.monotonic()-start > args.hours*3600)
                            or (root/"read"/"pause").exists())
                if shutil.disk_usage(root).free < 20*1024**3:
                    raise SystemExit("Less than 20 GiB free. Paused.")
                while len(running) < args.workers and not (pause or stopping or (args.watch and time.monotonic() > rescan)):
                    task = next(queue_items, None)
                    if task is None:
                        break
                    _, key, ns, first = task
                    future = pool.submit(read_one, root/"photos"/key, root/"read"/key, args.model, args.review, first)
                    running[future] = key, ns, first
                if not running:
                    break
                completed_futures, _ = wait(running, return_when=FIRST_COMPLETED)
                for future in completed_futures:
                    key, ns, first = running.pop(future)
                    try:
                        status = future.result()
                        seen[key, first] = ns
                        if status != "pending":
                            # Cached first passes may still have an outstanding audit.
                            path = root/"read"/key/"report.json"
                            if status != "cached" or load(path)["status"] != "pending":
                                seen[key, False] = ns
                        completed[status] += 1
                        if status != "cached":
                            changed.add(key.split("/")[0])
                    except (VisionError, OSError, ValueError, KeyError) as exc:
                        reason = str(exc) if isinstance(exc, VisionError) else type(exc).__name__
                        print("retry", key, reason, flush=True)
                        errors[reason] += 1
                        if not args.watch:
                            seen[key, True] = seen[key, False] = ns
                        if reason in ("usage limit", "rate limit", "unauthorized", "not supported", "unsupported", "invalid schema"):
                            pause = 900 if reason == "usage limit" else 90
                if changed and time.monotonic() > next_update:
                    publish(root, dest, sorted(changed))
                    changed.clear()
                    print(dict(completed), dict(errors), flush=True)
                    next_update = time.monotonic()+30
            if changed:
                publish(root, dest, sorted(changed))
            if stopping:
                return
            if pause or errors and args.watch:
                if not args.watch:
                    raise SystemExit("Provider paused. Resume from cache later.")
                time.sleep(pause or 10)
        print(dict(completed), dict(errors), flush=True)
        if errors:
            raise SystemExit(1)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path, help="shared streets folder")
    parser.add_argument("--workers", type=int, choices=range(1, 7), default=4)
    parser.add_argument("--priority", type=int, choices=range(1, 5), default=4)
    parser.add_argument("--hours", type=float, default=0)
    parser.add_argument("--model", default=MODEL)
    parser.add_argument("--review", default=REVIEW)
    parser.add_argument("--keys", type=Path, help="optional newline-separated photo keys")
    parser.add_argument("--prefer", type=Path, help="photo keys to read first within a priority")
    parser.add_argument("--rough", action="store_true", help="publish first readings before the review pass")
    parser.add_argument("--watch", action="store_true")
    parser.add_argument("--survey", action="store_true", help="compact grouped first sweep before individual reviews")
    parser.add_argument("--publish", type=Path, help="only pack current readings into this directory")
    args = parser.parse_args()
    data = args.root / "read"
    data.mkdir(exist_ok=True)
    if args.publish:
        publish(args.root, args.publish)
        return
    with (data / "worker.lock").open("w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        queue(args)


if __name__ == "__main__":
    main()
