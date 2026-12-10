#!/usr/bin/env python3
"""タイ語の台本（episodes/th/<id>_th.json）を edge-tts（Microsoft ニューラル音声、無料）で読み上げ、
audio_th/<id>/NN.wav（24kHz mono s16）と audio_th/<id>/meta.json を作る。

  python3 th_tts.py episodes/th/gevaudan_th.json

声: th-TH-NiwatNeural 一本（2026-11-24 時点で PremwadeeNeural は NoAudioReceived）。
三人はピッチと速度で描き分ける: ミメイ=標準、ハス=低く遅く（囁き）、ヨミ=やや高く速く。
各行は "say"（読み上げ用。数字・記号を開いた文）があればそれ、無ければ "t" から | と …… と引用符を除いた文を読む。
プロキシ環境では SSL_CERT_FILE=/root/.ccr/ca-bundle.crt を付けて実行する（certifi に CA を追記してもよい）。
"""
import asyncio, json, os, subprocess, sys, wave

VOICE = "th-TH-NiwatNeural"
STYLE = {"mimei": dict(rate="+0%", pitch="+0Hz"),
         "hasu": dict(rate="-18%", pitch="-14Hz"),
         "yomi": dict(rate="+6%", pitch="+22Hz")}
SR = 24000


def say_text(ln):
    s = ln.get("say") or ln["t"]
    for a, b in (("|", ""), ("……", " "), ("…", " "), ("“", ""), ("”", ""), ('"', ""), ("?", "")):
        s = s.replace(a, b)
    return " ".join(s.split())


async def synth(text, st, mp3):
    import edge_tts
    for attempt in range(3):
        try:
            await edge_tts.Communicate(text, VOICE, rate=st["rate"], pitch=st["pitch"], proxy=os.environ.get("HTTPS_PROXY") or None).save(mp3)
            if os.path.getsize(mp3) > 1000: return
        except Exception as e:  # NoAudioReceived など → 再試行
            print("retry", attempt, e, file=sys.stderr)
        await asyncio.sleep(2)
    raise SystemExit(f"TTS failed: {text[:40]}")


def main():
    cfgp = sys.argv[1]
    cfg = json.load(open(cfgp, encoding="utf-8"))
    root = os.path.dirname(os.path.abspath(__file__))
    out = os.path.join(root, "audio_th", cfg["id"]); os.makedirs(out, exist_ok=True)
    meta = []
    for i, ln in enumerate(cfg["lines"]):
        text = say_text(ln); st = STYLE.get(ln["c"], STYLE["mimei"])
        mp3 = os.path.join(out, f"{i:02d}.mp3"); wavp = os.path.join(out, f"{i:02d}.wav")
        asyncio.run(synth(text, st, mp3))
        # 前後の無音を詰め、ラウドネスを揃えて 24kHz mono に
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", mp3, "-af",
                        "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
                        "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", str(SR), "-ac", "1", "-sample_fmt", "s16", wavp], check=True)
        with wave.open(wavp) as w: dur = w.getnframes() / w.getframerate()
        meta.append({"i": i, "c": ln["c"], "wav": wavp, "dur": round(dur, 3), "text": text})
        print(f"{i:02d} {ln['c']:6s} {dur:5.2f}s {text[:50]}", flush=True)
    json.dump(meta, open(os.path.join(out, "meta.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("total", round(sum(m["dur"] for m in meta), 1), "s")


if __name__ == "__main__":
    main()
