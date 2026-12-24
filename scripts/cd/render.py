"""Renders the CD and its case, seen beside the player while a song is up.

    uv run --with numpy --with pillow scripts/cd/render.py

Writes disc.webp (silver side, under the lacquer), disc-foil.webp (the bare mirror,
shown through the print) and case.webp (plastic over the album art) to public/new.
"""
from pathlib import Path
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[2] / 'public/new'
rng = np.random.default_rng(7)
norm = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
gauss = lambda x, s: np.exp(-0.5 * (x / s) ** 2)
to_srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - 0.055)
film = lambda c: np.clip(c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14), 0, 1)


def spectrum(nm):
    """Wavelength to linear RGB (Wyman's fit of the CIE curves)."""
    g = lambda m, a, b: np.exp(-0.5 * ((nm - m) * np.where(nm < m, a, b)) ** 2)
    x = 1.056 * g(599.8, .0264, .0323) + .362 * g(442, .0624, .0374) - .065 * g(501.1, .049, .0382)
    y = .821 * g(568.8, .0213, .0247) + .286 * g(530.9, .0613, .0322)
    z = 1.217 * g(437, .0845, .0278) + .681 * g(459, .0385, .0725)
    return np.stack([3.24 * x - 1.54 * y - .5 * z, -.97 * x + 1.88 * y + .04 * z, .056 * x - .2 * y + 1.06 * z], -1)


def save(name, rgb, alpha, size):
    im = np.concatenate([np.clip(rgb, 0, 1), np.clip(alpha, 0, 1)[..., None]], -1)
    pre = im.copy(); pre[..., :3] *= pre[..., 3:]
    chans = [np.asarray(Image.fromarray(pre[..., k].astype('f4')).resize(size, Image.LANCZOS)) for k in range(4)]
    pre = np.clip(np.stack(chans, -1), 0, 1)
    pre[..., :3] /= np.maximum(pre[..., 3:], 1e-4)
    Image.fromarray((np.clip(pre, 0, 1) * 255 + .5).astype('u1')).save(OUT / name, quality=88, method=6)


# --- the disc. One unit is its radius, 60 mm.
N = 1600
ax = (np.arange(N, dtype='f4') + .5) / N * 2 - 1
X, Y = np.meshgrid(ax * 1.004, -ax * 1.004)
R = np.hypot(X, Y); PHI = np.arctan2(Y, X)
P = np.stack([X, Y, np.zeros_like(X)], -1)
rad = np.stack([np.cos(PHI), np.sin(PHI), 0 * X], -1)
tan = np.stack([-np.sin(PHI), np.cos(PHI), 0 * X], -1)
eye = norm(np.array([-1.2, .6, 8.]) - P)

# Long studio lights: two ends, strength, warmth.
LIGHTS = [
    ((2.3, 5.0, 5.0), (4.2, 4.2, 4.7), 1.35, (.95, 1, 1.05)),
    ((-4.6, 3.0, 4.4), (-3.4, 4.8, 5.0), .9, (1, 1, 1)),
    ((7.0, .6, 4.6), (6.7, 1.6, 4.8), .8, (1.05, 1, .95)),
    ((2.4, -5.2, 4.8), (3.9, -4.2, 4.2), .8, (1, 1, .96)),
    ((-2.2, -5.6, 5.4), (-1.2, -6.0, 5.4), .4, (1, 1, 1)),
]
TRACK = 1600.  # nm between grooves
rainbow = np.zeros((N, N, 3), 'f4'); satin = np.zeros((N, N, 3), 'f4')
wobble = .012 * np.sin(PHI * 3 + 1) + .008 * np.sin(PHI * 7 + R * 3)  # no disc is perfectly flat
for a, b, power, tint in LIGHTS:
    for t in np.linspace(0, 1, 22):
        w = norm(np.array(a) * (1 - t) + np.array(b) * t - P) + eye
        across = (w * rad).sum(-1); along = (w * tan).sum(-1) + wobble
        k = power / 22 * np.sin(np.pi * (.12 + .76 * t))
        satin += (k * (gauss(along, .17) * .55 + gauss(along, .05) * .55))[..., None] * np.array(tint, 'f4')
        sharp = gauss(along, .05)
        for order, share in ((1, 1.), (2, .55), (3, .25)):
            nm = np.abs(across) * TRACK / order
            rainbow += (k * share * sharp)[..., None] * np.maximum(spectrum(nm), 0) * tint

# Fine turned grain, faint scuffs, and grit in the lacquer.
rings = np.repeat(rng.normal(0, 1, 2600), 1)
grain = rings[(R * 1800).astype(int)] * .012 + rng.normal(0, 1, (N, N)) * .011
scuff = np.zeros((N, N), 'f4')
for _ in range(26):
    cx, cy, r, w = rng.uniform(-1.5, 1.5), rng.uniform(-1.5, 1.5), rng.uniform(.4, 2.2), rng.uniform(.0006, .0012)
    phase, span = rng.uniform(-3.14, 3.14), rng.uniform(.05, .22)
    d = np.abs(np.hypot(X - cx, Y - cy) - r)
    arc = np.abs((np.arctan2(Y - cy, X - cx) - phase + np.pi) % (2 * np.pi) - np.pi)
    scuff += gauss(d, w) * step(span, span * .4, arc) * rng.uniform(.04, .14)

silver = np.array([.80, .87, .90], 'f4')
sky = (.25 + .08 * Y - .05 * X)[..., None]
face = silver * (sky + satin * .36) + rainbow * 1.8
face = face * (1 + grain[..., None]) + (scuff * satin.mean(-1))[..., None]
foil = np.array([.5, .5, .52], 'f4') * (sky * .5 + satin * .15) + rainbow * 2.4

# The clear middle, as a turned profile: height against radius.
rr = np.linspace(0, 1.02, 6000)
def ridge(at, w, h): return h * np.exp(-np.abs((rr - at) / w) ** 4)
prof = (ridge(.29, .012, .010) + ridge(.345, .009, -.006) + ridge(.225, .004, -.003) + ridge(.19, .0025, .0015)
        - .02 * step(.150, .127, rr) - .016 * step(.978, 1.0, rr) - .003 * step(.372, .38, rr))
slope = np.interp(R, rr, np.gradient(prof, rr))
n = norm(np.stack([-slope * np.cos(PHI) * 1.6, -slope * np.sin(PHI) * 1.6, np.ones_like(X)], -1))
bounce = 2 * (n * eye).sum(-1, keepdims=True) * n - eye
def room(d):
    """A dark studio with a big softbox up left, a strip on the right, and a pale floor."""
    x, y = d[..., 0], d[..., 1]
    box = step(-.95, -.7, x) * step(.05, -.15, x) * step(.18, .4, y) * step(1, .85, y)
    strip = step(.45, .55, x) * step(.85, .72, x) * step(-.7, -.4, y) * step(.75, .5, y)
    return .07 + .12 * step(-.2, 1, y) + .16 * step(-.2, -.9, y) + 1.9 * box + 1.0 * strip
gloss = room(bounce)
facing = np.clip(1 - np.abs(n[..., 2]), 0, 1)
hub = np.array([.60, .615, .635], 'f4') * (.42 + .1 * Y + .08 * np.cos(2 * (PHI - .8)))[..., None]
hub = hub * (1 - np.clip(facing * 5, 0, .6))[..., None] + gloss[..., None] * .38
hub += (scuff * .8)[..., None]
# The metal stops in a thin bright lip, with its own shadow in the plastic below.
hub *= (1 - .55 * step(.325, .372, R) * step(.40, .372, R))[..., None]

metal = step(.3705, .3735, R) * step(.9795, .9765, R)
rim = step(.9765, .9795, R)
light = .5 + .5 * np.cos(PHI - 2.2)
edge = np.array([.62, .68, .72], 'f4') * (.16 + .95 * light ** 3 + .5 * (1 - light) ** 6)[..., None] + gloss[..., None] * .3
lip = gauss(R - .376, .0022) * (.25 + .75 * light) + gauss(R - .9745, .0016) * .35
plate = lambda m: film((hub * (1 - metal - rim)[..., None] + m * metal[..., None] + edge * rim[..., None] + lip[..., None] * .7) * 1.12)
# A wide coat of lacquer catches the softbox over everything.
sheen = step(.15, 1.1, (-X + Y) * .7) * .05
inside = step(1.0005, .9975, R) * step(.1265, .1295, R)
clear = 1 - .22 * step(.36, .34, R)
save('disc.webp', to_srgb(plate(face) + sheen[..., None]), inside * clear, (800, 800))
save('disc-foil.webp', to_srgb(film(foil * 1.1)), inside, (600, 600))

# --- the case: square. The hinge side is black tray behind clear plastic.
H = 1400; W = H
x = np.tile((np.arange(W, dtype='f4') + .5) / H, (H, 1)); y = np.tile((np.arange(H, dtype='f4')[:, None] + .5) / H, (1, W))
w = W / H; hinge = .057
near = np.minimum(np.minimum(x, w - x), np.minimum(y, 1 - y))
white = np.zeros((H, W), 'f4'); black = np.zeros((H, W), 'f4')
# A softbox bent by the lid, brightest at the top, with a window bar through it.
bend = x + y * .47 + .02 * np.sin(y * 3)
white += .30 * step(.50, .47, bend) * step(-.2, .25, bend) * (1 - .75 * y)
white += .17 * step(.83, .85, bend) * step(1.0, .975, bend) * (1 - .45 * y)
white += .05 * step(.9, 0, y)
black += .20 * step(.4, 1.6, x + y)
# The sleeve sits under the lid, so its edges fall into shadow.
black += .34 * step(.035, .004, near) * (x > hinge)
black += .55 * gauss(x - hinge - .004, .008) * (x > hinge)
# Moulded lip all the way round.
white += .85 * gauss(near - .0022, .0013) * (.45 + .55 * step(1.2, .1, x + y)) + .22 * gauss(near - .0105, .0011)
black += .4 * gauss(near - .0065, .0018)
# Six tabs hold the sleeve.
for tx in (.38, .82):
    for ty, s in ((0, 1), (1, -1)):
        d = np.hypot((x - tx) / 1.5, y - ty)
        white += .30 * gauss(d - .030, .0014); black += .16 * step(.030, .027, d)
for _ in range(34):
    cx, cy, r = rng.uniform(-1, 2), rng.uniform(-1, 2), rng.uniform(.4, 3)
    phase, span = rng.uniform(-3.14, 3.14), rng.uniform(.02, .1)
    d = np.abs(np.hypot(x - cx, y - cy) - r)
    arc = np.abs((np.arctan2(y - cy, x - cx) - phase + np.pi) % (2 * np.pi) - np.pi)
    white += gauss(d, .0007) * step(span, span * .3, arc) * rng.uniform(.05, .16)
white = np.clip(white, 0, .92); black = np.clip(black, 0, .8)
alpha = 1 - (1 - white) * (1 - black)
rgb = np.repeat((white / np.maximum(alpha, 1e-4))[..., None], 3, -1)
# The tray: black plastic, ribbed, with a groove where the lid swings.
ribs = .5 + .5 * np.cos((y - .5) * 2 * np.pi * 44)
ribbed = step(.016, .018, x) * step(.042, .040, x) * step(.09, .1, y) * step(.91, .9, y)
tray = .045 + .05 * step(1, 0, y) + ribbed * (.17 * ribs ** 6 - .03) + .20 * gauss(x - .009, .0016) + .15 * gauss(x - .048, .0014) - .04 * gauss(x - .053, .003)
tray = np.clip(tray + white * .75, 0, 1)
rgb[x <= hinge] = tray[x <= hinge][:, None] * np.array([.97, .985, 1.03]); alpha = np.where(x <= hinge, 1, alpha)
c = .012; qx = np.maximum(c - np.minimum(x, w - x), 0); qy = np.maximum(c - np.minimum(y, 1 - y), 0)
alpha = alpha * step(c + .001, c - .001, np.hypot(qx, qy))
save('case.webp', rgb, alpha, (760, 760))
