# Smoothness QA after bento-ui-motion-grid/scripts/smoothness.py: per-region mean abs grey diff between
# consecutive frames of a recording; a frame whose diff is > 4x the median of its +-6 neighbours (and > 1.0)
# is a SPIKE = a pop, jump or hard swap. Usage: python smooth.py clip.mp4 [rows cols] [fps]
import subprocess, sys, numpy as np
src = sys.argv[1]; R, C = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (4, 2)
fps = int(sys.argv[4]) if len(sys.argv) > 4 else 60
W, H = 256, 384 if "-m" in src or "mobile" in src else 240
if not ("-m" in src or "mobile" in src): W, H = 384, 240
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-vf", f"fps={fps},scale={W}:{H},format=gray", "-f", "rawvideo", "-"],
                     capture_output=True, check=True).stdout
F = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)
D = np.abs(np.diff(F, axis=0))
big = 0
for r in range(R):
    for c in range(C):
        reg = D[:, r*H//R:(r+1)*H//R, c*W//C:(c+1)*W//C].mean(axis=(1, 2))
        sp = []
        for i in range(len(reg)):
            nb = np.concatenate([reg[max(0, i-6):i], reg[i+1:i+7]])
            if reg[i] > 1.0 and reg[i] > 4 * np.median(nb) + .2: sp.append((round(i / fps, 2), round(float(reg[i]), 1)))
        b = [s for s in sp if s[1] > 2.0]; big += len(b)
        print(f"r{r}c{c} max {reg.max():5.1f} spikes {len(sp):3d} big {b[:8]}")
print("BIG SPIKES:", big, " (time s, diff)")
