#!/usr/bin/env bash
# 未明新聞 場面クリップ bot（Mac 常駐。launchd が5分おきに起動）
#
# 役割: GitHub の main（またはローカル作業ツリー）に「pipeline/episodes/scenes/<id>/WANT_CLIPS」が置かれたら、
#       そのエピソードのサムネ thumb.jpg を Codex（ChatGPT 画像生成）で作り、
#       WANT_CLIPS の1行目に書かれた場面キーだけ（例: "hook"。2026-11-05〜 無償方式が標準なので通常はフック1本まで。
#       "all" なら6場面、空または "none" ならクリップは作らずサムネだけ）を Runway image-to-video で 10 秒の mp4 にして、
#       ブランチ `clips` の clips/<id>/ に push する（完了印 DONE 付き）。WANT_THUMB はサムネだけ作り直す印。
#       クラウド側の定期タスクは origin/clips を見て mp4 と thumb.jpg を取り込む。
# ログ: ~/github/mimei-clipbot.log
set -u
REPO="$HOME/github/mimei-gogai"
CLIPS_WT="$HOME/github/mimei-gogai-clips"   # clips ブランチ用 worktree
LOCK="$HOME/.mimei-clipbot.lock"
LOG="$HOME/github/mimei-clipbot.log"
CODEX_TIMEOUT=2400   # 秒（40分）
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$HOME/.nvm/versions/node/$(ls "$HOME/.nvm/versions/node" 2>/dev/null | tail -1)/bin:$PATH"

log() { printf '%s %s\n' "$(date '+%F %T')" "$*" | tee -a "$LOG"; }
mkdir -p "$(dirname "$LOG")"
log "run start (pid $$, HOME=$HOME, script=$0)"

# 多重起動防止（ロックが古すぎる＝前回クラッシュなら無視）
if [ -d "$LOCK" ]; then
  if [ -n "$(find "$LOCK" -mmin +90 2>/dev/null)" ]; then rm -rf "$LOCK"; else log "another run holds the lock; skip"; exit 0; fi
fi
mkdir "$LOCK" || exit 0
trap 'rm -rf "$LOCK"' EXIT

[ -d "$REPO/.git" ] || { log "repo not found: $REPO"; exit 0; }
command -v codex >/dev/null || { log "codex not found in PATH"; exit 0; }

cd "$REPO" || exit 0
git fetch -q origin main 2>>"$LOG" || { log "fetch main failed"; exit 0; }
# main に未 push のローカルコミットがあるときは捨てない（クラウドの push が拒否されたときに Mac 側で作ったコミットを守る）
if [ "$(git rev-list --count origin/main..main 2>/dev/null || echo 0)" -eq 0 ]; then
  git checkout -q -B main origin/main 2>>"$LOG"
else
  git checkout -q main 2>>"$LOG"; git merge -q --ff-only origin/main 2>>"$LOG" || log "main has local commits; not resetting (push them: git push origin main)"
fi

# clips ブランチの worktree を用意（無ければ orphan で作る）
if [ ! -d "$CLIPS_WT/.git" ] && [ ! -f "$CLIPS_WT/.git" ]; then
  if git ls-remote --exit-code --heads origin clips >/dev/null 2>&1; then
    git fetch -q origin clips && git worktree add -q "$CLIPS_WT" -B clips origin/clips 2>>"$LOG"
  else
    git worktree add -q --detach "$CLIPS_WT" 2>>"$LOG"
    (cd "$CLIPS_WT" && git checkout -q --orphan clips && git rm -rfq . >/dev/null 2>&1; mkdir -p clips && echo "scene clips (mp4) made on Mac by clipbot" > clips/README.md && git add clips && git commit -qm "init clips branch" && git push -q -u origin clips) 2>>"$LOG"
  fi
fi
cd "$CLIPS_WT" 2>/dev/null || { log "clips worktree missing"; exit 0; }
git fetch -q origin clips 2>>"$LOG" && git reset -q --hard origin/clips 2>>"$LOG"

for d in "$REPO"/pipeline/episodes/scenes/*/; do
  id="$(basename "$d")"
  # WANT_CLIPS: クリップ6本（＋サムネ）。WANT_THUMB: サムネだけ作り直す（公開済み回のサムネ差し替え用。clips/<id>/thumb.jpg が無いときだけ）
  want_clips=0; want_thumb=0
  [ -f "$d/WANT_CLIPS" ] && [ ! -f "$CLIPS_WT/clips/$id/DONE" ] && want_clips=1
  [ -f "$d/WANT_THUMB" ] && [ ! -s "$CLIPS_WT/clips/$id/thumb.jpg" ] && want_thumb=1
  [ "$want_clips" = 1 ] || [ "$want_thumb" = 1 ] || continue
  njpg=$(ls "$d"/*.jpg 2>/dev/null | wc -l | tr -d ' ')
  [ "$njpg" -ge 1 ] || { log "$id: no jpg yet"; continue; }
  # Runway で動かす場面キー: WANT_CLIPS の1行目（"hook" / "hook ch1" / "all" / 空・"none"＝クリップ無し・サムネのみ）。2026-11-05〜
  keys=""
  if [ "$want_clips" = 1 ]; then
    keys="$(head -n1 "$d/WANT_CLIPS" 2>/dev/null | tr -d '\r' | tr -s ' ')"
    case "$keys" in all) keys="hook ch1 ch2 ch3 ch4 ch5";; none|"") keys="";; esac
  fi
  log "$id: start ($njpg jpg, clips=$want_clips [${keys:-none}] thumb=$want_thumb)"

  if [ "$want_clips" = 1 ] && [ -n "$keys" ]; then
  jpgs=""; mp4s=""; for k in $keys; do jpgs="$jpgs $k.jpg"; mp4s="$mp4s $k.mp4"; done
  PROMPT="pipeline/episodes/scenes/$id/ にある${jpgs}（1920x1080）だけを Runway の image-to-video（gen4_turbo）で各10秒・1280x720（ratio 1280:720）の mp4 にして、同じフォルダに同名（${mp4s# }）で保存してください。それ以外の場面（指定の無い ch*.jpg）は生成しない（無償の静止画ズームで足りる場面なので、クレジットを使わない）。プロンプトは pipeline/episodes/$id.json の \"scenes\"[key] の英文 ＋（あれば）\"motion\"[key] の英文（その場面固有の動きの指示）＋ pipeline/gen_scene_video.py の MOTION 定数の文（Clear, smooth, continuous motion … no violent shaking.）を順につないだもの。動きははっきり見える量で（霧が流れる・光が揺れる・雲が動く・カメラがゆっくり寄る）。Runway の API キーが環境変数 RUNWAYML_API_SECRET にあるなら pipeline ディレクトリで python3 gen_scene_video.py $id --keys $(echo $keys | tr ' ' ',') を実行するだけでよい（runwayml パッケージが無ければ pip3 install runwayml pillow）。無い場合は連携済みの Runway ツールで1枚ずつ生成してダウンロードする。残クレジットが足りなければ購入や再試行はせず、残クレジット数を1行出力して終了。できたら ls -la pipeline/episodes/scenes/$id/*.mp4 を出力して終了。git へのコミットや push はしない。"

  # codex 0.128+ では --full-auto が廃止。書き込みは作業フォルダ内のみ、承認なし、ネット許可（Runway 呼び出しと mp4 DL に必要）
  ( cd "$REPO" && codex exec --sandbox workspace-write -c 'sandbox_workspace_write.network_access=true' -c 'approval_policy="never"' "$PROMPT" ) >> "$LOG" 2>&1 &
  cpid=$!
  waited=0; crc=0
  while kill -0 "$cpid" 2>/dev/null; do
    sleep 20; waited=$((waited+20))
    if [ "$waited" -ge "$CODEX_TIMEOUT" ]; then log "$id: codex timeout, using what exists"; kill "$cpid" 2>/dev/null; break; fi
  done
  wait "$cpid" 2>/dev/null; crc=$?
  log "$id: codex exited with $crc after ${waited}s"
  if [ "$crc" -ne 0 ] && [ "$waited" -lt 120 ]; then
    n=$(( $(cat "$CLIPS_WT/clips/$id/ATTEMPTS" 2>/dev/null || echo 0) + 1 )); mkdir -p "$CLIPS_WT/clips/$id"; echo "$n" > "$CLIPS_WT/clips/$id/ATTEMPTS"
    if [ "$n" -lt 3 ]; then log "$id: codex failed quickly (attempt $n/3). Will retry next run"; continue; fi
    log "$id: codex failed 3 times, giving up (DONE with no clips)"
  fi
  elif [ "$want_clips" = 1 ]; then
    log "$id: no runway keys requested (free mode) -> thumbnail only"
  fi   # want_clips

  # サムネ（ChatGPT 画像生成と同じ路線を Codex で。できなければスキップ＝クラウド側は自動サムネ）
  if [ ! -s "$d/thumb.jpg" ]; then
    title="$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['title'])" "$REPO/pipeline/episodes/$id.json" 2>/dev/null)"
    sub="$(python3 -c "import json,sys;print(json.load(open(sys.argv[1])).get('thumb_text','').replace('／',''))" "$REPO/pipeline/episodes/$id.json" 2>/dev/null)"
    TPROMPT="YouTube のホラー解説チャンネル用サムネを1枚作り、pipeline/episodes/scenes/$id/thumb.jpg（1920x1080、JPEG）に保存してください。題材は「$title」（サブコピー: $sub）。参考スタイル（既存のサムネと揃える）: 左上に白い筆文字ロゴ「聞かせて、怪異放送。」（小さく、赤い音波の飾り）、左中央に大きな白×赤のかすれた筆文字で題名「$title」、左下に3人のキャラクター（pipeline/img/gogai.webp・pipeline/img/hogo.webp・pipeline/img/yomi.webp をそのまま使う。机とビンテージマイク、紙片）、右側〜背景に場面絵 pipeline/episodes/scenes/$id/hook.jpg の世界観を暗く高コントラストで広げた画。人物の顔・遺体・流血は描かない。画像生成の手段: (1) 環境変数 OPENAI_API_KEY があれば python の openai パッケージで images.edit（model gpt-image-1、参照画像に hook.jpg と3枚のキャラ画像、size 1536x1024）→ 1920x1080 にリサイズして保存。(2) 無ければ連携済みの画像生成ツールで同じ指示で生成してダウンロード。(3) どちらも無ければ何も作らず「thumb: skipped」とだけ出力して終了。git へのコミットや push はしない。"
    log "$id: thumbnail via codex"
    TMO="$(command -v timeout || command -v gtimeout || true)"   # macOS 標準には timeout が無い（brew coreutils なら gtimeout）
    ( cd "$REPO" && ${TMO:+$TMO 900} codex exec --sandbox workspace-write -c 'sandbox_workspace_write.network_access=true' -c 'approval_policy="never"' "$TPROMPT" ) >> "$LOG" 2>&1 || log "$id: thumbnail codex failed/skipped"
  fi

  # 検品してから clips ブランチへ
  mkdir -p "$CLIPS_WT/clips/$id"
  if [ -s "$d/thumb.jpg" ]; then cp -f "$d/thumb.jpg" "$CLIPS_WT/clips/$id/thumb.jpg" && log "$id: thumb.jpg attached"; else log "$id: no thumb.jpg (cloud will use the auto thumbnail)"; fi
  if [ "$want_clips" != 1 ]; then   # サムネだけの依頼: DONE は触らず thumb.jpg だけ push
    (cd "$CLIPS_WT" && git add "clips/$id" && git commit -qm "thumb: $id" && git push -q origin clips) >> "$LOG" 2>&1 \
      && log "$id: pushed thumb.jpg" || log "$id: thumb push failed (or nothing to push)"
    continue
  fi
  ok=""
  for k in hook ch1 ch2 ch3 ch4 ch5; do
    f="$d/$k.mp4"
    [ -s "$f" ] || continue
    if command -v ffprobe >/dev/null; then
      dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f" 2>/dev/null | cut -d. -f1)
      [ -n "$dur" ] && [ "$dur" -ge 4 ] || { log "$id: $k.mp4 broken, skipped"; continue; }
    fi
    cp -f "$f" "$CLIPS_WT/clips/$id/$k.mp4" && ok="$ok $k"
  done
  echo "${ok# }" > "$CLIPS_WT/clips/$id/DONE"
  date '+%F %T' >> "$CLIPS_WT/clips/$id/DONE"
  (cd "$CLIPS_WT" && git add "clips/$id" && git commit -qm "clips: $id (${ok# })" && git push -q origin clips) >> "$LOG" 2>&1 \
    && log "$id: pushed clips [${ok# }]" || log "$id: push failed"
done
