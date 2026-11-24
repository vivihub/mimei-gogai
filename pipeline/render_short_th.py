#!/usr/bin/env python3
"""タイ語吹き替え・リール完結版の縦ショート（1080x1920、約60秒）。

  python3 render_short_th.py episodes/th/<id>_th.json --out out/<name>/<name>_short_th.mp4

前提: pipeline.py（または resume）が済んでいて script.json・scenes/・out/clipframes/ がある（場面ループを使うため）。
音声は th_tts.py が作った audio_th/<id>/*.wav。render_short.py の描画（ヘッダー・場面・字幕帯・話者）を再利用し、
フォント・番組名・話者名・折り返しだけタイ語用に差し替える。締めカードは YouTube 誘導ではなくフォロー誘導。
"""
import argparse, glob, json, os, subprocess, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import render as R
import render_short as S
import fx as FX

ROOT = R.ROOT
TH = os.path.join(ROOT, "th", "fonts")
SERIF_TH = os.path.join(TH, "Chonburi-Regular.ttf")     # 見出し（太い飾り書体）
SANS_TH = os.path.join(TH, "Sarabun-Bold.ttf")          # 本文・字幕
SANS_TH_R = os.path.join(TH, "Sarabun-Regular.ttf")
COMB = set("ัิีึืฺุู็่้๊๋์ํ๎")   # 結合記号（前の子音から離さない）
SW, SH, FPS, SR, GAP, END_DUR = S.SW, S.SH, S.FPS, S.SR, S.GAP, 3.5
PUNCH_DUR = S.PUNCH_DUR


def F(path, size, idx=0):
    return ImageFont.truetype(path, size, layout_engine=ImageFont.Layout.RAQM)


def wrap_th(text, font, max_w, d):
    """| と空白を改行候補に貪欲に折り返す。候補が無く幅を超えるときだけ、結合記号の前以外で切る。"""
    toks, cur = [], ""
    for ch in text:
        if ch == "|": toks.append(cur); cur = ""
        elif ch == " ": toks.append(cur + " "); cur = ""
        else: cur += ch
    toks.append(cur)
    lines, line = [], ""
    for t in toks:
        if not t: continue
        if line and d.textlength((line + t).rstrip(), font=font) > max_w:
            lines.append(line.rstrip()); line = t
        else:
            line += t
        while d.textlength(line.rstrip(), font=font) > max_w and len(line) > 1:   # 1 トークンが長すぎる → 文字で切る
            k = len(line) - 1
            while k > 1 and (d.textlength(line[:k], font=font) > max_w or line[k] in COMB): k -= 1
            lines.append(line[:k]); line = line[k:]
    if line.strip(): lines.append(line.rstrip())
    return lines


def install(cfg):
    """render / render_short の日本語部品をタイ語用に差し替える（このプロセス内だけ）。"""
    R.SERIF, R.SANS = SANS_TH, SANS_TH_R
    R.F = F; S.R.F = F
    R.wrap = wrap_th; S.R.wrap = wrap_th
    R.CHANNEL = cfg.get("brand", "เล่าให้ฟังหน่อย สถานีลี้ลับ")
    R.LABEL = cfg.get("tagline", "เรื่องลี้ลับ · พากย์ไทย")
    R.NAMES = {"mimei": ("มิเมอิ", "", R.NAMES["mimei"][2]), "hasu": ("ฮาสุ", "", R.NAMES["hasu"][2]), "yomi": ("โยมิ", "", R.NAMES["yomi"][2])}


def header_th(d, cfg):
    """render_short.header のタイ語版（題名は Chonburi、問いは Sarabun）。"""
    d.line([(50, 70), (SW - 50, 70)], fill=R.INK, width=3); d.line([(50, 76), (SW - 50, 76)], fill=R.INK, width=1)
    d.text((60, 86), R.CHANNEL, font=F(SERIF_TH, 40), fill=R.INK)
    bf = F(SANS_TH, 26); bw = d.textlength(cfg.get("badge", "ฉบับพิเศษ"), font=bf)
    d.rounded_rectangle([SW - bw - 100, 92, SW - 60, 142], radius=4, outline=R.SEAL, width=3)
    d.text((SW - bw / 2 - 80, 117), cfg.get("badge", "ฉบับพิเศษ"), font=bf, fill=R.SEAL, anchor="mm")
    d.line([(50, 160), (SW - 50, 160)], fill=R.RULE, width=1)
    d.text((60, 186), R.LABEL, font=F(SANS_TH_R, 30), fill=R.SEAL)
    tf = F(SERIF_TH, 80); y = 236
    for ln in wrap_th(cfg["title"], tf, SW - 120, d)[:2]:
        d.text((60, y), ln, font=tf, fill=R.INK); y += 104
    hf = F(SANS_TH, 36)
    for ln in wrap_th(cfg["question"], hf, SW - 120, d)[:2]:
        d.text((60, y + 6), ln, font=hf, fill=R.ACCENT); y += 50
    return y


def punch_th(img, cfg):
    d = ImageDraw.Draw(img, "RGBA")
    hf = F(SERIF_TH, 92)
    lines = wrap_th(cfg["question"], hf, SW - 140, d)[:3]
    lh = int(hf.size * 1.35); h = lh * len(lines) + 90; y0 = 760 - h // 2
    d.rectangle([0, y0, SW, y0 + h], fill=(10, 6, 16, 215))
    d.line([(0, y0), (SW, y0)], fill=S.HOOK_COL, width=4); d.line([(0, y0 + h), (SW, y0 + h)], fill=S.HOOK_COL, width=4)
    y = y0 + 40
    for ln in lines:
        d.text((SW // 2 + 4, y + 4), ln, font=hf, fill="#000000", anchor="ma")
        d.text((SW // 2, y), ln, font=hf, fill=S.HOOK_COL, anchor="ma"); y += lh
    return img


def end_frame_th(cfg):
    e = cfg.get("end", {})
    img = S.background(); d = ImageDraw.Draw(img); header_th(d, cfg)
    p = R.portraits["mimei"]; s = 780 / p.height
    p = p.resize((int(p.width * s), 780), Image.LANCZOS)
    img.paste(p, (SW // 2 - p.width // 2, 560), p)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([90, 1400, SW - 90, 1500], radius=8, fill=R.ACCENT)
    d.text((SW // 2, 1450), e.get("cta", "กดติดตาม · ตอนใหม่ทุกวัน"), font=F(SANS_TH, 40), fill="#1A1224", anchor="mm")
    d.text((SW // 2, 1560), e.get("handle", "@ikaihousou_thailand"), font=F(SANS_TH, 44), fill=R.INK, anchor="mm")
    d.text((SW // 2, 1630), e.get("sub", ""), font=F(SANS_TH_R, 30), fill=R.INK2, anchor="mm")
    d.text((60, SH - 70), e.get("credit", "เสียงพากย์ไทย: AI · แอนิเมชันสร้างอัตโนมัติ"), font=F(SANS_TH_R, 24), fill=R.MUTED)
    return img


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("cfg"); ap.add_argument("--out", required=True); a = ap.parse_args()
    cfg = json.load(open(a.cfg, encoding="utf-8")); install(cfg)
    S.header = lambda d, script: header_th(d, cfg)          # frame() が呼ぶヘッダーを差し替え
    meta = json.load(open(os.path.join(ROOT, "audio_th", cfg["id"], "meta.json"), encoding="utf-8"))
    lines = cfg["lines"]; assert len(meta) == len(lines)
    # 場面と fx（行に無ければ前の行から継続。舞台に戻ると解除）
    scenes, fxs, cur_sc, cur_fx = [], [], "", set()
    for ln in lines:
        if "scene" in ln: cur_sc = ln["scene"]
        if "fx" in ln: cur_fx = FX.parse(ln["fx"])
        if not cur_sc: cur_fx = set()
        scenes.append(cur_sc); fxs.append(set(cur_fx))
    work = os.path.join(ROOT, "out", "short_th_frames"); os.makedirs(work, exist_ok=True)
    # 音声: 行 + GAP、末尾に締めカードぶんの無音、BGM を敷く
    chunks, gap = [], np.zeros(int(GAP * SR), np.int16)
    for m in meta:
        with wave.open(m["wav"]) as w: chunks.append(np.frombuffer(w.readframes(w.getnframes()), np.int16))
        chunks.append(gap)
    chunks.append(np.zeros(int(END_DUR * SR), np.int16))
    voice = np.concatenate(chunks).astype(np.float32) / 32768
    mix = voice + S.load_bgm(len(voice))
    peak = np.abs(mix).max(); mix = mix * (0.98 / peak) if peak > 0.98 else mix
    wavp = os.path.join(work, "short_th.wav")
    with wave.open(wavp, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{SW}x{SH}", "-r", str(FPS),
                           "-i", "-", "-i", wavp, "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
                           "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", a.out], stdin=subprocess.PIPE)
    t = 0.0; total = 0.0; script = {"title": cfg["title"], "thumb_text": cfg["question"]}
    for n, (ln, m) in enumerate(zip(lines, meta)):
        sc = scenes[n]; text = ln["t"]
        dur = m["dur"] + GAP; nf = int(round(dur * FPS))
        clip = R.clip_frames(sc) if sc else None
        still = S.frame(script, ln["c"], text, sc)
        for f in range(nf):
            tt = t + f / FPS
            if clip or fxs[n]:
                bg = R.clip_frame(sc, tt) if clip else R.SCENES[sc]
                if fxs[n]: bg = FX.apply(bg, fxs[n], tt, tt - t, n)
                fr = S.frame(script, ln["c"], text, sc, bg)
            else: fr = still
            if n == 0 and tt < PUNCH_DUR: fr = punch_th(fr.copy(), cfg)
            ff.stdin.write(fr.convert("RGB").tobytes())
        t += nf / FPS; total += dur
    end = end_frame_th(cfg).convert("RGB").tobytes()
    for _ in range(int(END_DUR * FPS)): ff.stdin.write(end)
    ff.stdin.close(); ff.wait(); total += END_DUR
    print(json.dumps({"short_th": a.out, "lines": len(lines), "duration_s": round(total, 1)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
