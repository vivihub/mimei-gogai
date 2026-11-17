"""preview_anim.py <html> <out.jpg> [frames=60,240]: 各場面の代表フレームを書き出し、PIL のグリッド1枚にまとめる（JS エラーも表示）"""
import sys, base64, io, os, time
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
html = os.path.abspath(sys.argv[1]); out = sys.argv[2]
frames = [int(x) for x in (sys.argv[3] if len(sys.argv) > 3 else "60,240").split(",")]
tiles = []
with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page(viewport={"width": 1920, "height": 1080})
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("file://" + html)
    keys = pg.evaluate("window.KEYS")
    print("keys", keys)
    for k in keys:
        for f in frames:
            try:
                t0 = time.time()
                d = base64.b64decode(pg.evaluate(f'frame("{k}",{f},0.8)'))
                dt = time.time() - t0
                im = Image.open(io.BytesIO(d)).convert("RGB").resize((640, 360))
                print(f"{k} f={f} {dt:.2f}s")
            except Exception as e:
                print("ERR", k, f, str(e)[:300]); im = Image.new("RGB", (640, 360), (120, 0, 0))
            ImageDraw.Draw(im).text((8, 8), f"{k} f={f}", fill=(255, 255, 0))
            tiles.append(im)
    b.close()
    print("pageerrors", errs[:5])
cols = len(frames); rows = (len(tiles) + cols - 1) // cols
g = Image.new("RGB", (640 * cols, 360 * rows))
for i, t in enumerate(tiles): g.paste(t, ((i % cols) * 640, (i // cols) * 360))
g.save(out, quality=85); print("saved", out, g.size)
