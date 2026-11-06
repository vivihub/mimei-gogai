# 未明新聞 動画自動生成パイプライン

ミメイ／ハス／ヨミによる解説動画を、台本JSONから全自動でMP4化する。

## 使い方
```bash
bash pipeline/setup.sh                      # 初回のみ（VOICEVOX core 約1.2GBをDL）
python pipeline/pipeline.py --script pipeline/episodes/hachishaku.json
# → pipeline/out/<name>/ に MP4・ショート版 <name>_short.mp4（縦1080x1920・60秒以内）・サムネJPG・説明文TXT・script.json
```

## 台本フォーマット `episodes/*.json`
- `id, title, subtitle, thumb_text, category, summary, sources[]`
- `lines[]`: `{"c": "mimei|hasu|yomi", "bgm": "normal|ominous|ending", "t": "台詞（140字以内）"}`
- ミメイ（MC）7〜8割、ヨミ＝質問役、ハス＝不穏な一言。冒頭は挨拶なしでフックから。
- 行に `"chapter": "章タイトル"` を付けると、その行の前に2秒の章カードが入る（10分尺は5〜6章・60〜75行。手本: `episodes/hachishaku_long.json`）

## 冒頭・サムネの設計ルール（2026-10-24 アナリティクス反映）
過去28日の実績: 本編 CTR 1.46%・平均視聴 33秒（11分尺）、ショートの視聴継続 14.5%。離脱点は「先に結論」の手前（38秒目）だった。
- **冒頭20秒で結論まで**: フック2行（合計70字以内≒12秒、1行目は20字以内の短文）→ ハス一言（任意）→「先に結論。」。自己紹介「未明新聞のミメイです…」は結論の**後**に1行40字以内。タイトルカードは1.5秒。
- **thumb_text は「問い」**: 16字以内の疑問形か違和感の一文（例「なぜ23時14分に／書けたのか？」）。サムネでは題名より大きく黄色（`THUMB_HOOK`）で主役になり、ショートでは冒頭1.6秒に画面中央の大テロップとして重なる（`render_short.PUNCH_DUR`）。「／」で改行位置を指定（1行8字以内。YouTubeタイトルや見出しでは「／」は自動で除去）。
- **subtitle は30字以内**: YouTubeタイトルは `【カテゴリ】題名｜subtitle` になるので、結論を短く言い切る。

## 場面絵と動き（2026-10-24〜）
10分間ほぼ静止だった画面に、台本に合った「場面絵」とテロップを入れる。
- `episodes/scenes/<id>/<key>.jpg`（1920x1080）を置き、台本の行に `"scene": "<key>"` を付けると、その行以降の背景がその絵になる（ゆっくり7%ズーム＋横ドリフト、話者は右下に小さく表示）。`"scene": ""` で舞台（三人）に戻る。章の最初の行に付けると章カードもその絵になる。画像が無いキーは警告を出して舞台にフォールバック。
- 行に `"telop": "23時14分"`（10字以内）を付けると、黄色の大テロップがポップインする（場面絵モードは左上110px、舞台モードは右下72px）。日付・数字・固有名詞に、6〜16行に付ける。連続する行には付けない。
- 台本の `scenes` に key→プロンプト（英語）を記録する。手本: `episodes/kisaragi.json`（hook, ch1〜ch5。まとめ章と結論再掲は舞台）。
- サムネは最初の場面絵を暗くして背景に敷く。ショートも場面絵を中央に使う。
- 生成手順（定期タスクが Canva コネクタで実行）:
  1. 各 scene: `generate-image`（prompt = 下のスタイル接頭辞 + 場面の説明, aspectRatio LANDSCAPE_16_9）→ `get-generate-image-job` で SUCCESS まで待ち、media id を控える
  2. 場面絵ボード design `DAHY617vOcg` を `read-design`（open_transaction）→ `edit-design` で scene 数ぶん `add_page`(1920x1080, keep_open) → `read-design`（transaction_id, 末尾ページ）で page id → `edit-design` で各ページに `insert_fill`(top0 left0 1920x1080) → `finalize: commit`
  3. `export-design`（jpg, pages=[追加したページ番号], width 1920, height 1080）→ URL を `python3 save_scenes.py <id> hook=URL ch1=URL ...` で保存
  - スタイル接頭辞: "Dark moody illustration in an anime-adjacent ink-and-wash style, deep purple-black night palette with faint cream and amber highlights, cinematic 16:9, atmospheric. No text, no letters, no readable signs, no faces (silhouettes at most), no gore."
  - 実在の人物・被害者を描かない。場所・物・空気を描く。

## 手作りサムネの差し替え口（2026-10-28〜）
ChatGPT 等で作ったサムネを使いたいときは `episodes/thumbs/<id>.jpg`（png/webp 可）に置く。`pipeline.py` と `upload_youtube.py` はそれを自動サムネより優先し（1280x720・JPEG・2MB以下に正規化）、自動サムネは `out/<name>/<name>_thumb_auto.jpg` に残す。
- URL や別パスから保存: `python3 save_thumb.py <id> <URL_or_path>`
- 投稿後に差し替え: `python3 upload_youtube.py --dir out/<name> --thumb-only`（`--thumb path.jpg` で明示も可）
- 定期タスク: Drive「未明新聞_自動生成動画」に `thumb_<id>.jpg` があれば download_file_content で取り出して `save_thumb.py <id> <path>` → 投稿時に自動で使われる。

## 制作方針：全6場面を ChatGPT 経由の Runway で動かす（2026-11-06〜）
Shu の指示（2026-11-06）「ChatGPT が Runway を無償で使えるようになったので、ChatGPT のトークン内で Runway を使う」を運用に落とした。11-05 の「無償方式が標準・Runway はフック1本まで」は撤回。
- **標準＝全6場面クリップ**: 場面絵（Canva generate-image）→ `WANT_CLIPS` の1行目に `all` を書いて push／Mac に置く → Mac の `clipbot.sh` が Codex（ChatGPT）に連携された Runway で hook・ch1〜ch5 の mp4（10秒・1280x720）とサムネ `thumb.jpg` を作る。**有料の Runway API キー（`RUNWAYML_API_SECRET`／`gen_scene_video.py` の直接実行）は使わない**（クレジットの購入・補充もしない）。
- クリップの上に `fx.py` の演出エフェクトも従来どおり重ねる（霧・雨・稲光などはクリップと併用して効く）。
- **待ち時間**: 場面絵 push 後、3分おきに最大30分待つ。上限までに揃わなかった場面は静止画ズーム（無償方式）にフォールバックして制作を止めない（待ちで未制作のまま終える運用は廃止のまま）。Codex 側で Runway 連携が使えない・上限に達したとログに出たら、残りを待たずにフォールバック。
- **毎回の学習**: プロジェクト docs `claude/未明新聞_無償表現ノウハウ.md` は引き続き更新する（Runway クリップで良かった動き／静止画で足りた場面／fx との相性）。fx.py に新しい効果を足すときは1回の実行で1種類まで、確認フレームで効果を確かめてから使う（崩れたら `git checkout -- fx.py` で戻す）。

## 場面クリップ（Runway image-to-video、2026-10-24〜。2026-11-06〜は Mac の Codex＝ChatGPT 連携で全6場面。下の `gen_scene_video.py`（有料 API）は予備）
場面絵をそのまま 10 秒の動画にして、静止画ズームの代わりに背景で動かす（霧・光のゆらぎ・ゆっくりしたカメラ寄り）。
- `python3 gen_scene_video.py <id>` が `episodes/scenes/<id>/<key>.jpg` → `<key>.mp4`（gen4_turbo・1280x720・10秒）を作る。既にある mp4 はスキップ（`--force` で作り直し）。
- API キー: 環境変数 `RUNWAYML_API_SECRET`、無ければ `/home/claude/runway_api_key.txt`（Drive「未明新聞_自動生成動画」の `runway_api_key.txt` から取り出す）。キーが無い／失敗した場面は静止画ズームに自動フォールバック。
- 描画: `render.clip_frame()` が半速（10秒→20秒）・ピンポン再生でループの継ぎ目を消す。ショートも同じクリップを使う（`render_short.py` は毎フレーム描画に変更）。
- コスト: 5 クレジット/秒（1 クレジット = $0.01）→ 10 秒 1 本 $0.50、6 場面で約 $3/エピソード。
- mp4 は git に入れない（`.gitignore`）。定期タスクは毎回生成する。

## Mac mini で回す（2026-10-27〜、推奨）
クラウドの定期タスクは push 権限が無く記録が落ちるため、実行元を Mac mini の Claude Code（headless, launchd 毎日 08:52）に移せる。導入は `bash -c "$(curl -fsSL https://raw.githubusercontent.com/vivihub/mimei-gogai/main/pipeline/macmini/install.sh)"`。詳細は `pipeline/macmini/README.md`。コードは `MIMEI_VV` / `MIMEI_FONT_*` / `RUNWAY_KEY_FILE` / `YT_OAUTH_JSON` でクラウドと Mac の両方で動く。

## 構成
`tts.py`（VOICEVOX）→ `render_short.py`（冒頭〜「先に結論。」でショート版）／ `render.py`（静止フレーム・voice.wav・場面絵/テロップ）→ `mix_bgm.py`（bgm/ の normal/ominous/ending を場面切替・ダッキング）→ `render_anim.py`（口パク・まばたき・場面絵ズーム・テロップ・30fps）→ `pipeline.py`（サムネ・説明文）／ `save_scenes.py`（場面絵の保存）

## 声（VOICEVOX）
ミメイ=雀松朱司(52) / ハス=中部つるぎ ヒソヒソ(96) / ヨミ=小夜SAYO(46)。動画説明文にクレジット必須。

## YouTube 自動投稿（チャンネル「聞かせて、怪異放送。」）
```bash
python pipeline/upload_youtube.py --dir pipeline/out/<name>            # youtube.json の既定（public・当日20時JST予約公開）
python pipeline/upload_youtube.py --dir pipeline/out/<name> --privacy unlisted --publish-at none
python pipeline/upload_youtube.py --dir pipeline/out/<name> --short        # ショート版（本編URLを説明文に自動挿入）
python pipeline/upload_youtube.py --dir pipeline/out/<name> --thumb-only   # サムネだけ再設定
```
- 設定は `youtube.json`（privacy / publish_hour_jst / tags / title_format）。マストヘッドとエンドカードのチャンネル名は `render.py` の `CHANNEL`。題名カード・ショート見出し・サムネの赤いラベルは `render.py` の `LABEL`（「聞かせて、怪異放送」。台本の `category` は YouTube タイトルの【…】にだけ使う。2026-10-27〜）。
- 認証は `youtube_oauth.json`（refresh token）。初回のみ作る。ブラウザ無し環境なら `python youtube_device_auth.py --client client_secret.json`（OAuth クライアント種別「テレビと制限付き入力デバイス」。URL とコードが出るのでスマホで承認）、手元のPCなら `python youtube_auth_setup.py client_secret.json`（種別「デスクトップ アプリ」）。できたファイルをGoogle Drive の「未明新聞_自動生成動画」フォルダに置く。定期実行はそこから `/home/claude/yt_oauth.json` に取り出して使う。git には入れない（.gitignore 済み）。
- 結果は `out/<name>/youtube.json`（video_id, url, publish_at）。

## ネタ管理
`topics.json` の `queue` から順に消化し、作ったら `done` へ移す。

## 場面クリップ（Mac の Codex で生成する方式 = 定期タスクの方法B）
- クラウド側: 場面絵 push 時に `episodes/scenes/<id>/WANT_CLIPS` を一緒に置く（1行目に Runway で動かすキー。2026-11-06〜 標準は `all`。サムネだけなら `none`） → `origin/clips` の `clips/<id>/DONE`（push できない環境では Mac 作業ツリーの `episodes/scenes/<id>/*.mp4`）ができるまで待つ（最大30分）→ mp4 を `episodes/scenes/<id>/` にコピー。
- Mac 側はサムネも作る（2026-10-28〜）: クリップの後に Codex で `thumb.jpg`（既存サムネと同じ筆文字＋三人＋場面絵の構図。OPENAI_API_KEY か連携済みの画像生成ツールが要る。無ければスキップ）を作り `clips/<id>/thumb.jpg` として同梱。クラウド側は `python3 save_thumb.py <id> <path>` で `episodes/thumbs/<id>.jpg` に置けば投稿時に使われる。bot は main の未 push コミットを捨てない（`git push origin main` を促すログを出す）。
- Mac 側: `pipeline/mac/clipbot.sh` を launchd が5分おきに実行（導入は `pipeline/mac/install.sh` を1回）。WANT_CLIPS があり DONE が無いエピソードを見つけたら Codex（Runway 連携）で mp4 を作り、ブランチ `clips` に push。ログ `~/github/mimei-clipbot.log`。
- mp4 は main には入れない（.gitignore）。clips ブランチだけに置く。

## 演出エフェクトと場面ごとの動き（2026-10-25〜）
動きを増やす仕組みが2つ。
- **場面クリップの動き**: `gen_scene_video.py` の MOTION を「はっきり見える動き」に変更（霧が流れる・雲が動く・光が揺れる・カメラが寄る）。台本のトップレベル `"motion": {"hook": "<英語>", "ch1": ...}` に場面固有の動き（例: ヘッドライトがトンネルの壁をなめる、看板が風できしむ、水面が揺れる）を書くと、scenes の説明＋motion＋MOTION の順でプロンプトになる（Mac の clipbot も同じ規則）。再生は 1.5 倍スロー（`render.CLIP_SLOW`）のピンポン。
- **演出エフェクト `fx.py`**: 行に `"fx": "fog,flash"` と書くと、その行以降の場面絵／クリップの上に重なる（`"fx": ""` で解除。舞台に戻ると自動解除）。種類: `fog` 霧 / `rain` 雨 / `snow` 雪 / `embers` 火の粉 / `flash` 稲光（5〜13秒おき） / `pulse` 縁が脈打つ / `red` 赤い縁 / `dark` 暗く / `shake` 冒頭1.2秒の揺れ / `zoom` その行で寄る。本編・ショート両方に効く。手本: `episodes/inunaki.json`。
- 使いどころの目安: フック=`fog,pulse`（＋ハスの一言で `flash`）、「先に結論」=`zoom`、屋外の章=`fog`/`rain`/`snow`（屋内の場面には雨を使わない。窓があれば可）、事件・衝撃の行=`shake,flash`、血・警告=`red`、火・儀式=`embers`。1エピソード 8〜14 箇所。章の最初の行には必ず何か付け、場面の内容に合わせる。
- コスト: 1 フレーム 20〜80ms 増（10分で最大 +15〜20 分）。
