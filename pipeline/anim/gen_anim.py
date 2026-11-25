"""gen_anim.py <id> <scenes.html> <key,key,...>
Canvas のコード描画場面を Chromium で 480 フレーム撮り、episodes/scenes/<id>/<key>.mp4（16秒・30fps・継ぎ目なしループ）＋ 代表フレーム <key>.jpg ＋ 空の <key>.loop を書く。
ffmpeg は一時名で書き、成功時にリネーム。2プロセス並列で呼んでよい（キーを分ける）。"""
import sys, base64, subprocess, os
from playwright.sync_api import sync_playwright
eid, html, keys = sys.argv[1], os.path.abspath(sys.argv[2]), sys.argv[3].split(',')
out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'episodes', 'scenes', eid); os.makedirs(out, exist_ok=True)
REP = {'hook': 230}   # 代表フレーム（hook は一番怖い瞬間）。それ以外は 200
for kv in (sys.argv[4].split(',') if len(sys.argv) > 4 else []):  # 第4引数 key:frame,... で代表フレームを指定（2026-11-25）
    k, v = kv.split(':'); REP[k] = int(v)
with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page(viewport={'width': 1920, 'height': 1080}); pg.goto('file://' + html)
    for k in keys:
        tmp = f'{out}/{k}.tmp.mp4'
        ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '20', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', tmp], stdin=subprocess.PIPE)
        for f in range(480):
            d = base64.b64decode(pg.evaluate(f'frame("{k}",{f},0.9)')); ff.stdin.write(d)
            if f == REP.get(k, 200): open(f'{out}/{k}.jpg', 'wb').write(d)
        ff.stdin.close()
        if ff.wait() == 0: os.rename(tmp, f'{out}/{k}.mp4'); open(f'{out}/{k}.loop', 'w').close(); print('done', k, flush=True)
        else: print('FAILED', k, flush=True)
    b.close()
