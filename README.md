# R-524 / portfolio

[ポートフォリオ](https://portfolio.r524.workers.dev/) · [@524_party](https://x.com/524_party) · [デザインシステム](DESIGN.md)

HTML、CSS、JavaScript の静的サイト。ビルドには Node.js を使い、追加パッケージは不要です。

## TOYS

- [524のお友達メーカー](https://friends-of-524.pages.dev/)
- [ぺたかくし](https://petakakushi-app.r524.workers.dev/)
- [たてぱっく](https://5ni4.github.io/tatepack/)
- [524のアイコン](https://5ni4.github.io/mizuiro-icons/)
- [ぴた壁](https://pitakabe-wallpaper-maker.r524.workers.dev/)
- [5.24秒](https://stopwatch.r524.workers.dev/)
- [524穴埋め算数](https://go-524-math.r524.workers.dev/games/524-math/)
- [524の年越しそば](https://524-shrine.vercel.app/toshikoshi-soba/)
- [解け！](https://github.com/5Ni4/x-focus-gate/releases/tag/v1.11.0)
- [英字がええ字](https://524-moji-maker.pages.dev/)

`index.html` の `.projects-grid` にある `.project-card` が「おまかせ」の抽選対象です。作品の追加はここだけで反映されます。ダウンロードする項目には `.zip` を付けます。

## 活動の記録

OUTPUTS の「活動の記録を見る」から [活動の記録](https://portfolio.r524.workers.dev/activity/) を開けます。特定の月を紹介するときは [2026年7月の例](https://portfolio.r524.workers.dev/activity/#calendar-2026-07) のように月を選んだ後の URL を使います。

- [activity/events.json](activity/events.json) に日付（YYYY-MM-DD）、イベント名、カテゴリを1件ずつ追加します。複数の役割は「・」で区切ります。同じ日の別イベントも個別に書けます。
- 「企画」「司会」は各イベントの役割に残し、絞り込みの選択肢からは外しています。
- 一覧とカレンダーでカテゴリを複数選ぶと、いずれかに該当する記録を1件ずつ表示します。「すべて」で絞り込みを解除できます。一覧では該当する年を選べます。絞り込んだ後の URL はそのまま共有できます（[2026年の登壇](https://portfolio.r524.workers.dev/activity/?role=登壇#y2026)）。
- イベント名は主催者の開催案内と照合し、各回の題名・回数・大文字小文字も原文に合わせます。複数日にわたる同じイベントには同じ名前を使い、非公開の会は公開できる範囲で記載します。
- 一覧は正式名称の `event` を使います。カレンダーで長くなる場合は、回数や地域などを残した略称を `calendarName` に指定します。カレンダーのマスとスマホの月別・日別表示にだけ略称を使い、省略時は `event` をそのまま表示します。
- 公開の開催ページや自分が執筆した記事本文の HTTPS リンクを `url` に記録します。開催レポートの場合は `linkLabel` に「開催レポート」と入れます。非公開の会は `url` を省略します。招待用・管理用の URL は記載しません。
- 登壇した回に公開済みのスライドがあるときは、同じ行の `slides` に `title` と公開用の `url` を入れます。イベントへのリンクはそのまま残り、一覧とカレンダーに「登壇資料」が付きます。
- カレンダーでは、各年の1〜12月を記録がない月も含めて表示します。月の選択欄には絞り込み後の件数が出ます。前後のボタンやスマホの左右スワイプで1か月ずつ移動し、年を切り替えると同じ月が開きます。カテゴリを変更しても表示月は変わりません。
- 月に合わせた挿絵があるときは `activity/art/YYYY-MM.webp` を追加します。画像がない月は別の年の同じ月の挿絵を優先し、どの年にもないときは公開済みの挿絵を使います。

## ローカルでの確認

```sh
sh scripts/build-portfolio.sh
python3 -m http.server 4174 --bind 127.0.0.1 --directory dist
```

[ローカルサイト](http://127.0.0.1:4174/) を開きます。変更後は再ビルドしてください。

## ブラウザー試験

Playwright がある環境で次のコマンドを実行します。テスト用の依存関係は公開ファイルに含まれません。

```sh
npm install --no-save --no-package-lock playwright@1.65.1
npx playwright install chromium webkit firefox
node tests/portfolio.cjs http://127.0.0.1:4174/
node tests/activity.cjs http://127.0.0.1:4174/
```

URLを差し替えると確認版と本番も試験できます。対象を限定する場合は `BROWSERS=chromium` などを指定します。

## SNSでのリンクの表紙

表紙の絵やロゴを変更したら、Playwright を入れた環境で `node scripts/render-social-card.cjs` を実行します。トップのHTMLを使い、操作ボタンやリンクを除いた1200×630pxの [共有用画像](assets/sky/portfolio.png) を生成します。画像も変更に含めてください。

## 公開

GitHub の `main` を Cloudflare Workers Builds でビルドします。対象は Worker `portfolio` です。GitHub のチェック結果にある確認用URLで公開ファイルと操作を照合した後、確認したバージョンを本番に昇格します。
