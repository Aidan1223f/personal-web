"""Renders the tab icon: the A from the 3D name, on white.

    uv run --with numpy --with pillow --with scipy --with fonttools --with brotli scripts/icon/render.py

Writes icon.png (rounded, for browser tabs) and icon-touch.png (square, for phone
home screens, which round the corners themselves) to public/new.
"""
from io import BytesIO
from pathlib import Path
import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd

OUT = Path(__file__).resolve().parents[2] / 'public/new'
N = 1536  # drawn large, then shrunk
DEPTH = np.array([.05, -.018]) * N  # where the back of the letter sits, relative to the front
BEVEL = .011 * N
THIN = .011 * N  # shaved off every edge, so strokes lose twice this
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

raw = BytesIO()
font = TTFont(OUT / 'advercase.woff2'); font.flavor = None; font.save(raw); raw.seek(0)
face = ImageFont.truetype(raw, int(N * .98))
box = face.getbbox('A')
left = (N - (box[2] - box[0]) - DEPTH[0]) / 2 - box[0]
top = (N - (box[3] - box[1]) - DEPTH[1]) / 2 - box[1]
glyph = Image.new('L', (N, N)); ImageDraw.Draw(glyph).text((left, top), 'A', 255, face)

# Soften the corners the way the name's are, then measure distance in from the edge.
shape = nd.gaussian_filter(np.asarray(glyph) / 255., N * .004) > .5
shape = nd.distance_transform_edt(shape) > THIN
inside = nd.distance_transform_edt(shape)
signed = nd.gaussian_filter(inside - nd.distance_transform_edt(~shape), N * .003)
gy, gx = np.gradient(signed)
size = np.maximum(np.hypot(gx, gy), 1e-6)
nx, ny = -gx / size, -gy / size  # outward, y down

image = np.ones((N, N, 3))
# Sides: sweep the outline from back to front. Tops catch the light, undersides don't.
wall = .10 + .16 * step(-.1, 1, -ny) + .08 * step(.2, 1, nx) - .05 * step(.2, 1, ny)
steps = int(np.hypot(*DEPTH))
for i in range(steps, 0, -1):
    dx, dy = np.round(DEPTH * i / steps).astype(int)
    move = lambda m: np.roll(m, (dy, dx), (0, 1))
    on = move(shape)
    shade = move(wall) * (1.12 - .35 * i / steps)
    image[on] = shade[on][:, None] * np.array([.94, .97, 1.08])

# Front: black gloss with a rolled edge that shines along the top left.
roll = 1 - step(0, BEVEL, inside)
rim = np.exp(-.5 * ((inside - BEVEL * .55) / (BEVEL * .3)) ** 2)
Y = np.mgrid[0:N, 0:N][0] / N
front = .035 + .07 * step(.75, .15, Y) + roll * .06
front = front + rim * (.10 + .50 * step(-.1, .9, -.6 * nx - .8 * ny))
image[shape] = (front[..., None] * np.array([.96, .98, 1.06]))[shape]

art = Image.fromarray((np.clip(image, 0, 1) * 255 + .5).astype('u1'))
art.resize((180, 180), Image.LANCZOS).save(OUT / 'icon-touch.png', optimize=True)
tile = Image.new('L', (N, N)); ImageDraw.Draw(tile).rounded_rectangle((0, 0, N - 1, N - 1), N * .2, 255)
art.putalpha(tile)
art.resize((192, 192), Image.LANCZOS).save(OUT / 'icon.png', optimize=True)
