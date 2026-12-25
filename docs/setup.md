# セットアップ

Terraform の状態ファイルを置く R2 のバケットを、開発環境と本番環境の分、2つ作る。次に、Terraform で D1 と AI Gateway を作り、D1 にマイグレーションを適用して、診断マスターを入れる。次に、デプロイ用の API トークンと Worker のシークレットを登録し、GitHub Pages を有効にして、開発環境に最初にデプロイする。次に、デプロイ後のシナリオテストが使う変数を、GitHub の環境 dev に登録する。最後に、本番環境に最初にデプロイする。このほかに、AI Gateway のトークンを期限の前に発行し直す手順と、本番環境の D1 を過去の時点に戻す手順と、その復元を取り消す手順を載せる。

共通の操作は [keyandnotes-runbooks](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/README.md) の手順書に従う。keyandnotes-runbooks は非公開のリポジトリで、読むには閲覧の権限が要る。手順書の `{{...}}` に入れる値は、[手順書に入れる値](ops/app-values.md)にある。

## 前提条件

- Cloudflare のアカウント。開発環境と本番環境で同じアカウントを使う
- Node.js 26 (CI と同じメジャーバージョン)
- Terraform 1.6 以上
- `git`・`openssl`・`gh` のコマンド。`gh` は GitHub にログイン済みであること
- `npm ci --prefix backend` を実行済みであること
- GitHub のリポジトリ。環境 (Environments) を設定できること
- Claude API の管理画面で発行した、開発環境用と本番環境用の Claude API のキー
- 診断マスターのファイル (登録する行を並べた INSERT 文の SQL)。このリポジトリには含まれない

## 注意書き

- 想定結果にならないときは、画面やコマンドが表示するエラーの内容に従って原因を直し、同じ操作をやり直す
- マイグレーションの適用は、「D1 へのマイグレーションの適用と診断マスターの投入」の節で 1 回だけ行う。以降は、デプロイのワークフローが行う。診断マスターの投入は、ワークフローが行わないため、同じ節の手順で行う
- コマンドは、リポジトリのルートで実行する。環境変数を使うコマンドは、環境変数を設定した同じターミナルで実行する
- 取り消せない操作
  - R2 の契約 (「Add R2 subscription to my account」を押す操作)
  - Terraform の反映 (AI Gateway の認証が有効になり、無効に戻せない)
  - D1 へのマイグレーションの適用と診断マスターの投入
  - 最初のデプロイと、リリースのワークフローによる本番環境へのデプロイ (D1 へのマイグレーションの適用を含む)

## R2 を有効にする

アカウントで 1回だけ行う。

1. [Cloudflare の API トークンの発行](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/services/cloudflare-api-token.md)の「R2 を有効にしていないとき」を行う。
   - 想定結果: バケットを作る「Create bucket」のボタンがある画面になる

## 状態ファイルのバケットの作成

開発環境と本番環境の分を、1回だけ作る。

1. [wrangler の認証と Worker のシークレットの登録](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/cloudflare/worker.md)の「wrangler のログイン」を行う。
   - 想定結果: ターミナルに「Successfully logged in.」と表示される
2. [Cloudflare の Terraform の状態ファイルと適用](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/cloudflare/terraform.md)の「状態ファイル用のバケットの作成」を、`{{環境}}` を `dev` にして行う。
   - 想定結果: バケットを作ったと表示される
3. [Cloudflare の Terraform の状態ファイルと適用](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/cloudflare/terraform.md)の「状態ファイル用のバケットの作成」を、`{{環境}}` を `prod` にして行う。
   - 想定結果: バケットを作ったと表示される

## D1 と AI Gateway の作成

以下は開発環境の場合。本番環境は `dev` を `prod` に読み替える。環境変数は、環境ごとに設定し直す。

1. [Cloudflare の API トークンの発行](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/services/cloudflare-api-token.md)の「アカウント ID の確認」を行う。
   - 想定結果: アカウント ID がコピーされる
2. [Cloudflare の API トークンの発行](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/services/cloudflare-api-token.md)の「R2 の API トークンの発行」の「発行」で、状態ファイルの API トークンを発行する。
   - 想定結果: 「Access Key ID」と「Secret Access Key」が表示される
3. [Cloudflare の API トークンの発行](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/services/cloudflare-api-token.md)の「API トークンの発行」で、Terraform の API トークンを発行する。開発環境で発行済みなら、同じトークンを本番環境でも使える。
   - 想定結果: 「uchino-dx-terraform API token was successfully created」と、API トークンが表示される
4. [Cloudflare の Terraform の状態ファイルと適用](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/cloudflare/terraform.md)の「Terraform の初期化」を行う。
   - 想定結果: 「Terraform has been successfully initialized!」と表示される
5. [Cloudflare の Terraform の状態ファイルと適用](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/cloudflare/terraform.md)の「Terraform の適用」を、手順 3 の API トークンで行う。反映の計画は「Plan: 2 to add, 0 to change, 0 to destroy.」である。
   - 想定結果: 「Apply complete!」と、D1 の ID が表示される
6. [D1 のマイグレーションと復元](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/cloudflare/d1.md)の「D1 の ID の設定」を行う。
   - 想定結果: `backend/wrangler.jsonc` の `env.dev.d1_databases` の `database_id` が、手順 5 に表示された D1 の ID になっている

## D1 へのマイグレーションの適用と診断マスターの投入

以下は開発環境の場合。本番環境は `dev` を `prod` に読み替える。D1 の ID を書き終えていること。

`{{診断マスターのファイルの場所}}` は、診断マスターのファイルの絶対パスか、リポジトリのルートからの相対パスに置き換える。診断マスターのファイルだけを確かめるときは、次のコマンドを実行する。成功すると「診断マスターのバリデーションに成功しました」と表示される。

```sh
npm run seed:validate --prefix backend -- --master-seed-file "{{診断マスターのファイルの場所}}"
```

1. [wrangler の認証と Worker のシークレットの登録](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/cloudflare/worker.md)の「wrangler の環境変数の設定」を、Terraform の API トークンで行う。
   - 想定結果: 何も表示されない
2. [D1 のマイグレーションと復元](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/cloudflare/d1.md)の「マイグレーションの適用」を行う。
   - 想定結果: すべてのマイグレーションのファイルの行に ✅ が表示され、エラーなく終わる
3. D1 に投入する診断マスターの差分を確認する。

   ```sh
   make check-master-seed ENVIRONMENT=dev MASTER_SEED_FILE="{{診断マスターのファイルの場所}}"
   ```

   - 想定結果: 「診断マスターの差分を確認しました。書き込んでいません」と、テーブルごとの件数が表示され、最後に「追加後の診断マスターは、バリデーションに通ります」と表示される
4. 手順 3 の件数を確かめる。
   - 想定結果: すべてのテーブルで `conflicting` が 0 になっていて、「主キーが同じで中身が違う行があります。書き込みません」は表示されていない
   - `conflicting` が 0 でないテーブルがあるときは、手順 5 に進まず、作業を止める
5. 診断マスターの差分を D1 に投入する。

   ```sh
   make apply-master-seed ENVIRONMENT=dev MASTER_SEED_FILE="{{診断マスターのファイルの場所}}"
   ```

   - 想定結果: 「続けるには dev と入力する」と表示される
6. `dev` を入力する。
   - 想定結果: 最後に「診断マスターの差分を投入しました」と、投入した行の件数 `insertCount` が表示される
7. 診断マスターが入ったことを確かめる。

   ```sh
   make check-d1-master-count ENVIRONMENT=dev
   ```

   - 想定結果: 結果の件数が 1 以上になっている

## デプロイ用の API トークンの作成と GitHub への登録

以下は開発環境の場合。本番環境は `dev` を `prod` に読み替える。環境ごとに別のトークンを作る。この節で設定する環境変数 `CLOUDFLARE_API_TOKEN` は、前の節までの値を置き換える。

1. [Cloudflare の API トークンの発行](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/services/cloudflare-api-token.md)の「API トークンの発行」で、デプロイの API トークンを発行する。
   - 想定結果: 「uchino-dx-deploy-dev API token was successfully created」と、API トークンが表示される
2. [wrangler の認証と Worker のシークレットの登録](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/cloudflare/worker.md)の「wrangler の環境変数の設定」を、手順 1 の API トークンで行う。
   - 想定結果: 何も表示されない
3. [GitHub の変数とシークレットの登録](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/github/actions-settings.md)の「Environments の作成」で、`dev` を作る。
   - 想定結果: `dev` の環境の設定画面が開く
4. [GitHub の変数とシークレットの登録](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/github/actions-settings.md)の「シークレットの登録」で、`CLOUDFLARE_DEPLOY_API_TOKEN` を登録する。
   - 想定結果: 「Environment secrets」に `CLOUDFLARE_DEPLOY_API_TOKEN` が表示される
5. [GitHub の変数とシークレットの登録](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/github/actions-settings.md)の「シークレットの登録」で、`CLOUDFLARE_ACCOUNT_ID` を登録する。
   - 想定結果: 「Environment secrets」に `CLOUDFLARE_DEPLOY_API_TOKEN` と `CLOUDFLARE_ACCOUNT_ID` が表示される

## AI Gateway のトークンの作成

以下は開発環境の場合。本番環境は `dev` を `prod` に読み替える。環境ごとに別のトークンを作る。

1. [Cloudflare の API トークンの発行](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/services/cloudflare-api-token.md)の「API トークンの発行」で、AI Gateway の API トークンを発行する。このトークンは、「Worker のシークレットの登録」の節の手順 4 で入力する。
   - 想定結果: 「uchino-dx-ai-gateway-dev API token was successfully created」と、API トークンが表示される

## Worker のシークレットの登録

以下は開発環境の場合。本番環境は `dev` を `prod` に読み替える。「デプロイ用の API トークンの作成と GitHub への登録」の節の手順 2 を、同じターミナルで行ってあること。最初のデプロイより前に行う。Claude API のキーは、[Anthropic の API キーの発行](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/services/anthropic-api-key.md)の手順で発行する。

1. [wrangler の認証と Worker のシークレットの登録](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/cloudflare/worker.md)の「乱数の鍵の登録」で、`IP_HASH_KEY` を登録する。
   - 想定結果: 「Success! Uploaded secret IP_HASH_KEY」と表示される
2. [wrangler の認証と Worker のシークレットの登録](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/cloudflare/worker.md)の「値の登録」で、`ANTHROPIC_API_KEY` を登録する。
   - 想定結果: 「Success! Uploaded secret ANTHROPIC_API_KEY」と表示される
3. [wrangler の認証と Worker のシークレットの登録](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/cloudflare/worker.md)の「値の登録」で、`AI_GATEWAY_BASE_URL` を登録する。
   - 想定結果: 「Success! Uploaded secret AI_GATEWAY_BASE_URL」と表示される
4. [wrangler の認証と Worker のシークレットの登録](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/cloudflare/worker.md)の「値の登録」で、`AI_GATEWAY_TOKEN` を登録する。
   - 想定結果: 「Success! Uploaded secret AI_GATEWAY_TOKEN」と表示される
5. [wrangler の認証と Worker のシークレットの登録](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/cloudflare/worker.md)の「登録の確認」を行う。
   - 想定結果: `ANTHROPIC_API_KEY`、`AI_GATEWAY_BASE_URL`、`AI_GATEWAY_TOKEN`、`IP_HASH_KEY` の 4 つの名前が表示される

## GitHub Pages の有効化

リポジトリで 1 回だけ行う。開発環境の手順で行い、本番環境では行わない。デプロイのワークフローが、テストケースカタログを GitHub Pages に公開するために必要である。

1. [GitHub Pages の有効化](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/github/pages.md)の「手順」を行う。
   - 想定結果: 「Source」が「GitHub Actions」になっている

## 開発環境への最初のデプロイ

「D1 へのマイグレーションの適用と診断マスターの投入」の節と、前の 4 つの節を、開発環境で終えていること。

1. 開発環境へのデプロイのワークフローを実行する。

   ```sh
   make deploy-dev
   ```

   - 想定結果: 「Created workflow_dispatch event for deploy-dev.yml at main」と表示される
2. GitHub のリポジトリで、「Actions」の「Deploy Dev」を開く。
   - 想定結果: 「Deploy Dev」のワークフローの実行の一覧が開く
3. 手順 1 の実行を開く。
   - 想定結果: 「CI」と「Deploy」と「Publish Test Case Catalog to GitHub Pages」のジョブが成功している。「Scenario Tests (dev)」のジョブは、変数 `DEV_BASE_URL` が無いため失敗している。この失敗は、次の節の手順で解消する
4. 「Deploy」のジョブの「Deploy Worker」のステップを開く。
   - 想定結果: Worker の URL が表示されている

## 開発環境のシナリオテストの変数の登録

「開発環境への最初のデプロイ」の節を終えていること。「Deploy Dev」のデプロイが成功すると、最後に、実際の Claude API を呼ぶシナリオテスト (診断 1 回分) が実行される。この実行には、Claude API の費用が掛かる。`{{開発環境の Worker の公開 URL}}` は、「開発環境への最初のデプロイ」の節の手順 4 で表示された Worker の URL に置き換える。

1. [GitHub の変数とシークレットの登録](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/github/actions-settings.md)の「環境の設定の画面を開く」で、`dev` の環境の設定画面を開く。
   - 想定結果: `dev` の環境の設定画面が開く
2. [GitHub の変数とシークレットの登録](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/github/actions-settings.md)の「変数の登録」で、`DEV_BASE_URL` に `{{開発環境の Worker の公開 URL}}` を登録する。
   - 想定結果: 「Environment variables」に `DEV_BASE_URL` が表示される
3. 開発環境へのデプロイのワークフローを実行する。

   ```sh
   make deploy-dev
   ```

   - 想定結果: 「Created workflow_dispatch event for deploy-dev.yml at main」と表示される
4. GitHub のリポジトリで、「Actions」の「Deploy Dev」を開く。
   - 想定結果: 「Deploy Dev」のワークフローの実行の一覧が開く
5. 手順 3 の実行を開く。
   - 想定結果: 「CI」「Deploy」「Scenario Tests (dev)」「Publish Test Case Catalog to GitHub Pages」のジョブが成功している
6. ブラウザーで `https://kenyamaneko.github.io/uchino-dx/` を開く。
    - 想定結果: テストケースカタログが開く

## 本番環境への最初のデプロイ

「D1 へのマイグレーションの適用と診断マスターの投入」の節と、「デプロイ用の API トークンの作成と GitHub への登録」「AI Gateway のトークンの作成」「Worker のシークレットの登録」の節を、`dev` を `prod` に読み替えて終えていること。

1. [バージョンタグと本番デプロイ](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/github/release.md)の「最初のバージョンタグ」を行う。
   - 想定結果: `[new tag]` を含む行が表示される
2. 最初のリリースを実行する。`{{バージョンアップの種類}}` は、`patch`・`minor`・`major` から、keyandnotes-rules のバージョニングと CI 方針の「直接のユーザーがいる場合」に従って選ぶ。

   ```sh
   make release BUMP_KIND={{バージョンアップの種類}}
   ```

   - 想定結果: 「続けるには prod と入力する」と表示される
3. `prod` を入力する。
   - 想定結果: 「Created workflow_dispatch event for release.yml at main」と表示される
4. GitHub のリポジトリで、「Actions」の「Release」の実行を開く。
   - 想定結果: 「Create version tag」と「Deploy to prod」のジョブが成功している

## AI Gateway のトークンの発行し直し

AI Gateway のトークンの有効期限は 90 日である。期限が切れると AI の呼び出しが失敗し、アラートを置かないため気づけない。そのため、「AI Gateway のトークンの作成」の節の手順 1 を行った日から 90 日が過ぎる前に、環境ごとに、トークンを作り直して Worker のシークレットを置き換える。

以下は開発環境の場合。本番環境は `dev` を `prod` に読み替える。

- 前提: 「デプロイ用の API トークンの作成と GitHub への登録」の節の手順 2 を、同じターミナルで行ってあること。本番環境では、本番環境のトークンで行う

1. [Cloudflare の API トークンの発行](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/services/cloudflare-api-token.md)の「API トークンの発行」で、AI Gateway の API トークンを新しく発行する。
   - 想定結果: 「uchino-dx-ai-gateway-dev API token was successfully created」と、新しい API トークンが表示される
2. [wrangler の認証と Worker のシークレットの登録](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/cloudflare/worker.md)の「値の登録」で、`AI_GATEWAY_TOKEN` に手順 1 の API トークンを登録する。
   - 想定結果: 「Success! Uploaded secret AI_GATEWAY_TOKEN」と表示される

## 本番環境の D1 の復元

本番環境の D1 を、誤った書き込みや削除の前の時点に戻す。

- 7 日を過ぎた時点には戻せない
- 復元は、データベースを上書きする。復元した後の書き込みは失われる
- 診断マスターだけを入れ直すときは、「D1 へのマイグレーションの適用と診断マスターの投入」の節の手順 3 から 7 を、`dev` を `prod` に読み替えて行う
- 前提: 「デプロイ用の API トークンの作成と GitHub への登録」の節の手順 2 を、本番環境のトークンで行ってあること

1. [D1 のマイグレーションと復元](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/cloudflare/d1.md)の「D1 の復元」を行う。手順 3 と 4 のコマンドは、次のコマンドにする。

   手順 3 のコマンド

   ```sh
   make check-d1-bookmark ENVIRONMENT=prod TIMESTAMP={{戻す時点}}
   ```

   手順 4 のコマンド。「続けるには prod と入力する」と表示されるので、`prod` を入力すると「OK to proceed (y/N)」が表示される。

   ```sh
   make restore-d1 ENVIRONMENT=prod TIMESTAMP={{戻す時点}}
   ```

   - 想定結果: 復元がエラーなく終わり、復元の直前の時点を示すブックマークを控えてある
2. 診断マスターが戻ったことを確かめる。

   ```sh
   make check-d1-master-count ENVIRONMENT=prod
   ```

   - 想定結果: 結果の件数が 1 以上になっている

## 本番環境の D1 の復元の取り消し

「本番環境の D1 の復元」の節の復元を取り消し、復元する直前の状態に戻す。

- 取り消しは、データベースを上書きする。復元してから取り消すまでの間の書き込みは失われる
- 前提: 「本番環境の D1 の復元」の節の手順 1 で、復元の直前の時点を示すブックマークを控えていること
- 前提: 「デプロイ用の API トークンの作成と GitHub への登録」の節の手順 2 を、本番環境のトークンで行ってあること

1. [D1 のマイグレーションと復元](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/cloudflare/d1.md)の「D1 の復元の取り消し」を行う。手順 1 のコマンドは、次のコマンドにする。「続けるには prod と入力する」と表示されるので、`prod` を入力すると「OK to proceed (y/N)」が表示される。

   ```sh
   make restore-d1 ENVIRONMENT=prod BOOKMARK={{ブックマーク}}
   ```

   - 想定結果: エラーなく終わり、取り消しの直前の時点を示すブックマークが表示される
