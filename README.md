# time. — iPhone用 YouTube視聴管理

## 使い始めるまで

### 1. GitHubに置く

1. https://github.com/ で無料アカウントを作る（既にあればログイン）。
2. https://github.com/new でリポジトリ名を `time` にし、Public（公開）を選んで Create repository。
3. リポジトリの「uploading an existing file」または Add file → Upload files を開く。
4. ZIPを展開した中身（index.html、app.js、style.css、manifest.webmanifest、sw.js、icon-192.png、icon-512.png、.nojekyll、README.md）をアップロードする。フォルダごとではなく、その中身を置く。隠しファイル .nojekyll が表示されなければ省略可。Commit changes を押す。
5. Settings → Pages → Source: Deploy from a branch → Branch: main / (root) → Save。
6. 数分後に表示される「Visit site」から開く。URLは通常 https://ユーザー名.github.io/time/ 。

※ APIキー、登録チャンネル、視聴履歴はGitHubにはアップロードしないこと。

### 2. 動画一覧を取得するキーを1回作る

1. https://console.cloud.google.com/ で既存のGoogleアカウントを使用する。プロジェクトを新規作成（名前は time など）。
2. https://console.cloud.google.com/apis/library/youtube.googleapis.com を開き、そのプロジェクトで YouTube Data API v3 を有効化する。
3. https://console.cloud.google.com/apis/credentials を開き、「認証情報を作成」→「APIキー」。
4. 作成したキーの編集画面で「アプリケーションの制限」を「ウェブサイト」にし、`https://ユーザー名.github.io/*` を追加する（実際のユーザー名に置き換える）。「APIの制限」は「キーを制限」→「YouTube Data API v3」に限定し、保存。
5. iPhoneで公開したサイトを開き、共有 → ホーム画面に追加。必要なら「Webアプリとして開く」をオン。ホーム画面のアイコンを開き、右上の「⋯」からAPIキーを貼り付けて保存する。各項目に見るチャンネルのURL（@ハンドル付き）を追加する。

支払い方法の登録、請求先の設定、無料体験への申込みは不要。請求を有効化しないこと。YouTube Data APIの割当を使い切ると動画一覧の取得がエラーになる。

## 操作

- 最初の画面の白文字のリストをタップすると別画面で編集できる。「⋯」からも編集可。
- ドライヤー：午前2時を起点とする1日につき10分。昼食：10–16時に15分。夜：16時–翌2時に35分。
- 動画再生中だけ残り時間を計算。停止・戻る・画面を隠したときは中断し、残りを保持。
- 10分・5分を切ると画面上部に通知（端末が対応していれば振動も）。
- 時間切れ、または「今日は終了」でその日のボタンを消す。「今日は終了」は明示的に残り時間を放棄する。
- 「続きから」で中断した動画を再開。YouTube側の公式履歴ではなくPWA自身で再生位置を保存。
- 1日を午前2時にリセット。視聴時間は端末の時刻を使用する。
- 各チャンネルの直近25件ずつを読み込み、さらに表示で過去の動画を取得。埋め込み可能な公開動画のみ。

## 制約

- 個人の自己管理用。YouTube公式アプリやSafariでのYouTube閲覧を禁止するものではない。公式プレーヤーの表示や外部リンクを隠していない。
- YouTubeの広告、一部の再生できない動画、プレーヤーのリンクや関連動画はYouTube側の仕様。アプリ内の一覧は許可したチャンネルのみ。別動画に切り替わったことを検知すると一覧へ戻すが、完全な遮断を保証しない。
- iPhoneのバックグラウンド、全画面での通知表示、広告中の時間計測等は実機で確認が必要。バイブはiPhoneのSafariでは動かないことがある。動画の再生にはネット接続が必要。
- ブラウザのデータ削除、アプリ再インストール、別端末、端末時刻変更で制限が変わることがある。同時に複数タブで利用しない。
- APIキーは端末のローカルストレージに保存し、YouTube Data APIへのリクエストで使用する。サーバーやGitHubへ設定を送信しない。ただしブラウザで使用するキーは秘密のサーバー鍵ではないため、必ず使用元とAPIを制限する。
- YouTubeサービスにリクエスト・再生情報が送信される。Googleプライバシーポリシー：https://policies.google.com/privacy
- YouTube利用規約：https://www.youtube.com/t/terms
- 不要な端末内データは設定画面から削除できる。Google Cloud側でも不要になったAPIキーを削除できる。

## 更新するとき

GitHubに修正したファイルを上書きアップロードし Commit changes。通常数分で更新される。
