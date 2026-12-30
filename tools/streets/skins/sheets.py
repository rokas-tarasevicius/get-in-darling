"""About ten fronts in one picture: photograph beside skin, with number, name, error, share of photograph and flags."""
from PIL import Image, ImageDraw

from proof import font

WIDTH, HEIGHT, TALL = 1600, 1600, 470


def describe(r):
    e = r.get('errorCm'); return [f"{e:.0f} cm" if e is not None else 'cm ?', f"{100 * r['real']:.0f} %", f"{r['length']:.0f}x{r['top']:.0f} m"] + r['failed'] + r['flags']


def plan(ratio):
    """Lines of pictures of one height. The widest that still fits goes next, so little is left empty; the numbers say which is which. Returns lines and how many fronts."""
    for n in range(min(len(ratio), 16), 0, -1):
        size = []
        for a in ratio[:n]: k = min(TALL, (WIDTH - 12) / a); size.append((max(150, round(a * k)), round(k)))
        left = sorted(range(n), key=lambda i: -size[i][0]); lines = []
        while left:
            line, wide = [], 6
            for i in list(left):
                if wide + size[i][0] <= WIDTH - 6: line.append(i); left.remove(i); wide += size[i][0] + 8
            lines.append(([(i, *size[i]) for i in sorted(line)], max(size[i][1] for i in line) + 42))
        if sum(h for _, h in lines) + 26 <= HEIGHT: return sorted(lines, key=lambda l: l[0][0][0]), n
    return [([(0, *size[0])], size[0][1] + 42)], 1


def compose(rows, path, title):
    """`rows`: folder and report of each front, in order. Returns how many went on the sheet."""
    ims = [Image.open(f / 'look.jpg').convert('RGB') for f, _ in rows]; lines, used = plan([i.width / i.height for i in ims])
    out = Image.new('RGB', (WIDTH, sum(h for _, h in lines) + 26), '#22282a'); g = ImageDraw.Draw(out); g.text((8, 4), title, font=font(15, True), fill='white'); y = 26
    for line, high in lines:
        spare = (WIDTH - 6 - sum(w for _, w, _ in line) - 8 * (len(line) - 1)) // max(1, len(line)); spare = min(spare, 60); x = 6
        for i, w, h in line:
            r = rows[i][1]; bad = r['flags'] or r['failed']; im = ims[i].resize((round(h * ims[i].width / ims[i].height), h), Image.Resampling.LANCZOS)
            g.text((x, y), str(i + 1), font=font(24, True), fill='#ffd84a'); wide = 32 if i > 8 else 20
            g.text((x + wide, y + 1), ' '.join((r.get('names') or r['key']).split())[:max(12, (w + spare) // 8)], font=font(14, True), fill='white')
            g.text((x + wide, y + 18), '  '.join(describe(r))[:max(16, (w + spare) // 6)], font=font(13), fill='#ff9d7a' if bad else '#a9d8b8')
            out.paste(im, (x, y + 38)); x += w + 8 + max(0, spare)
        y += high
    path.parent.mkdir(parents=True, exist_ok=True); out.save(path, quality=88); return used
