#!/usr/bin/env python3
"""Cuts the recorded takes at their pauses, joins them to one file for each voice and writes js/lines.js: what each voice says, when, and where in its file.
    python3 tools/voices.py takes-folder
A take is one mp3 of ElevenLabs with its lines of tools/voices.json in order and a long pause after each: paolo.mp3, paolo_2.mp3, paolo_ride.mp3, and paolo_to.mp3 for the places a passenger asks for. Lines and takes must agree in number, or nothing is written. A line for the moment "-" is on the take but no longer used. What is said on a ride goes to a second file, <voice>_ride, so that nobody loads it who only walks."""
import json, os, re, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__)); src, out = sys.argv[1], os.path.join(here, '..', 'data', 'voices'); RATE = 24000
said = json.load(open(os.path.join(here, 'voices.json'))); to = said.pop('to'); lines, waves = {}, {}

def samples(f):
    raw = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(RATE), '-f', 's16le', '-'], capture_output=True, check=True).stdout
    return memoryview(raw).cast('h')

def cut(f, n):                                      # the n - 1 longest quiet stretches lie between the lines
    w = samples(f); step = RATE // 100; loud = [max(map(abs, w[i:i + step])) for i in range(0, len(w) - step, step)]; top = max(loud); on = [v > top * .02 for v in loud]
    first, last = on.index(True), len(on) - on[::-1].index(True); gaps, a = [], None
    for i in range(first, last):
        if not on[i] and a is None: a = i
        if on[i] and a is not None: gaps.append((i - a, a, i)); a = None
    gaps.sort(reverse=True); between = sorted((a, b) for _, a, b in gaps[:n - 1]); rest = gaps[n - 1][0] if len(gaps) >= n else 0
    if len(between) < n - 1: sys.exit(f'{f}: {len(between) + 1} lines found, {n} expected; nothing written')
    if between and min(b - a for a, b in between) < rest * 1.15: sys.exit(f'{f}: a pause inside a line is as long as one between lines; nothing written')
    ends = [first] + [x for g in between for x in g] + [last]
    return [w[max(0, ends[i] - 4) * step:(ends[i + 1] + 8) * step] for i in range(0, len(ends), 2)]

RIDE = ('ride', 'for', 'bump', 'drunk', 'fast', 'lost', 'idle', 'para', 'bye', 'to')
cuts = {}
for voice, takes in said.items():                    # all of them first, so a bad take changes nothing
    takes['to'] = [['to:' + k, re.sub(r' po\.$', ' ako.', t) if voice in ('loleng', 'lolo') else t] for k, t in to]      # the old do not say po to a driver
    for name, own in takes.items():
        for l, w in zip(own, cut(f'{src}/{voice}{"_" * bool(name)}{name}.mp3', len(own))):
            if l[0] != '-': cuts.setdefault(voice + '_ride' * (l[0].split(':')[0] in RIDE), []).append((l, w))
os.makedirs(out, exist_ok=True)
for voice, parts in cuts.items():
    pcm, at, lines[voice] = bytearray(), 0, []
    for (when, text), w in parts:
        top = max(map(abs, w)); k = 24000 / top; lines[voice].append([when, text, round(at / RATE, 2), round(len(w) / RATE, 2)])
        for v in w: pcm += int(v * k).to_bytes(2, 'little', signed=True)
        pcm += bytes(RATE // 5 * 2); at = len(pcm) // 2
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-b:a', '40k', '-map_metadata', '-1', f'{out}/{voice}.mp3'], input=bytes(pcm), check=True)
    print(voice, len(parts), 'lines', round(at / RATE, 1), 's', os.path.getsize(f'{out}/{voice}.mp3') // 1024, 'KB', 'shortest', min(l[3] for l in lines[voice]), 'longest', max(l[3] for l in lines[voice]))
body = ',\n'.join(f'  {v}: [\n' + ',\n'.join('    ' + json.dumps(l, ensure_ascii=False) for l in ls) + '\n  ]' for v, ls in lines.items())
open(os.path.join(here, '..', 'js', 'lines.js'), 'w').write('// Written by tools/voices.py from tools/voices.json: when it is said, the words, and where they begin and how long they last in data/voices/<voice>.mp3, in seconds.\nexport const LINES = {\n' + body + '\n};\n')
