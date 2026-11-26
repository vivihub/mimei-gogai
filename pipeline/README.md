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
- **subtitle は30字以内**: YouTubeタイトルは `【カテゴリ】題名｜subtitle` になるので、結論を短く言い切る。カテゴリは **「怪異新聞」** 固定（2026-11-18 Shu 指示。旧「未明ダイブ」は YouTube 上の過去17本も改題済み）。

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

## 制作方針：無償方式が標準、Runway はフック1本まで（2026-11-05〜）
Shu の指示「Runway を使った際に無償でできるものを毎回学習させて、Runway はどうしても品質を担保できない時のみ使う」を運用に落とした。
- **標準＝無償方式**: 場面絵（Canva generate-image）＋静止画ズーム／パン（`render.scene_bg`）＋演出エフェクト（`fx.py`）＋サムネは Mac bot の Codex（ChatGPT 画像生成）製。これで本編・ショートを作って投稿する。
- **Runway は「フック場面（hook）1本・約50クレジット」まで**、かつ次の両方を満たすときだけ: (a) `motion.hook` に書いた動きが fx.py の種類（fog/rain/snow/embers/flash/pulse/red/dark/shake/zoom）とズーム／パンでは再現できない「物の動き」で、それがフックの怖さの核になっている（例: 水面の波紋、カーテンの揺れ、看板のきしみ、ライトが壁をなめる）。(b) 無償方式で作ったフック冒頭の確認フレームを見て、静止画だと明らかに「止まって見える」と判定した。迷ったら無償方式。第1〜5章は常に無償方式（章は字幕とテロップが主役で、背景の動きは視聴維持に効かない）。
- 依頼の仕方: `episodes/scenes/<id>/WANT_CLIPS` の1行目に Runway で動かすキーを書く（`hook` ／ 無償のみなら `none` または空 ／ 全場面は `all`）。Mac の `clipbot.sh` はこのキーだけ Runway に投げ、サムネは常に作る。
- **毎回の学習**: プロジェクト docs `claude/未明新聞_無償表現ノウハウ.md` に「無償で足りた表現／足りなかった表現／次に試す案」を実行のたびに追記し、次回はそれを読んでから台本の `fx`・`motion` を書く。fx.py に新しい効果を足すときは1回の実行で1種類まで、確認フレームで効果を確かめてから使う（崩れたら `git checkout -- fx.py` で戻す）。

## 場面クリップ（Runway image-to-video、2026-10-24〜。2026-11-05〜はフック1本までの例外運用）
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
- クラウド側: 場面絵 push 時に `episodes/scenes/<id>/WANT_CLIPS` を一緒に置く（1行目に Runway で動かすキー。無償のみなら `none`。2026-11-05〜） → `origin/clips` の `clips/<id>/DONE` ができるまで待つ（最大30分）→ `clips/<id>/*.mp4` を `episodes/scenes/<id>/` にコピー。
- Mac 側はサムネも作る（2026-10-28〜）: クリップの後に Codex で `thumb.jpg`（既存サムネと同じ筆文字＋三人＋場面絵の構図。OPENAI_API_KEY か連携済みの画像生成ツールが要る。無ければスキップ）を作り `clips/<id>/thumb.jpg` として同梱。クラウド側は `python3 save_thumb.py <id> <path>` で `episodes/thumbs/<id>.jpg` に置けば投稿時に使われる。bot は main の未 push コミットを捨てない（`git push origin main` を促すログを出す）。
- Mac 側: `pipeline/mac/clipbot.sh` を launchd が5分おきに実行（導入は `pipeline/mac/install.sh` を1回）。WANT_CLIPS があり DONE が無いエピソードを見つけたら Codex（Runway 連携）で mp4 を作り、ブランチ `clips` に push。ログ `~/github/mimei-clipbot.log`。
- mp4 は main には入れない（.gitignore）。clips ブランチだけに置く。

## 演出エフェクトと場面ごとの動き（2026-10-25〜）
動きを増やす仕組みが2つ。
- **場面クリップの動き**: `gen_scene_video.py` の MOTION を「はっきり見える動き」に変更（霧が流れる・雲が動く・光が揺れる・カメラが寄る）。台本のトップレベル `"motion": {"hook": "<英語>", "ch1": ...}` に場面固有の動き（例: ヘッドライトがトンネルの壁をなめる、看板が風できしむ、水面が揺れる）を書くと、scenes の説明＋motion＋MOTION の順でプロンプトになる（Mac の clipbot も同じ規則）。再生は 1.5 倍スロー（`render.CLIP_SLOW`）のピンポン。
- **演出エフェクト `fx.py`**: 行に `"fx": "fog,flash"` と書くと、その行以降の場面絵／クリップの上に重なる（`"fx": ""` で解除。舞台に戻ると自動解除）。種類: `fog` 霧 / `rain` 雨 / `snow` 雪 / `embers` 火の粉 / `flash` 稲光（5〜13秒おき） / `pulse` 縁が脈打つ / `red` 赤い縁 / `dark` 暗く / `shake` 冒頭1.2秒の揺れ / `zoom` その行で寄る。 `flicker` 明るさの明滅（屋内、2026-11-06〜） / `drift` 手前の低い霧が fog と逆向きに速く流れる二層霧（屋外、fog と重ねる、2026-11-07〜）。本編・ショート両方に効く。手本: `episodes/inunaki.json`。
- 使いどころの目安: フック=`fog,pulse`（＋ハスの一言で `flash`）、「先に結論」=`zoom`、屋外の章=`fog`/`rain`/`snow`（屋内の場面には雨を使わない。窓があれば可）、事件・衝撃の行=`shake,flash`、血・警告=`red`、火・儀式=`embers`。1エピソード 8〜14 箇所。章の最初の行には必ず何か付け、場面の内容に合わせる。
- コスト: 1 フレーム 20〜80ms 増（10分で最大 +15〜20 分）。

## コード描画アニメーションの背景（2026-11-11〜、Runway・Canva 不使用）
「もっと動きのあるアニメーション」用の方式。場面を HTML Canvas のコードで描き、Chromium（Playwright）で1フレームずつ撮って `episodes/scenes/<id>/<key>.mp4`（16秒・30fps・1920x1080 の継ぎ目なしループ）にする。
- 手本: `anim/scenes_honnoro.html`（11場面: 携帯のファインダー、床の携帯と音波、ブラウン管とVCR、レンタル棚の3層パララックス、暗室、編集室のリプレイ、天井裏の懐中電灯、廊下、映画館、スマホのフィード）と `anim/gen_anim.py <key,key,...>`（1場面 約40秒）。
- すべての動きを「16秒で整数回」の周期にするとループの継ぎ目が出ない。字幕帯・話者・テロップに隠れるので、絵は 0.84 倍で左上寄せ（`SC/OX/OY`）、重要な物は画面の上6割に置く。
- `<key>.loop`（空ファイル）を mp4 と並べて置くと、`render.clip_frame` が半速ピンポンではなく等速・順方向で回す。`<key>.jpg`（代表フレーム）も必ず置く（章カード・サムネ・ショート用）。場面キーは hook/ch1〜ch5 以外も使える（1章2場面でカットを増やす）。
- 描画時間: クリップのフレーム読み込みで本編の描画は約35分（静止画方式の約2.5倍）。フィルムグレインを強くすると本編が 400MB を超えるので控えめに。

## ショート v2＝単体で完結する構成（2026-11-26〜、Shu 指示）＋ PDCA
- `render_short.py` は、問い（hook 2 行＋ハス）→ 結論 →「決め手」（台本の行に `"short": true` を付けたもの。各 90 字以内、結論の後の行から 2 行＝決め手の事実と仕組み）→ 結び（末尾のハスの一言）→ 2.5 秒の登録カード「次の号外も、未明新聞で。」の順で、60 秒以内（音声 55.5 秒）に収まるぶんを入れる。字幕帯の右上に「問い／結論／決め手／結び」のチップ。本編への誘導は画面に出さない（ショートの説明文に「もっと詳しく」としてリンクだけ）。
- `analytics.py`: YouTube Analytics（`youtube_oauth.json` に `yt-analytics.readonly`。`youtube_device_auth.py` は 2026-11-26 から 3 スコープで取得する）と台本の数値（文字数・字/秒・結論までの文字数・ショート秒数）を `analytics/<date>.json`・`analytics/episodes.csv` に書く。Instagram リールの数値は Metricool コネクタ（brandId 8197369、reels の IGRE23/24/27/28/30 など）で取る。
- 定期タスクは台本を書く前に数値を取り、docs `claude/未明新聞_PDCAログ.md` に「Plan＝今回変える 1 点／Check＝前回の変更の数値／Act」を 1 エントリ追記する。

## Instagram リール予約（2026-11-18〜、Metricool 経由）
YouTube 投稿のあと、ショート版を Metricool のブランド「異界放送」（blogId 8197369、Instagram @ikaihousou）にリールとして同じ公開時刻（20:00 JST）で予約する。Metricool アカウントは shu.1sec@gmail.com、Google Drive（web.shu.suzuki@horipro.net）連携済み。
- 動画: ショートを 720x1280・約620kbps（3MB 未満）に再エンコードして Drive「未明新聞_自動生成動画 › instagram_media」（ID 149mrO526V0AvHwTO24eM8gMxN8H40aQ8）に `YYYYMMDD_<id>_short.mp4` で置く（ホリプロ Drive は外部共有不可。Metricool MCP の `createScheduledPost` に Drive URL を渡す方法は「can't access」で通らない）。
- 標準手順は Metricool の Web（プランナー → 投稿を作成 → リール → メディア追加 → Google Drive → ファイル検索 → 承認 → キャプション → AI生成コンテンツ ON → 日時 → 予約投稿）を Claude のブラウザで操作する。キャプションは「【怪異新聞】題名｜問い」＋フック＋結論＋本編 URL＋VOICEVOX クレジット＋ハッシュタグ。
- 確認は Metricool MCP の `getScheduledPosts`（brandId 8197369）で status PENDING を見る。実績: トイレの花子さん → Metricool 432617095（2026-11-19 20:00）。
