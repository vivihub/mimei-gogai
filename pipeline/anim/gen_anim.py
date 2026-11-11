import sys, base64, subprocess, os
from playwright.sync_api import sync_playwright
eid=sys.argv[1]; keys=sys.argv[2].split(','); snap=dict(x.split(':') for x in sys.argv[3].split(',')) if len(sys.argv)>3 else {}; out=f'/home/claude/mimei-gogai/pipeline/episodes/scenes/{eid}'; os.makedirs(out,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':1920,'height':1080}); pg.goto(f'file:///home/claude/mimei-gogai/pipeline/anim/scenes_{eid}.html')
    for k in keys:
        tmp=f'{out}/{k}.tmp.mp4'
        ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-crf','20','-preset','veryfast','-pix_fmt','yuv420p',tmp],stdin=subprocess.PIPE)
        for f in range(480):
            d=base64.b64decode(pg.evaluate(f'frame("{k}",{f},0.9)')); ff.stdin.write(d)
            if f==int(snap.get(k,200)): open(f'{out}/{k}.jpg','wb').write(d)
        ff.stdin.close()
        if ff.wait()==0: os.rename(tmp,f'{out}/{k}.mp4'); open(f'{out}/{k}.loop','w').close(); print('done',k,flush=True)
    b.close()
