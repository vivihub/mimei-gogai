#!/usr/bin/env python3
"""PDCA 用の数値取得（2026-11-26〜、Shu 指示「テンポなども数値分析しながら日々 PDCA を回して」）。

YouTube Analytics API で「聞かせて、怪異放送。」の動画ごとの視聴数・平均視聴時間・平均視聴率・高評価・共有・登録増を取り、
台本側の数値（文字数・行数・結論までの秒数・1 秒あたりの文字数＝テンポ・ショートの構成）と並べて analytics/<date>.json と
analytics/episodes.csv に書く。定期タスクはこれを読んで「今回 1 つだけ変える」調整を決め、docs の PDCA ログに残す。

  YT_OAUTH_JSON=/home/claude/yt_oauth.json python3 analytics.py [--days 28] [--out analytics/]
  （youtube_oauth.json に yt-analytics.readonly が無いと 403 → youtube_device_auth.py で再取得。失敗しても台本側の数値だけは書く）
"""
import argparse, csv, datetime, glob, json, os, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
JST = datetime.timezone(datetime.timedelta(hours=9))

def script_stats():
    """episodes/*.json から台本側の数値（投稿済みのものは topics.json の done から URL を引く）。"""
    rows = {}
    done = {e["id"]: e for e in json.load(open(os.path.join(ROOT, "topics.json"), encoding="utf-8")).get("done", [])}
    for p in sorted(glob.glob(os.path.join(ROOT, "episodes", "*.json"))):
        try: s = json.load(open(p, encoding="utf-8"))
        except Exception: continue
        if not isinstance(s, dict) or "lines" not in s: continue
        L = s["lines"]; chars = sum(len(l["t"]) for l in L)
        k = next((i for i, l in enumerate(L) if l["t"].startswith("先に結論")), None)
        hook_chars = sum(len(L[i]["t"]) for i in range(0, k)) if k else None
        import re
        note = done.get(s["id"], {}).get("note", "")
        m = re.search(r"本編(\d+)分(\d+)秒", note); dur = int(m.group(1)) * 60 + int(m.group(2)) if m else None
        m2 = re.search(r"ショート(\d+)秒", note); sdur = int(m2.group(1)) if m2 else None
        urls = re.findall(r"https://youtu\.be/([A-Za-z0-9_-]{6,})", note)
        rows[s["id"]] = {"id": s["id"], "title": s.get("title"), "date": done.get(s["id"], {}).get("date"), "lines": len(L), "chars": chars,
                         "chapters": sum(1 for l in L if l.get("chapter")), "hook_chars": hook_chars, "conclusion_line": k,
                         "short_lines": sum(1 for l in L if l.get("short")), "telops": sum(1 for l in L if l.get("telop")),
                         "fx": sum(1 for l in L if l.get("fx") is not None), "main_sec": dur, "short_sec": sdur,
                         "chars_per_sec": round(chars / dur, 2) if dur else None,
                         "yt_main": urls[0] if urls else None, "yt_short": urls[1] if len(urls) > 1 else None}
    return rows

def yt_reports(creds, days):
    import requests
    end = datetime.datetime.now(JST).date(); start = end - datetime.timedelta(days=days)
    h = {"Authorization": f"Bearer {creds.token}"}
    out = {"range": [str(start), str(end)], "videos": [], "channel": None}
    base = "https://youtubeanalytics.googleapis.com/v2/reports"
    r = requests.get(base, headers=h, params={"ids": "channel==MINE", "startDate": str(start), "endDate": str(end),
                                                 "metrics": "views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,likes,shares,subscribersGained,subscribersLost"})
    r.raise_for_status(); out["channel"] = dict(zip([c["name"] for c in r.json()["columnHeaders"]], (r.json().get("rows") or [[]])[0]))
    r = requests.get(base, headers=h, params={"ids": "channel==MINE", "startDate": str(start), "endDate": str(end), "dimensions": "video",
                                                 "metrics": "views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,likes,shares,subscribersGained",
                                                 "sort": "-views", "maxResults": 50})
    r.raise_for_status(); cols = [c["name"] for c in r.json()["columnHeaders"]]
    vids = [dict(zip(cols, row)) for row in r.json().get("rows") or []]
    ids = ",".join(v["video"] for v in vids)
    if ids:
        r = requests.get("https://www.googleapis.com/youtube/v3/videos", headers=h, params={"part": "snippet,contentDetails,statistics", "id": ids, "maxResults": 50})
        r.raise_for_status(); meta = {it["id"]: it for it in r.json().get("items", [])}
        for v in vids:
            it = meta.get(v["video"], {})
            v["title"] = it.get("snippet", {}).get("title"); v["publishedAt"] = it.get("snippet", {}).get("publishedAt")
            v["duration"] = it.get("contentDetails", {}).get("duration"); v["total_views"] = (it.get("statistics", {}) or {}).get("viewCount")
            v["is_short"] = "#Shorts" in (v["title"] or "")
    out["videos"] = vids
    return out

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--days", type=int, default=28); ap.add_argument("--out", default=os.path.join(ROOT, "analytics"))
    ap.add_argument("--oauth", default=os.environ.get("YT_OAUTH_JSON", "/home/claude/yt_oauth.json")); a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    today = datetime.datetime.now(JST).strftime("%Y-%m-%d")
    rep = {"date": today, "scripts": script_stats(), "youtube": None, "error": None}
    try:
        from upload_youtube import load_creds
        rep["youtube"] = yt_reports(load_creds(a.oauth), a.days)
    except Exception as e:
        rep["error"] = f"{type(e).__name__}: {str(e)[:300]}"; print("youtube analytics unavailable:", rep["error"], file=sys.stderr)
    # 動画と台本を URL で結ぶ
    if rep["youtube"]:
        by = {v["video"]: v for v in rep["youtube"]["videos"]}
        for s in rep["scripts"].values():
            for k in ("yt_main", "yt_short"):
                v = by.get(s.get(k)) if s.get(k) else None
                if v: s[k + "_views"] = v["views"]; s[k + "_avg_sec"] = v["averageViewDuration"]; s[k + "_avg_pct"] = v["averageViewPercentage"]
    json.dump(rep, open(os.path.join(a.out, f"{today}.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    rows = sorted(rep["scripts"].values(), key=lambda r: r.get("date") or "")
    keys = ["id", "title", "date", "main_sec", "short_sec", "lines", "chars", "chars_per_sec", "hook_chars", "chapters", "telops", "fx", "short_lines",
            "yt_main_views", "yt_main_avg_sec", "yt_main_avg_pct", "yt_short_views", "yt_short_avg_sec", "yt_short_avg_pct"]
    with open(os.path.join(a.out, "episodes.csv"), "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=keys, extrasaction="ignore"); w.writeheader(); [w.writerow(r) for r in rows]
    # 画面にも要約
    print(json.dumps({"date": today, "channel": (rep["youtube"] or {}).get("channel"), "error": rep["error"]}, ensure_ascii=False))
    for r in rows[-8:]:
        print(f'{r["date"]} {r["id"]:12s} 本編{r.get("main_sec")}s ショート{r.get("short_sec")}s {r["chars"]}字 {r.get("chars_per_sec")}字/秒 結論まで{r.get("hook_chars")}字'
              f' | YT本編 {r.get("yt_main_views","-")}回 平均{r.get("yt_main_avg_sec","-")}s {r.get("yt_main_avg_pct","-")}% | ショート {r.get("yt_short_views","-")}回 {r.get("yt_short_avg_pct","-")}%')

if __name__ == "__main__":
    main()
