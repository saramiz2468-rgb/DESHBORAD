"""Original score + sound design for the MUSIC STYLE brand reveal (37 s, 120 BPM).

Everything here is synthesized from scratch (no samples), so there is no licensing issue.
It is the temp / fallback score: when a licensed track is supplied, put it in assets/audio/
and run with --music <file> --drop <seconds-in-track> to replace the music stem while keeping
the synchronized sound effects.

Writes assets/audio/music.wav, assets/audio/sfx.wav and assets/audio/soundtrack.wav.
"""
import argparse
import subprocess
import wave
from pathlib import Path

import numpy as np

SR = 44100
DUR = 37.0
N = int(SR * DUR)
BEAT = 0.5  # 120 BPM
rng = np.random.default_rng(7)
OUT = Path(__file__).resolve().parent.parent / "assets" / "audio"


def tl(sec):
    return np.arange(int(sec * SR)) / SR


def place(buf, sig, t0, gain=1.0):
    i = int(round(t0 * SR))
    if i >= len(buf):
        return
    j = min(len(buf), i + len(sig))
    if sig.ndim == 1:
        sig = np.stack([sig, sig], 1)
    buf[i:j] += sig[: j - i] * gain


def onepole_lp(x, fc):
    """time-varying one-pole lowpass; fc scalar or array (Hz)"""
    fc = np.broadcast_to(np.asarray(fc, dtype=float), x.shape)
    a = np.exp(-2 * np.pi * fc / SR)
    y = np.empty_like(x)
    acc = 0.0
    for n in range(len(x)):
        acc = (1 - a[n]) * x[n] + a[n] * acc
        y[n] = acc
    return y


def lp_fft(x, fc):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / np.sqrt(1 + (f / fc) ** 4)
    return np.fft.irfft(X, len(x))


def hp_fft(x, fc):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / np.sqrt(1 + (fc / np.maximum(f, 1)) ** 4)
    return np.fft.irfft(X, len(x))


def reverb(x, sec=2.2, mix=0.35, seed=1):
    r = np.random.default_rng(seed)
    n = int(sec * SR)
    t = np.arange(n) / SR
    irL = r.standard_normal(n) * np.exp(-t * 6.9 / sec)
    irR = r.standard_normal(n) * np.exp(-t * 6.9 / sec)
    irL, irR = lp_fft(irL, 6000), lp_fft(irR, 6000)
    irL /= np.sqrt((irL ** 2).sum()); irR /= np.sqrt((irR ** 2).sum())
    m = x if x.ndim == 1 else x.mean(1)
    L = np.fft.irfft(np.fft.rfft(m, len(m) + n) * np.fft.rfft(irL, len(m) + n), len(m) + n)
    R = np.fft.irfft(np.fft.rfft(m, len(m) + n) * np.fft.rfft(irR, len(m) + n), len(m) + n)
    dry = np.zeros((len(m) + n, 2))
    dry[: len(m)] = x[:, None] if x.ndim == 1 else x
    return dry * (1 - mix) + np.stack([L, R], 1) * mix


# ---------------- instruments ----------------
def kick(gain=1.0, punch=1.0):
    t = tl(0.55)
    f = 45 + 110 * np.exp(-t * 28) * punch
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-t * 6.5)
    s += 0.25 * hp_fft(rng.standard_normal(len(t)), 2500) * np.exp(-t * 90)
    return np.tanh(s * 1.6) * gain


def sub_boom(sec=3.0, f0=55, f1=32):
    t = tl(sec)
    f = f1 + (f0 - f1) * np.exp(-t * 3)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.4)
    return np.tanh(s * 2.2) * 0.9


def hat(open_=False):
    t = tl(0.25 if open_ else 0.06)
    s = hp_fft(rng.standard_normal(len(t)), 7000) * np.exp(-t * (18 if open_ else 70))
    return s * 0.35


def clap():
    t = tl(0.35)
    n = rng.standard_normal(len(t))
    env = np.exp(-t * 18) + 0.6 * np.exp(-np.maximum(t - 0.012, 0) * 22) * (t > 0.012)
    s = lp_fft(hp_fft(n, 900), 5000) * env
    s += 0.3 * np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30)
    return s * 0.6


def metal_hit(sec=2.5, base=1.0, gain=1.0):
    t = tl(sec)
    parts = [(410, 1.0, 3.0), (1093, 0.7, 4.0), (1731, 0.5, 5.5), (2467, 0.4, 7), (3391, 0.3, 9), (5120, 0.2, 12)]
    s = sum(a * np.sin(2 * np.pi * f * base * t + i) * np.exp(-t * d) for i, (f, a, d) in enumerate(parts))
    s += 0.8 * hp_fft(rng.standard_normal(len(t)), 3000) * np.exp(-t * 60)
    return s * 0.35 * gain


def impact(gain=1.0, metal=True, sub=True):
    out = np.zeros(int(3.5 * SR))
    if sub:
        b = sub_boom(3.0)
        out[: len(b)] += b
    k = kick(1.0, 1.3)
    out[: len(k)] += k * 0.9
    if metal:
        m = metal_hit(3.0)
        out[: len(m)] += m
    n = lp_fft(rng.standard_normal(int(1.2 * SR)), 1800) * np.exp(-tl(1.2) * 5) * 0.5
    out[: len(n)] += n
    return reverb(out, 2.4, 0.3) * gain


def whoosh(sec=0.8, rise=True, gain=1.0):
    t = tl(sec)
    u = t / sec
    env = np.sin(np.pi * u) ** 2 if not rise else (u ** 2.2) * np.exp(-((u - 1) ** 2) * 0) * (1 - np.clip((u - 0.92) / 0.08, 0, 1))
    fc = 300 + 7000 * (u ** 1.5 if rise else np.sin(np.pi * u))
    n = rng.standard_normal(len(t))
    s = onepole_lp(n, fc) - onepole_lp(n, fc * 0.25)
    s = s * env
    pan = np.linspace(-0.7, 0.7, len(t))
    st = np.stack([s * (1 - pan) / 2, s * (1 + pan) / 2], 1) * 2.2
    return st * gain


def swoosh(sec=0.45, gain=1.0):
    """fast pass-by: band sweep up then down, panned across"""
    return whoosh(sec, rise=False, gain=gain)


def riser(sec=2.5, gain=1.0):
    t = tl(sec)
    u = t / sec
    n = rng.standard_normal(len(t))
    s = onepole_lp(n, 200 + 9000 * u ** 2) * (u ** 2)
    tone = np.sin(2 * np.pi * np.cumsum(110 + 770 * u ** 2) / SR) * (u ** 3) * 0.25
    tone += np.sin(2 * np.pi * np.cumsum(220 + 1540 * u ** 2) / SR) * (u ** 3) * 0.12
    return (s * 0.7 + tone) * gain


def saw(f, t, n=14):
    return sum(np.sin(2 * np.pi * f * k * t) / k for k in range(1, n))


def bass_note(f, sec, gain=1.0):
    t = tl(sec)
    s = saw(f, t, 10) + 0.6 * np.sin(2 * np.pi * f / 2 * t)
    env = np.minimum(1, t / 0.005) * np.exp(-t * 2.5)
    s = lp_fft(s * env, 420)
    return np.tanh(s * 1.4) * gain * 0.5


def pad(freqs, sec, cutoff=1400, gain=1.0, attack=0.8):
    t = tl(sec)
    s = np.zeros((len(t), 2))
    for i, f in enumerate(freqs):
        for d, side in ((-0.12, 0), (0.12, 1), (0.0, 0), (0.05, 1)):
            s[:, side] += saw(f * (1 + d / 100), t + 0.01 * i, 8) * 0.12
    env = np.minimum(1, t / attack) * np.minimum(1, (sec - t) / 0.8)
    s[:, 0] = lp_fft(s[:, 0], cutoff) * env
    s[:, 1] = lp_fft(s[:, 1], cutoff) * env
    return s * gain


def shimmer(sec=1.5, gain=1.0):
    t = tl(sec)
    s = sum(np.sin(2 * np.pi * f * t + i) * np.exp(-t * 2) for i, f in enumerate([2093, 2637, 3136, 4186]))
    s *= np.minimum(1, t / 0.05)
    return reverb(s * 0.12, 2.0, 0.5) * gain


def snare_roll(t0, t1, buf, gain=0.5):
    t = t0
    step = 0.125
    while t < t1:
        u = (t - t0) / (t1 - t0)
        place(buf, clap(), t, gain * (0.3 + 0.7 * u))
        step = 0.125 if u < 0.5 else (0.0625 if u < 0.85 else 0.03125)
        t += step


# ---------------- music stem ----------------
def build_music():
    M = np.zeros((N, 2))
    A1, C2, D2, E2, F2, G2 = 55.0, 65.41, 73.42, 82.41, 87.31, 98.0
    am = [110.0, 130.81, 164.81, 220.0]       # A minor
    fm = [87.31, 110.0, 130.81, 174.61]        # F major
    gm = [98.0, 123.47, 146.83, 196.0]         # G major
    em = [82.41, 123.47, 164.81, 196.0]        # E minor

    # 0-6: pulse, drone, tunnel drive
    place(M, pad([55, 110, 164.81], 6.0, 500, 0.9, 1.5), 0.0)
    for b in (0.0, 0.5):
        place(M, kick(0.8), b)
    for i, b in enumerate(np.arange(2.0, 6.0, BEAT)):
        place(M, kick(0.9), b)
        place(M, bass_note([A1, A1, C2, A1][i % 4], 0.45, 0.9), b + 0.25)
    for b in np.arange(2.0, 6.0, 0.125):
        place(M, hat(), b, 0.5 if (b * 8) % 2 else 0.8)
    place(M, riser(2.0, 0.55), 2.6)
    place(M, riser(1.4, 0.5), 4.6)

    # 6-14: ribbon world groove (chord per bar: Am F G Em)
    prog = [am, fm, gm, em]
    roots = [A1, F2 / 2 * 2, G2 / 2 * 2, E2]
    roots = [A1, 43.65, 49.0, 41.2]
    for bar in range(4):
        t0 = 6.0 + bar * 2.0
        place(M, pad(prog[bar], 2.05, 1800 if bar < 2 else 2600, 0.7, 0.2), t0)
        for k in range(4):
            b = t0 + k * BEAT
            place(M, kick(1.0), b)
            if k in (1, 3):
                place(M, clap(), b, 0.7)
            for e in (0.0, 0.25):
                place(M, bass_note(roots[bar] * (2 if e else 1), 0.24, 0.85), b + e)
        for h in np.arange(t0, t0 + 2.0, 0.125):
            place(M, hat(open_=(round((h - t0) / 0.125) % 4 == 2)), h, 0.55)
    snare_roll(10.0, 11.0, M, 0.45)

    # 14-19: old logo — drums out, tension drone and clock ticks
    place(M, pad([55, 58.27, 110, 116.54], 5.2, 700, 1.0, 1.0), 14.0)
    for b in np.arange(14.0, 19.0, 0.25):
        place(M, hat(), b, 0.25)
    for b in np.arange(16.0, 19.0, 1.0):
        place(M, kick(0.6, 0.5), b)

    # 19-25.05: beat returns, building to the black frame
    place(M, pad([110, 130.81, 164.81], 6.0, 1200, 0.6, 1.0), 19.0)
    for i, b in enumerate(np.arange(20.0, 25.0, BEAT)):
        place(M, kick(1.0), b)
        if i % 2 == 1:
            place(M, clap(), b, 0.6)
        place(M, bass_note(A1 if (i // 4) % 2 == 0 else 43.65, 0.24, 0.85), b + 0.25)
    for h in np.arange(20.0, 25.0, 0.125):
        place(M, hat(), h, 0.5)
    place(M, riser(2.55, 0.9), 22.5)
    snare_roll(24.0, 25.0, M, 0.55)

    # 25.05-26: silence (held beat)
    # 26-28: blue light, build to the drop
    place(M, pad([55, 82.41, 110], 2.2, 600, 0.9, 1.2), 26.0)
    place(M, riser(1.6, 0.9), 26.4)

    # 28-34: DROP — full groove, big chords
    for bar in range(3):
        t0 = 28.0 + bar * 2.0
        chord = [am, fm, gm][bar]
        place(M, pad([c * 2 for c in chord] + chord, 2.05, 3200, 0.85, 0.05), t0)
        for k in range(4):
            b = t0 + k * BEAT
            place(M, kick(1.1, 1.2), b)
            if k in (1, 3):
                place(M, clap(), b, 0.8)
            for e in (0.0, 0.25):
                place(M, bass_note([A1, 43.65, 49.0][bar] * (2 if e else 1), 0.24, 1.0), b + e)
        for h in np.arange(t0, t0 + 2.0, 0.125):
            place(M, hat(open_=(round((h - t0) / 0.125) % 4 == 2)), h, 0.6)
    # 34-37: resolve on A minor and fade
    place(M, pad([110, 130.81, 164.81, 220, 329.63], 3.0, 2200, 0.9, 0.05), 34.0)
    place(M, kick(1.0, 1.0), 34.0)
    place(M, sub_boom(3.0, 55, 40), 34.0, 0.6)

    # sidechain duck under kicks
    duck = np.ones(N)
    for b in np.arange(0, DUR, BEAT):
        if 14.0 <= b < 20.0 or 25.0 <= b < 28.0:
            continue
        i = int(b * SR)
        n = int(0.25 * SR)
        j = min(N, i + n)
        duck[i:j] = np.minimum(duck[i:j], 0.45 + 0.55 * (np.arange(j - i) / n) ** 0.7)
    M *= duck[:, None]
    # master fades: silence after the black frame and a clean end
    g = np.ones(N)
    t = np.arange(N) / SR
    g[(t >= 25.1) & (t < 26.0)] = 0.0
    g *= np.clip((37.0 - t) / 2.6, 0, 1)
    return M * g[:, None]


# ---------------- sfx stem (synced to the picture) ----------------
def build_sfx():
    S = np.zeros((N, 2))
    # Shot 01
    for t0 in (0.0, 0.5):
        place(S, sub_boom(1.2, 60, 38), t0, 0.5)
    place(S, swoosh(0.3, 0.8), 0.86)
    place(S, impact(0.8), 1.12)
    place(S, swoosh(0.3, 0.8), 1.42)
    place(S, impact(0.7, sub=False), 1.6)
    place(S, swoosh(0.3, 0.9), 1.9)
    place(S, impact(1.0), 2.1)
    place(S, whoosh(0.6, rise=False, gain=0.8), 2.4)
    for z in (3.0, 3.5, 3.75):
        place(S, metal_hit(0.6, 1.6, 0.5), z)
    place(S, whoosh(0.5, True, 0.7), 4.1)
    place(S, impact(0.8), 4.6)
    place(S, shimmer(1.4, 0.8), 4.7)
    # Shot 02 (ribbon recipe beats at 6 + recipe time)
    place(S, whoosh(0.7, False, 0.5), 6.0)
    place(S, whoosh(1.2, False, 0.6), 7.0)       # fold
    place(S, shimmer(1.0, 0.5), 8.8)            # accent sweep across the rows
    for b in (9.0, 9.3, 9.55, 9.75):            # bands fly past the lens
        place(S, swoosh(0.55, 0.9), b - 0.1)
    place(S, whoosh(0.8, True, 0.9), 10.3)      # wipe
    place(S, impact(0.9), 11.05)                # full cover
    place(S, swoosh(0.6, 0.8), 11.25)           # label ribbon slides in
    place(S, metal_hit(1.5, 0.8, 0.8), 11.75)
    place(S, whoosh(0.8, True, 0.9), 13.25)     # OLD LOGO wipe
    place(S, impact(0.8, metal=False), 14.0)
    # Shot 03
    place(S, shimmer(1.6, 0.5), 14.8)           # light sweep over the old logo
    place(S, swoosh(0.15, 0.6), 15.45)
    place(S, impact(1.1), 15.6)                 # stamp
    place(S, metal_hit(3.0, 0.7, 1.0), 15.6)
    # Shot 04
    place(S, impact(0.8, sub=True), 19.35)
    place(S, swoosh(0.4, 0.8), 19.95)
    place(S, whoosh(1.2, False, 0.6), 21.0)
    for b in (23.0, 23.3, 23.55, 23.75):
        place(S, swoosh(0.55, 0.9), b - 0.1)
    place(S, whoosh(0.8, True, 1.0), 24.3)
    place(S, impact(1.2), 25.05)                # sharp metallic hit on black
    place(S, metal_hit(3.5, 1.3, 1.2), 25.05)
    # Shot 05
    place(S, sub_boom(2.0, 40, 30), 26.0, 0.5)
    place(S, shimmer(1.6, 0.7), 26.1)           # Hebrew line
    place(S, whoosh(0.35, True, 0.7), 27.65)
    place(S, impact(1.4), 28.0)                 # THE DROP: logo hits
    place(S, metal_hit(3.0, 1.0, 1.0), 28.0)
    place(S, shimmer(2.0, 1.0), 28.1)
    place(S, whoosh(1.2, False, 0.6), 29.6)     # orbit
    place(S, whoosh(1.2, False, 0.6), 30.9)
    place(S, metal_hit(2.5, 2.0, 0.5), 33.4)    # logo settles
    place(S, shimmer(2.2, 0.8), 34.6)           # final specular glint
    return S


def write_wav(path, x):
    x = np.clip(x, -1, 1)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())


def norm(x, peak=0.89):
    return x * (peak / max(1e-9, np.abs(x).max()))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--music", help="licensed track to use instead of the synth score")
    ap.add_argument("--drop", type=float, help="time of the track's drop in seconds (aligned to 28.0 s)")
    a = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    sfx = build_sfx()
    write_wav(OUT / "sfx.wav", norm(sfx))
    if a.music:
        start = (a.drop or 28.0) - 28.0
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{max(0, start):.3f}", "-i", a.music, "-t", str(DUR),
                        "-af", "afade=t=out:st=34.4:d=2.6", "-ar", str(SR), "-ac", "2", str(OUT / "music.wav")], check=True)
    else:
        write_wav(OUT / "music.wav", norm(build_music()))
    # mix: music under the effects, then loudness-normalise for online delivery
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(OUT / "music.wav"), "-i", str(OUT / "sfx.wav"),
                    "-filter_complex", "[0]volume=0.80[m];[1]volume=0.70[s];[m][s]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.0:LRA=11",
                    "-ar", str(SR), str(OUT / "soundtrack.wav")], check=True)
    print("ok")
