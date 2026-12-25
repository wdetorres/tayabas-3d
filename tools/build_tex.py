# Turns the raw CC0 photos (Poly Haven, ambientCG) into the files in tex/:  python3 -I tools/build_tex.py <raw folder> tex
# Ground: <name>.webp holds the square root of linear light, brought to the mean colour of the code-made layer it replaces.
# Walls:  <name>.webp holds half the square root of photo / mean, so one half changes nothing and any paint shows through.
# <name>_n.jpg: slope across, slope up (both / 4 + .5) and height or cover.
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
RAW, OUT = sys.argv[1:3]; GROUND, WALLS = 768, 896; rng = np.random.default_rng(7)

lin = lambda v: np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)
blur = lambda a, s: nd.gaussian_filter(a, (s, s) + (0,) * (a.ndim - 2), mode='wrap')
grey = lambda a: a[..., 0] * .2126 + a[..., 1] * .7152 + a[..., 2] * .0722
norm = lambda a: (a - a.mean()) / a.std()
def picture(path, size=None):
    im = Image.open(os.path.join(RAW, path)).convert('RGB'); return np.asarray(im.resize(size, 3) if size else im, float) / 255
def load(name, ao=.6):                                       # a stack: linear colour, slope x, slope y
    d = os.path.join(RAW, name); f = os.listdir(d); pick = lambda *k: next((os.path.join(name, x) for x in f if any(s in x for s in k)), None)
    c = lin(picture(pick('Diffuse', '_Color'))); n = picture(pick('nor_gl', 'NormalGL')) * 2 - 1; arm = pick('arm')
    if arm: c = c * picture(arm)[..., :1] ** ao
    s = np.clip(n[..., :2] / np.maximum(n[..., 2:], .3), -2, 2); return np.dstack([c, s - s.mean((0, 1))])
def even(a, size=150, much=.85):                             # takes out slow changes of brightness and tint, which would show the repeat
    b = blur(a[..., :3], size); return np.dstack([a[..., :3] * (b.mean((0, 1)) / b) ** much, a[..., 3:]])
def heal(a, dark=.80, small=5, wide=70, grow=9, times=2, light=9, step=1):    # covers cracks, clumps and pale chips with another part of the same photo
    for _ in range(times):
        g = grey(a); b = blur(g, small) / blur(g, wide); m = nd.binary_dilation((b < dark) | (b > light), iterations=grow).astype(float)
        best = min(((m * np.roll(m, t, (0, 1))).sum(), tuple(t)) for t in rng.integers(120, a.shape[0] - 120, (60, 2)) // [1, step] * [1, step])[1]; k = np.clip(blur(m, 5) * 1.6, 0, 1)[..., None]
        a = a * (1 - k) + np.roll(a, best, (0, 1)) * k
    return a
def height(a, light=.35):                                    # adds up the slopes, then lets light things stand a little higher
    sx, sy = a[..., 3], -a[..., 4]; h, w = sx.shape; u, v = np.meshgrid(np.fft.fftfreq(w), np.fft.fftfreq(h)); q = u * u + v * v; q[0, 0] = 1
    z = -np.fft.ifft2((np.fft.fft2(sx) * -1j * u + np.fft.fft2(sy) * -1j * v) / q / 6.28318).real; z -= blur(z, w / 9); g = grey(a); g = g - blur(g, w / 9); return norm(norm(z) * (1 - light) + norm(g) * light)
def patches(seed, n, a=.0, b=1.):                            # soft islands that repeat with the picture
    z = np.random.default_rng(seed).normal(size=(n, n)); z = nd.zoom(np.pad(z, 3, mode='wrap'), 1024 / n, order=3)[(k := int(3 * 1024 / n)):k + 1024, k:k + 1024]; z = norm(z); return np.clip((z - a) / (b - a), 0, 1)[..., None]
def save(name, colour, slope, third, n, q=78, qn=72):
    fit = lambda a: np.dstack([np.asarray(Image.fromarray(a[..., k].astype('float32')).resize((n, n), 3)) for k in range(a.shape[2])]); byte = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8'))
    byte(fit(colour)).save(os.path.join(OUT, name + '.webp'), quality=q, method=6); byte(fit(np.dstack([np.clip(slope * .25 + .5, 0, 1), third]))).save(os.path.join(OUT, name + '_n.jpg'), quality=qn, subsampling=0, optimize=True)
    print(f'{name:9}', *(round(os.path.getsize(os.path.join(OUT, name + e)) / 1024) for e in ('.webp', '_n.jpg')), 'KB')

# mean and spread of colour (as square roots) and height in the code-made layers, read from the page; gain on the slopes
def ground(name, a, mean, tall, spread, gain=1., contrast=1., light=.35, **k):
    c = a[..., :3]; c = c.mean((0, 1)) * (c / c.mean((0, 1))) ** contrast; c = c / c.mean((0, 1)) * np.square(mean); save(name, np.sqrt(c), a[..., 3:] * gain, height(a, light) * spread + tall, GROUND, **k)
def wall(name, a, gain=1., contrast=1., tint=1., cover=None, **k):
    c = a[..., :3] / a[..., :3].mean((0, 1)); g = grey(c)[..., None]; c = np.maximum(g + (c - g) * tint, .01) ** (contrast / 2); c = np.clip(c / c.mean((0, 1)) / 2, 0, 1); save(name, c, a[..., 3:] * gain, np.ones(c.shape[:2]) if cover is None else cover, WALLS, **k)

def main():
    coarse, smooth = even(heal(load('asphalt_02'), .86)), even(load('asphalt_04')); m = patches(3, 5, .2, .9) * .7; both = lambda a: np.dstack([a[..., :3] / a[..., :3].mean((0, 1)), a[..., 3:]])
    ground('asphalt', both(coarse) * (1 - m) + both(smooth) * m, (.280, .284, .270), .533, .11, 1.25)
    concrete = even(heal(load('dirty_concrete'), .84, 6, 90, 14, 3)); worn = grey(even(load('concrete_floor_damaged_01'), 200)); worn = worn / worn.mean()
    a = concrete.copy(); a[..., :3] *= worn[..., None] ** .35; ground('concrete', a, (.527, .503, .447), .618, .10, 1.)
    a = even(load('leafy_grass'), 200); g = grey(a)[..., None] / grey(a).mean() * a[..., :3].mean((0, 1)); a[..., :3] = g + (a[..., :3] - g) * .55; ground('dry', a, (.436, .394, .262), .263, .115, 1.2, light=.55)
    ground('stone', even(load('coral_fort_wall_02'), 160), (.352, .337, .286), .636, .09, 1.)
    d = load('AsphaltDamageSet001'); o = picture('AsphaltDamageSet001/AsphaltDamageSet001_1K-JPG_Opacity.jpg')[..., 0]; whole = np.median(d[o < .02][:, :3], 0); gy, gx = np.gradient(blur(o, 1.6)); deep = np.dstack([gx, -gy]) * 4     # the broken part lies a centimetre deep
    c = (d[..., :3] / whole) ** 1.5 * (1 - .75 * blur(1 - o, 7) * o)[..., None]; save('damage', np.sqrt(c * np.square([.280, .284, .270])), d[..., 3:] * 2.5 + deep, o, GROUND)

    wall('plaster', even(load('painted_plaster_wall'), 120), 1.8, 1.7, .6)
    a = load('worn_mossy_plasterwall'); g = grey(a); a = even(a, 200, .7); wall('moss', a, 1.6, 1., 1., np.clip((1. - blur(g, 1.2) / blur(g, 220)) * 1.7, 0, 1))
    wall('cement', concrete, 1.2, 1., .6)
    a = load('weathered_planks'); e = [62, 172, 286, 403, 516, 631, 746, 861, 973]; x = np.concatenate([np.linspace(e[i], e[i + 1], 128, endpoint=False) for i in range(8)]); a = np.stack([nd.map_coordinates(a[..., k], np.meshgrid(np.arange(1024), x, indexing='ij'), order=1, mode='wrap') for k in range(5)], -1)
    wall('planks', even(heal(a, 0, 4, 60, 12, 3, 1.45, 128), 260, .5), 1., 1.15, .8)
    a = np.roll(even(load('worn_corrugated_iron'), 160), -26, 1); wall('iron', a, 1., 1., .8)
    wall('rust', even(load('rusty_corrugated_iron', 0), 200, .5) * [1, 1, 1, 0, 1], 1., .5, 1.)
    wall('box', even(load('box_profile_metal_sheet'), 160), 1., 1.4, .3)
    wall('bark', even(load('palm_bark'), 200, .9), 1.3, 1.2, .7)
    o = lambda i: np.asarray(Image.fromarray((picture(f'{i}/{i}_1K-JPG_Opacity.jpg')[..., 0] * 255).astype('uint8')).resize((1024, 1024), 3), float) / 255
    save('leaks', np.dstack([o('Leaking001'), o('Leaking003'), o('Rust001')]), np.zeros((1024, 1024, 2)), o('Leaking007'), WALLS)
    print('all', round(sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) / 1024), 'KB')
main()
