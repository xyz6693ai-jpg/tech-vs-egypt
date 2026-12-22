# 工單77 挑款頁用的圖：從遊戲首頁圖 img/A108.jpg 拆出來（原圖不改，產出都放 pick77/）
#   綠光一律改成青色（綠色只留給毒）。用法：pip install numpy scipy opencv-python-headless pillow；python3 pick77/bake.py
import numpy as np, cv2, os
from scipy import ndimage as ndi
R = os.path.join(os.path.dirname(__file__), '..'); OUT = os.path.join(R, 'pick77')
src = cv2.imread(os.path.join(R, 'img/A108.jpg'))[:, :, ::-1].astype(np.float32) / 255
H, W = src.shape[:2]; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
def hsv(a): return cv2.cvtColor(a, cv2.COLOR_RGB2HSV)
def rgb(a): return cv2.cvtColor(a.astype(np.float32), cv2.COLOR_HSV2RGB)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def poly(pts):
    m = np.zeros((H * 4, W * 4), np.uint8); cv2.fillPoly(m, [np.int32(np.array(pts, np.float32) * 4)], 255)
    return cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
def save(name, c, a=None, q=88):
    c = np.clip(c, 0, 1); im = (c[:, :, ::-1] * 255).round().astype(np.uint8)
    if a is not None: im = np.dstack([im, (np.clip(a, 0, 1) * 255).round().astype(np.uint8)])
    cv2.imwrite(os.path.join(OUT, name), im, [cv2.IMWRITE_WEBP_QUALITY, q]); print(name, os.path.getsize(os.path.join(OUT, name)) // 1024, 'KB')

# 1. 綠 → 青：薄荷綠轉青；沙地上被照成黃綠的轉回沙色
h = hsv(src); hue, sat, val = h[..., 0], h[..., 1], h[..., 2]
sand = ss(44, 60, hue) * (1 - ss(118, 135, hue)) * (sat > .12)
mint = ss(118, 135, hue) * (1 - ss(188, 200, hue)) * (sat > .12)
lap = ((xx > 326) & (yy > 900)).astype(np.float32) # 筆電右邊的沙地：綠光整片轉回沙色
sand = np.maximum(sand, np.maximum(mint, ss(37, 43, hue) * (1 - ss(190, 200, hue)) * (sat > .12)) * lap); mint = mint * (1 - lap)
def recol(a, keep=1.0):
    q = hsv(a).copy(); cy = q.copy(); cy[..., 0] = 185; sd = q.copy(); sd[..., 0] = 36; sd[..., 1] = np.minimum(1, q[..., 1] * 1.05); sd[..., 2] = q[..., 2] * .92
    o = a * (1 - (mint + sand).clip(0, 1))[..., None] + rgb(cy) * mint[..., None] + rgb(sd) * (sand * (1 - mint))[..., None]
    return np.clip(o, 0, 1)
art = recol(src)

# 2. 前景（沙丘＋駭客＋石頭）
dune = [(780, 865), (750, 862), (700, 872), (650, 887), (600, 902), (555, 906), (500, 892), (470, 889), (450, 892), (410, 889), (380, 890), (340, 896), (300, 900), (250, 896), (210, 901), (155, 912), (100, 905), (0, 880), (0, H), (W, H)]
fg = poly(dune)
dark = (val < .33) & (xx < 190) & (yy > 772) & (yy < 925) & ~((hue > 100) & (sat > .45) & (val > .25) & (xx > 160))
lab, n = ndi.label(ndi.binary_opening(dark, iterations=1)); big = np.argmax(ndi.sum(dark, lab, range(1, n + 1))) + 1
hero = ndi.binary_fill_holes(ndi.binary_dilation(lab == big, iterations=1) | ((yy > 912) & (xx < 190)))
hero = cv2.GaussianBlur(hero.astype(np.float32), (0, 0), .7)
fg = np.maximum(fg, ss(.3, .75, hero) * (yy < 930)); fg = np.maximum(fg, ((yy > 874) & (xx < 60)) | ((yy > 893) & (xx < 140)))
save('fg.webp', art, fg)

# 3. 金字塔去背
pL = [(429, 430), (350, 499), (302, 546), (274, 570), (261, 582), (239, 601), (221, 610), (192, 641), (181, 645), (154, 675), (148, 679), (124, 701), (114, 706), (81, 738), (84, 746), (58, 750), (8, 794), (0, 798)]
pR = [(429, 430), (472, 465), (561, 549), (592, 577), (611, 598), (626, 609), (641, 620), (674, 652), (691, 667), (719, 699), (736, 711), (753, 733), (768, 740), (780, 752)]
pyr = poly(pL + [(0, 925), (780, 925)] + pR[::-1])
save('pyr.webp', art, pyr)
# 發光的縫（電路）單獨一層
tr = ss(135, 145, hue) * (1 - ss(180, 190, hue)) * ss(.30, .45, sat) * ss(.55, .75, val)
white = (val > .9) & (sat < .45) & (hue > 130) & (hue < 185); tr = np.maximum(tr, white * 1.0) * pyr * (1 - fg) * (yy > 436)
glow = cv2.GaussianBlur(tr, (0, 0), 7) * 1.1
ta = np.clip(tr + glow * .8, 0, 1); cyan = np.array([.21, .91, .95], np.float32)
save('traces.webp', cyan * (1 - tr[..., None] * .45) + tr[..., None] * .45, ta)
# 沒通電：縫變暗、整體蓋夜色
g = art @ np.array([.3, .59, .11], np.float32); base = art * .55 + g[..., None] * .45
hole = np.clip(cv2.dilate(tr, np.ones((3, 3))) * 1.2, 0, 1)[..., None]
halo = np.clip(mint * (yy > 440), 0, 1)[..., None]; base = base * (1 - halo) + (g[..., None] * np.array([1.0, .74, .5], np.float32) * .62) * halo
off = base * np.array([.30, .30, .46], np.float32) + np.array([.012, .016, .05], np.float32)
off = off * (1 - hole) + np.array([.035, .035, .075], np.float32) * hole
save('pyr_off.webp', off, pyr)

# 4. 電路版金字塔（B 款）：原圖的黑線變青線、縫變亮線、底是深藍半透明
gray = cv2.GaussianBlur(src @ np.array([.3, .59, .11], np.float32), (0, 0), .6)
ink = 1 - ss(.10, .30, val); ink = ink * (1 - ss(.0, 1, cv2.erode(ink, np.ones((9, 9))))) # 只留線，不要整塊黑
edge = np.hypot(cv2.Sobel(gray, cv2.CV_32F, 1, 0), cv2.Sobel(gray, cv2.CV_32F, 0, 1)); line = np.clip(ink * .95 + ss(.35, 1.1, edge) * .55, 0, 1)
m = pyr * (1 - fg * 0); g1 = cv2.GaussianBlur(line, (0, 0), 3.2) * .9
lum = g * .20
col = np.array([.02, .055, .13], np.float32) + lum[..., None] * np.array([.12, .75, 1.0], np.float32) + (line * .62 + g1 * .30)[..., None] * np.array([.16, .82, .92], np.float32)
col = col * (1 - tr[..., None]) + tr[..., None] * np.array([.55, .98, 1], np.float32) + (glow * .5)[..., None] * cyan
save('pyr_line.webp', col, pyr * (1 - ss(880, 922, yy)) * (1 - fg))
save('fg_line.webp', col * (1 - .35 * ss(1000, 1170, yy))[..., None], fg)

# 5. 天空底板（金字塔、駭客拿掉）
def row(y0, y1, xs): return np.median(src[y0:y1, xs].reshape(-1, 3), 0)
m0 = cv2.dilate(poly(pL + [(0, H), (780, H)] + pR[::-1]), np.ones((9, 9))) > .01
m0 |= (np.abs(xx - 429) < 60) & (yy > 170) & (yy < 470)
st = ((src[..., 1] > src[..., 2] * .56) & (src[..., 0] < src[..., 1] * .8) & (yy < 640) & ~m0).astype(np.uint8) # 原圖天上的綠色流星碼：拿掉（動畫自己畫青色的）
m0 |= cv2.dilate(cv2.morphologyEx(st, cv2.MORPH_CLOSE, np.ones((25, 5))), np.ones((15, 9))) > 0
sky = src.copy()
for y in range(H): # 每一排：洞的左右兩邊顏色接過去
    r = m0[y]; ok = np.where(~r)[0]
    if len(ok) > 8:
        for c in range(3): sky[y, :, c] = np.where(r, np.interp(np.arange(W), ok, cv2.blur(src[y, ok, c][None].astype(np.float32), (9, 1))[0]), src[y, :, c])
bl = cv2.GaussianBlur(sky, (0, 0), 6); mm = cv2.GaussianBlur(m0.astype(np.float32), (0, 0), 2)[..., None]; sky = sky * (1 - mm) + bl * mm
# 遠處沙丘重畫一整條（跟原圖一樣：亮面、暗面、黑線）
pk = [(-40, 716), (82, 665), (188, 726), (276, 690), (372, 734), (470, 698), (566, 738), (668, 694), (712, 706), (770, 672), (840, 700)]
S4 = 3; cv = np.zeros((H * S4, W * S4, 4), np.float32)
def fill(pts, c): cv2.fillPoly(cv, [np.int32(np.array(pts, np.float32) * S4)], (*c, 1.0), cv2.LINE_AA)
fill(pk + [(840, H), (-40, H)], (.745, .455, .235))
for (px, py), (nx, ny) in [(pk[i], pk[i + 1]) for i in (1, 3, 5, 7, 9)]: fill([(px, py), (nx, ny), (nx + 30, ny + 60), (px - 24, py + 95), (px - 52, py + 44)], (.555, .315, .235))
fill([(-40, 770), (120, 735), (300, 775), (480, 742), (640, 780), (840, 738), (840, H), (-40, H)], (.60, .345, .215))
fill([(-40, 830), (180, 800), (420, 838), (620, 806), (840, 842), (840, H), (-40, H)], (.47, .265, .19))
cv2.polylines(cv, [np.int32(np.array(pk, np.float32) * S4)], False, (.10, .06, .07, 1.0), 7, cv2.LINE_AA)
cv = cv2.resize(cv, (W, H), interpolation=cv2.INTER_AREA); da = cv[..., 3:4]; low = (yy > 640)[..., None]
sky = np.where(low, cv2.GaussianBlur(sky, (0, 0), 12) * 0 + sky[600:641].mean((0, 1)) * (1 - ss(640, 700, yy))[..., None] + np.array([.16, .30, .46], np.float32) * ss(640, 700, yy)[..., None], sky)
sky = sky * (1 - da) + cv[..., :3]
up = (yy < 640) & (sky[..., 0] < .4); sky[..., 1] = np.where(up, np.minimum(sky[..., 1], sky[..., 2] * .44 + .012), sky[..., 1])
save('sky.webp', sky)
