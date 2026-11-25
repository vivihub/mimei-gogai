"""resume_render.py --script episodes/<id>.json [--out-name NAME] [--skip-render]
pipeline.py が TTS の後（audio/*.wav と audio/meta.json が揃った後）で止まったときの再開。TTS はやり直さない。
手順: (scenes/ と out/clipframes は pipeline.py が置いたものをそのまま使う) render_anim.py → out/mimei_merry_v2.mp4 を out/<name>/<name>.mp4 へ
→ thumbnail / custom thumb / description / script.json → render_short.py。
--skip-render は本編の mp4 が既に out/<name>/<name>.mp4 にあるとき（ショートや説明文だけ作り直す）。
2026-11-25 追加（モスマン・ロアノーク・ジェヴォーダンで3回手書きした手順をスクリプト化）。"""
import argparse, json, os, shutil, subprocess, sys, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pipeline, save_thumb
ROOT = pipeline.ROOT

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--script", default=os.path.join(ROOT, "script.json"))
    ap.add_argument("--out-name", default=None)
    ap.add_argument("--skip-render", action="store_true")
    a = ap.parse_args()
    script = json.load(open(a.script, encoding="utf-8"))
    pipeline.validate(script)
    name = a.out_name or f"mimei_{script.get('id', 'ep')}_{datetime.date.today():%Y%m%d}"
    if a.script != os.path.join(ROOT, "script.json"):
        shutil.copy(a.script, os.path.join(ROOT, "script.json"))
    assert os.path.exists(os.path.join(ROOT, "audio", "meta.json")), "audio/meta.json が無い（TTS から pipeline.py を実行）"
    outdir = os.path.join(ROOT, "out", name); os.makedirs(outdir, exist_ok=True)
    main_mp4 = os.path.join(outdir, f"{name}.mp4")
    if not a.skip_render:
        broken = os.path.join(ROOT, "out", "mimei_merry_v2.mp4")
        if os.path.exists(broken): os.remove(broken)   # 途中で死んだ壊れた mp4 を捨てる
        pipeline.sh([sys.executable, "render_anim.py"])
        shutil.move(broken, main_mp4)
    pipeline.thumbnail(script, os.path.join(outdir, f"{name}_thumb.jpg"))
    custom = save_thumb.custom_thumb_path(script.get("id", ""))
    if custom:
        shutil.move(os.path.join(outdir, f"{name}_thumb.jpg"), os.path.join(outdir, f"{name}_thumb_auto.jpg"))
        save_thumb.save_jpeg(save_thumb.normalize(open(custom, "rb").read()), os.path.join(outdir, f"{name}_thumb.jpg"))
        print("thumb: custom", os.path.relpath(custom, ROOT), flush=True)
    else:
        print("thumb: auto", flush=True)
    pipeline.description(script, script.get("sources", []), os.path.join(outdir, f"{name}_description.txt"))
    shutil.copy(os.path.join(ROOT, "script.json"), os.path.join(outdir, "script.json"))
    pipeline.sh([sys.executable, "render_short.py", "--out", os.path.join(outdir, f"{name}_short.mp4")])
    dur = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", main_mp4],
                         capture_output=True, text=True).stdout.strip()
    print(json.dumps({"outdir": outdir, "mp4": f"{name}.mp4", "duration_s": round(float(dur), 1)}, ensure_ascii=False))

if __name__ == "__main__":
    main()
