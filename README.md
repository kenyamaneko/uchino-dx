# uchino-dx

中小企業が「で、結局うちのDXは何をすればいいんですか？」に答えを得るための、IT 投資診断アプリ。事業の内容と間接部門の業務の回答から、攻めの投資と守りの投資を提案する。

## ドキュメント

| ドキュメント | 内容 |
|---|---|
| [セットアップ](docs/setup.md) | Cloudflare (R2・D1・AI Gateway・Worker のシークレット) と GitHub (環境のシークレットと変数) の準備、開発環境と本番環境の最初のデプロイ、AI Gateway のトークンの発行し直し、本番環境の D1 の復元と、その取り消し |
| [技術判断記録 (ADR)](docs/adr/) | 設計判断の背景と理由 |
| [用語集](docs/glossary.md) | ドメインの概念を表す語と、コードで使う語 |

## 構成

| ディレクトリ | 内容 |
|---|---|
| backend | Cloudflare Workers の API |
| frontend | React の画面 |
| contract | backend と frontend の間の API 契約 (パス・型・エラーコード・入力の上限) |
| infra | Cloudflare のインフラ定義 (Terraform) |
| test | backend と frontend のテストで共有する部品 (テストケースの定義・AI のモック・テスト用の診断マスター A) |

## 開発のコマンド

Node.js 26 を使い、`npm ci`、`npm ci --prefix backend`、`npm ci --prefix frontend` を実行する。シナリオテストには `make install-frontend-browser` でブラウザを入れる。コマンドは、リポジトリのルートで実行する。

| コマンド | 内容 |
|---|---|
| `make install-frontend-browser` | シナリオテストに使うブラウザを、frontend の中のフォルダに入れる |
| `make generate-worker-types` | Worker の型定義 (`backend/worker-configuration.d.ts`) を、Wrangler の設定から生成する。Git で管理せず、`make lint` が実行前に作る。エディターで型を使うときは、リポジトリをクローンした後に一度実行する |
| `make lint` | Worker の型定義を生成してから、Biome・型・Terraform の整形と構文を検査し、Durable Object のクラスの削除が設定に無いことを確かめる |
| `make test-backend` | バックエンドの API のテストを実行する。D1 と Durable Object はローカルの実物を使い、AI はモックにする |
| `make check-local-runtime` | ローカルで Workers の実行環境と D1 を用意できることを確かめる。`make test-master-seed` と `make test-scenario` の前に実行される |
| `make test-master-seed` | 診断マスターの投入のコマンドのテストを実行する。一時フォルダに作ったローカルの D1 に投入する |
| `make test-frontend` | フロントエンドの画面の部品のテストを実行する |
| `make test-scenario` | ローカルのシナリオテストを実行する。ビルドしたフロントエンドと、実際のバックエンド (Wrangler の開発サーバー、ローカルの D1 と Durable Object) を動かし、AI だけモックのサーバーにする。AI の処理の失敗のリカバリーテストも実行する |
| `make check-dev-worker` | dev の Worker の公開 URL (https) に接続できることを確かめる。環境変数 `DEV_BASE_URL` に URL を渡す。接続できないときは、`make test-scenario-dev` を始めない |
| `make test-scenario-dev` | dev 環境のシナリオテストを実行する。デプロイ済みの dev の Worker を相手に、実際の AI を呼んで診断を 1 回通す (Claude API の費用が掛かる)。環境変数 `DEV_BASE_URL` に、dev の Worker の公開 URL (https) を渡す。CI が dev へのデプロイ後に実行するため、ローカルで実行する必要はない |
| `make check-deploy` | フロントエンドをビルドし、Wrangler のデプロイの試行で dev のデプロイの内容を確かめる (デプロイはしない) |
| `make check-master-seed ENVIRONMENT={{dev・prod}}` | 診断マスターの INSERT 文のうち D1 にない行の件数と、追加後のバリデーションの結果を表示する。何も書き込まない。Cloudflare の API トークンとアカウントの ID を、環境変数 (`CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`) に設定して認証する |
| `make apply-master-seed ENVIRONMENT={{dev・prod}}` | 診断マスターの INSERT 文のうち D1 にない行を、D1 に投入する。環境名の入力を求め、取り消せない。認証は `make check-master-seed` と同じ |
| `make check-d1-master-count ENVIRONMENT={{dev・prod}}` | D1 の診断マスターのビジネスモデルの件数を表示する |
| `make check-d1-bookmark ENVIRONMENT={{dev・prod}} TIMESTAMP={{戻す時点}}` | 戻す時点の D1 のブックマークを表示する。復元はしない。戻す時点は UTC の RFC 3339 形式 (例: `2026-12-12T03:00:00Z`) |
| `make restore-d1 ENVIRONMENT={{dev・prod}} TIMESTAMP={{戻す時点}}` または `make restore-d1 ENVIRONMENT={{dev・prod}} BOOKMARK={{ブックマーク}}` | D1 を、戻す時点か、復元の直前の時点を示すブックマークに復元する。戻す時点とブックマークは、どちらか一つを指定する。環境名の入力を求める。復元した後の書き込みは失われる |
| `make deploy-dev` | dev のデプロイのワークフローを、main で GitHub に実行させる。`gh` でログインしておく |
| `make release BUMP_KIND={{patch・minor・major}}` | リリースのワークフローを、main で GitHub に実行させる。バージョンタグを打ち、prod へデプロイする。`prod` の入力を求め、取り消せない。`gh` でログインしておく。最初のバージョンタグは、手動で打つ |

環境名・戻す時点・バージョンアップの種類は、コマンドで指定する。指定がないときはエラーになる。

開発サーバーとテストが待ち受けるポートは、25000 から 25099 の範囲の空きを小さい番号から選ぶ。空きがないときはエラーになる。

診断マスターの INSERT 文を変えたときは、`npm run seed:validate --prefix backend` で、バリデーションの項目を満たすことを確かめる。

診断マスターの投入は、`npm run seed:insert-missing --prefix backend -- --target {{local・dev・prod}}` で行う。診断マスターの INSERT 文の行のうち、D1 にない行だけを INSERT する。`--apply` を付けないときは、何も書き込まず、テーブルごとの追加する件数を表示する。D1 に同じ主キーで中身が違う行があるときは、その行を表示し、何も書き込まずに終了コード 1 で終わる。D1 にあり INSERT 文にない行は、書き込まず、件数だけを表示する。書き込みは一つのまとまりで実行し、書き込む前と書き込んだ後に、バリデーションの項目を満たすことを確かめる。dev と prod は、環境変数 `CLOUDFLARE_API_TOKEN` と `CLOUDFLARE_ACCOUNT_ID` で認証する。

## ローカルでの起動

フロントエンドとバックエンドをローカルで動かし、ブラウザで画面を確かめる。ローカルの D1 と Durable Object を使い、Cloudflare にはつながない。

- 前提: Node.js 26 を入れ、「開発のコマンド」の `npm ci` の 3 つのコマンドを実行済みであること。コマンドは、リポジトリのルートで実行する
- 想定結果にならないときは、表示されたエラーの内容に従って原因を直し、同じ手順をやり直す。直らないときは、起動済みのバックエンドとフロントエンドのターミナルで Ctrl+C を押して止め、作業を中止する
- ポートは 25000 から 25099 の範囲を使う。手順の 25000 と 25001 が使用中のときは、範囲内の空いている番号に読み替える
- AI を呼ぶ操作は、手順 1 のダミーの値では失敗する。事業概要の画面までは AI を呼ばない。「次へ →」以降を確かめるときは、手順 1 の 4 つのシークレットを、開発環境の実際の値に置き換える

1. バックエンドのローカル用の設定ファイル `backend/.dev.vars` を、次の内容で作る。このファイルはコミットしない。

   ```sh
   ANTHROPIC_API_KEY=dummy
   AI_GATEWAY_BASE_URL=http://127.0.0.1:25099/anthropic
   AI_GATEWAY_TOKEN=dummy
   IP_HASH_KEY=dummy-key
   DAILY_AI_OPERATION_LIMIT_TOTAL=80
   DAILY_AI_OPERATION_LIMIT_PER_CLIENT=20
   ```

   - 想定結果: `backend/.dev.vars` がある
2. ローカルの D1 にマイグレーションを適用する。

   ```sh
   npx --prefix backend wrangler d1 migrations apply DB --local --env dev --config backend/wrangler.jsonc --persist-to .wrangler/local-state
   ```

   - 想定結果: 「About to apply 2 migration(s)」の確認が表示される。適用済みのときは、「No migrations to apply!」と表示される
3. 確認が表示されたときは、`y` を入力して Enter キーを押す。適用済みのときは、手順 4 に進む。
   - 想定結果: `0000_create_master_tables.sql` と `0001_remove_business_form_defaults.sql` の行に ✅ が表示される
4. ローカルの D1 に診断マスターを投入する。

   ```sh
   npm run seed:insert-missing --prefix backend -- --target local --apply
   ```

   - 想定結果: 最後に「診断マスターの差分を投入しました」と表示される。診断マスターが投入済みで追加する行がないときは、最後に「追加する行がないため、書き込みません」と表示される
5. フロントエンドをビルドする。バックエンドの設定がビルドの出力先を参照するため、先にビルドが必要になる。

   ```sh
   npm run build --prefix frontend
   ```

   - 想定結果: 「built in」と表示される
6. ターミナルを 1 つ開き、バックエンドを起動する。

   ```sh
   npx --prefix backend wrangler dev --env dev --local --config backend/wrangler.jsonc --ip 127.0.0.1 --port 25000 --inspector-port 25001 --persist-to .wrangler/local-state
   ```

   - 想定結果: 「Ready on http://127.0.0.1:25000」と表示される
7. 別のターミナルを開き、フロントエンドの開発サーバーを起動する。

   ```sh
   API_ORIGIN=http://127.0.0.1:25000 npm run dev --prefix frontend
   ```

   - 想定結果: 「Local: http://localhost:{{フロントエンドのポート}}/」と表示される。`{{フロントエンドのポート}}` は、25000 から 25099 の範囲の空いている番号になる
8. ブラウザで、手順 7 に表示された URL を開く。
   - 想定結果: ホーム画面が開き、「診断を始める」ボタンが表示される
9. 「診断を始める」ボタンを押す。
   - 想定結果: 「事業概要」の見出しが表示され、「ビジネスの候補」の選択欄に、診断マスターのビジネスが、ビジネス名に業種名を続けた形 (例: ビジネス名「石膏ボード製造」と業種名「製造業」) で並ぶ
10. 確かめ終わったら、手順 6 と手順 7 のターミナルで、それぞれ Ctrl+C を押す。
   - 想定結果: どちらのコマンドも終了する

開発サーバーとテストの接続先と保存先を決める環境変数は、次のとおり。`API_ORIGIN` 以外は、テストが自動で設定するため、手で設定しない。

| 環境変数 | 使うところ | 内容 |
|---|---|---|
| `API_ORIGIN` | フロントエンドの開発サーバー | `/api` の要求を転送するバックエンドの URL。手順 7 では手で設定する |
| `SCENARIO_TEST_MASTER_STATE` | シナリオテスト | テスト用の診断マスターを入れた状態の保存先。シナリオテストの起動処理が設定する |
| `PLAYWRIGHT_BROWSERS_PATH` | シナリオテスト | ブラウザを入れる場所。Makefile が `frontend/.playwright-browsers` に設定する |

バックエンドのテストが使うシークレットと同じ名前の値 (`ANTHROPIC_API_KEY`、`AI_GATEWAY_BASE_URL`、`AI_GATEWAY_TOKEN`、`IP_HASH_KEY`) は、バックエンドのテストの設定にあるテスト専用の値で、環境変数としては設定しない。

## フロントエンドの配信

フロントエンドは、バックエンドと同じ Worker から Workers Static Assets で配信する。バックエンドの設定で、配信する静的ファイルの置き場をフロントエンドのビルドの出力先にしてある。Worker は、パスが API のもの（/api で始まるもの）だけを処理し、それ以外は静的ファイルを返す。画面ごとの URL は持たないため、静的ファイルに無いパスには、シングルページアプリのトップページを返す。静的ファイルの配信は、Workers の無料枠で回数の制限を受けない。デプロイの前に、フロントエンドのビルド（`npm run build --prefix frontend`）が要る。

## デプロイ

デプロイは GitHub Actions のワークフローで行う。

| 環境 | 方針 | ワークフロー |
|---|---|---|
| dev | main へのマージごとに、CI が通り、コードの変更があったときだけ自動でデプロイする。手動でも実行できる | dev のデプロイのワークフロー (`deploy-dev.yml`) が、CI のワークフロー (`ci.yml`) を呼び、通ったらデプロイのワークフロー (`deploy.yml`) を呼ぶ |
| prod | リリースのワークフローを手動で実行し、バージョンタグを打ったときだけデプロイする | リリースのワークフロー (`release.yml`) がタグを打ち、同じワークフローの中でデプロイのワークフローを呼ぶ |

デプロイのワークフローは、フロントエンドのビルド、D1 のマイグレーションの適用、Worker のデプロイの順に実行する。診断マスターの投入は、データの更新をコードの変更と切り離すため、デプロイに含めず、別のコマンドで行う。

dev のデプロイのワークフロー (`deploy-dev.yml`) は、デプロイが成功したときだけ、デプロイ済みの dev の Worker を相手に、dev 環境のシナリオテスト (`make test-scenario-dev`) を実行する。診断 1 回分の AI の呼び出し (通常は Haiku 2 回、Sonnet 2 回) をし、AI を呼ぶ操作 2 回分 (質問生成と診断送信) を、1 日の回数の上限に数える。対象の URL は、GitHub の環境 dev の変数 `DEV_BASE_URL` から渡す。実際の AI への疎通確認は、このテストでだけ行う。ほかのテストは、AI をモックにする。
dev 環境のシナリオテストの結果は、CI のテストケースカタログには載らないため、同じワークフローが、CI の JUnit XML と合わせてカタログ (成果物 `test-case-catalog-dev`) を作り直す。

- Cloudflare は GitHub Actions からの短命トークンによる認証 (ID 連携) に対応していないため、環境ごとに分けた長期の API トークンを、GitHub の環境 (dev・prod) のシークレット (`CLOUDFLARE_API_TOKEN`) に置く。アカウントの ID は、同じく環境のシークレット (`CLOUDFLARE_ACCOUNT_ID`) に置く。決定の記録は [ADR-002](docs/adr/002-long-lived-cloudflare-token-for-ci-deploy.md) にある
- デプロイ用の API トークンの有効期限は 90 日。期限の前に発行し直して、環境のシークレットを置き換える
- AI Gateway のトークン (`AI_GATEWAY_TOKEN`) の有効期限も 90 日。期限が切れると AI の呼び出しが失敗し、アラートを置かないため気づけない。期限の前に発行し直して、環境の Worker のシークレットを置き換える。手順は [セットアップ](docs/setup.md) の「AI Gateway のトークンの発行し直し」に従う
- 登録の手順は [セットアップ](docs/setup.md) に従う

## 監視と費用

- Cloudflare のアカウントは、dev と prod で1つにしている。環境は、Worker、D1、AI Gateway、R2 のバケットの名前で分ける
- Cloudflare は無料枠の範囲で使う。アラートと予算アラートの通知は置かない
- 要求の失敗、ERROR ログ、D1 の使用量、費用は、Cloudflare と Claude API の管理画面で手動で確認する
- Workers のログは、dev・prod とも有効にしてある。無料プランでは、取り込みが1日0.5 GB、保存が7日間までで、上限に達すると取り込みが止まる (超過分の課金はない)
- AI Gateway のログと Workers のログの設定、AI に送る入力の内容、サーバーに保存する内容を変えたときは、フロントエンドのプライバシーポリシーの画面の文言も直す

## シークレットと環境変数

診断の API が使う設定。シークレットの名前は、バックエンドの設定ファイルの必須シークレットの欄に宣言してある。値は環境ごとに Cloudflare にだけ置く。シークレットは、環境ごとに別の Worker に持つ。

最初のデプロイより前に、リポジトリのルートで次のコマンドを実行して設定する。手順は [セットアップ](docs/setup.md) の「Worker のシークレットの登録」に従う。`{{名前}}` は下の表の「入力する名前」、`{{環境}}` は dev か prod に置き換える。コマンドは、Cloudflare の API トークンとアカウントの ID を設定した環境変数 (`CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`) で認証する。デプロイのワークフローは、設定済みのシークレットを引き継ぐ。設定していない環境へのデプロイは失敗する。

```sh
npx --prefix backend wrangler secret put {{名前}} --env {{環境}} --config backend/wrangler.jsonc
```

| 設定 | 入力する名前 | 種類 | 内容 |
|---|---|---|---|
| Claude API のキー | `ANTHROPIC_API_KEY` | シークレット | Claude API のキー |
| AI Gateway の URL | `AI_GATEWAY_BASE_URL` | シークレット | AI Gateway の Anthropic 用の URL。`https://gateway.ai.cloudflare.com/v1/{アカウントID}/{ゲートウェイID}/anthropic` |
| AI Gateway のトークン | `AI_GATEWAY_TOKEN` | シークレット | AI Gateway の認証トークン。環境ごとに発行する |
| 接続元のハッシュの鍵 | `IP_HASH_KEY` | シークレット | 接続元のアドレスをハッシュにするための鍵（HMAC-SHA-256）。十分に長いランダムな文字列 |
| 1日の操作回数の上限（全体） | `DAILY_AI_OPERATION_LIMIT_TOTAL` | 変数（バックエンドの設定ファイルの変数の欄） | AI を呼ぶ操作の1日あたりの回数の上限（全体）。1 以上の整数。開発環境・本番環境とも 80 |
| 1日の操作回数の上限（接続元ごと） | `DAILY_AI_OPERATION_LIMIT_PER_CLIENT` | 変数（バックエンドの設定ファイルの変数の欄） | 同じく、接続元ごと。開発環境・本番環境とも 20 |

- 回数に数える操作は、AI を呼ぶ 3 種類（質問生成、診断送信、プロセスのつながりの読み取り）。入力の検証に通らなかった送信は数えない。プロセスのつながりの読み取りは、回答されたプロセスが 2 つ未満で AI を呼ばないときも数えない。AI の失敗で結果が返らなかった操作は、数えたまま戻さない。診断送信は、AI を何回呼んでも操作 1 回と数える（通常は Haiku 4.5 の採点 1 回、Sonnet 5.5 の間接業務の読み取り 1 回と提案の生成 1 回の最大 3 回。Sonnet 5.5 が安全性の分類で拒否されたときは、Sonnet 5 のやり直しが1回ずつ加わり、最大 5 回になる。間接業務の対象が無いときは読み取りを呼ばない。提案の対象が無いときは Sonnet を呼ばない）
- 利用上限の確認（利用上限の確認 API）は、回数に数えない。全体と接続元ごとの利用上限に、いま 1 回分の操作が残っているかを、件数を増やさずに確かめる
- 日付は日本時間（Asia/Tokyo）で、前の日以前の件数は残し、その日の件数には数えない。件数は Durable Object (SQLite) に、全体と接続元 (鍵付きのハッシュ) ごとの件数だけを持ち、診断の内容は持たない
- 診断の回答と提案はサーバーに保存しない。AI の呼び出しの記録は、AI Gateway のログに残る
- ローカルの開発では、シークレットと同じ名前で、バックエンドのローカル用の設定ファイル（`backend/.dev.vars`）に書く。このファイルはコミットしない。テストは、テストの設定にあるテスト専用の値を使う

## API の契約

フロントエンドとバックエンドで共有する API の契約（パス・リクエスト・レスポンスの型・エラーコード・入力の上限）は、contract ディレクトリの API 契約パッケージにある。バックエンドとフロントエンドの両方が、ローカルのパスで参照する。

- 診断送信の応答の「提案0件の理由」は、提案が1件もないときの理由の種別の一覧で、提案が1件でもあるときは空。当てはまる種別をすべて、次の順に返す
  - **強みと関連するプロセスが見つからない**：回答した価値創出のプロセスに、コア度 2 点以上のものがない（価値創出のプロセスを 1 件も回答していない場合を含む）
  - **困りごとのある業務がない**：困りごとのある省力化の業務（省力化のプロセス・間接業務）がない
  - **システム化が十分に進んでいる**：困りごとのある省力化の業務のうち、専任換算人数を算定できるものが 1 件以上あり、算定できるものはすべて、システム未導入分の専任換算人数が 0 人
  - **人数を計算できない**：困りごとのある省力化の業務のうち、専任換算人数を算定できないものがある
- 攻めの投資の側は「強みと関連するプロセスが見つからない」、守りの投資の側は「困りごとのある業務がない」か、残り 2 つの当てはまる方（両方のこともある）になる。判定は、攻めの投資・守りの投資の対象を選ぶ判定と同じ関数から導く
- 質問生成の応答は、固有プロセスと強みの組ごとに 1 問ずつ。AI が一部の組の質問を作れなかったときは、作れた組の質問だけを返し、作れなかった組を、固有プロセスの ID と強みの番号（0 から）で Warn ログに残す（強みの文は残さない）。1 問も作れなかったときは、AI の出力を確かめられなかったエラーを返す
- 診断送信と、プロセスのつながりの読み取りの、価値創出のプロセスの回答は、質問を表示できた強みの回答だけを持つ。質問を表示できた強みが無いときは、回答が空になる。回答が空の価値創出のプロセスは、強みの根拠が無いため、AI に渡さず、コア度 0 点にする
- 利用上限の確認 API は、AI を呼ぶ操作を、いま 1 回行えるかを返す。全体と接続元ごとの利用上限のどちらにも達していないときは「達していない」、どちらかに達しているときは「達している」に、達した範囲（全体か接続元ごとか）と、利用者に表示できる文を添えて返す。両方に達しているときは、全体を返す。達していても、ステータスは 200 を返す
