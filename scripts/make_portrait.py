"""Builds public/portrait.bin, the halftone dots for the particle portrait in About.

    pip install opencv-python-headless numpy
    python scripts/make_portrait.py [photo] [cell_px]

1. Cuts the person out of the photo with GrabCut (the rectangles below are tuned
   for public/me-portrait.webp; adjust them for a different photo).
2. Samples a hex grid over a head-and-shoulders crop. Each dot stores its position,
   a depth (rounder towards the middle of the body), its darkness and whether it
   sits on the silhouette edge.

Output: uint16 x 5 per dot (x, y, z, tone, edge), plus public/portrait.json.
"""
import json
import os
import sys

import cv2
import numpy as np

ROOT = os.path.join(os.path.dirname(__file__), '..')
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'public', 'me-portrait.webp')
STEP = float(sys.argv[2]) if len(sys.argv) > 2 else 6.0

img = cv2.imread(SRC)
h, w = img.shape[:2]

# ---- 1. cut-out
mask = np.zeros((h, w), np.uint8)
bgd = np.zeros((1, 65), np.float64)
fgd = np.zeros((1, 65), np.float64)
cv2.grabCut(img, mask, (70, 15, 670, h - 16), bgd, fgd, 6, cv2.GC_INIT_WITH_RECT)
cv2.rectangle(mask, (230, 170), (380, 300), cv2.GC_FGD, -1)  # face
cv2.rectangle(mask, (250, 420), (520, 850), cv2.GC_FGD, -1)  # shirt
cv2.rectangle(mask, (230, 900), (520, 1150), cv2.GC_FGD, -1)  # trousers
cv2.rectangle(mask, (740, 0), (w - 1, h - 1), cv2.GC_BGD, -1)  # right edge
cv2.rectangle(mask, (0, 0), (60, h - 1), cv2.GC_BGD, -1)  # left edge
cv2.grabCut(img, mask, None, bgd, fgd, 5, cv2.GC_INIT_WITH_MASK)
m = np.where((mask == 1) | (mask == 3), 255, 0).astype(np.uint8)
m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
n, lab, stats, _ = cv2.connectedComponentsWithStats(m)
m = np.where(lab == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA]), 255, 0).astype(np.uint8)
# fill holes (shiny spots GrabCut calls background)
flood = m.copy()
cv2.floodFill(flood, np.zeros((h + 2, w + 2), np.uint8), (0, 0), 255)
m = cv2.morphologyEx(m | cv2.bitwise_not(flood), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))

# ---- 2. head-and-shoulders crop, roughly 3:4
X0, X1, Y0, Y1 = 30, 690, 0, 880
img, m = img[Y0:Y1, X0:X1], m[Y0:Y1, X0:X1]
h, w = m.shape
gray = cv2.GaussianBlur(cv2.medianBlur(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), 5), (3, 3), 0)
g = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(gray).astype(np.float32) / 255.0
orig = 1.0 - cv2.GaussianBlur(gray, (9, 9), 0).astype(np.float32) / 255.0
# CLAHE brings out the face; blending in the plain tone stops the black shirt breaking up
dark = np.clip(0.6 * (1.0 - g) ** 1.25 + 0.4 * orig ** 1.1, 0, 1)
dist = cv2.distanceTransform((m > 128).astype(np.uint8), cv2.DIST_L2, 5)
dist = np.sqrt(dist / dist.max())
sil = cv2.dilate(cv2.Canny(m, 50, 150), np.ones((3, 3), np.uint8))

r = int(STEP // 2)
pts = []
row, y = 0, STEP / 2
while y < h:
    x = STEP / 2 + (STEP / 2 if row % 2 else 0)
    while x < w:
        xi, yi = int(x), int(y)
        if m[yi, xi] >= 128:
            d = float(dark[max(0, yi - r):yi + r + 1, max(0, xi - r):xi + r + 1].mean())
            pts.append((x, y, dist[yi, xi], d, 1.0 if sil[yi, xi] else 0.0))
        x += STEP
    y += STEP * 0.866
    row += 1

P = np.array(pts, np.float32)
xs = (P[:, 0] / w - 0.5) * (w / h) * 2
ys = -(P[:, 1] / h - 0.5) * 2


def q(a, lo, hi):
    return np.clip((a - lo) / (hi - lo) * 65535, 0, 65535).astype(np.uint16)


out = np.stack([q(xs, -1, 1), q(ys, -1, 1), q(P[:, 2], 0, 1), q(P[:, 3], 0, 1), (P[:, 4] * 65535).astype(np.uint16)], 1)
out.tofile(os.path.join(ROOT, 'public', 'portrait.bin'))
with open(os.path.join(ROOT, 'public', 'portrait.json'), 'w') as f:
    json.dump({'count': int(len(P)), 'stride': 5, 'cell': STEP / h * 2}, f)
print(f'{len(P)} dots written')
