# セットアップ

Terraform の状態ファイルを置く R2 のバケットを、開発環境と本番環境の分、2つ作る。次に、Terraform で D1 と AI Gateway を作り、D1 にマイグレーションを適用して、診断マスターを入れる。次に、デプロイ用の API トークンと Worker のシークレットを登録し、GitHub Pages を有効にして、開発環境に最初にデプロイする。次に、デプロイ後のシナリオテストが使う変数を、GitHub の環境 dev に登録する。最後に、本番環境に最初にデプロイする。このほかに、AI Gateway のトークンを期限の前に発行し直す手順と、本番環境の D1 を過去の時点に戻す手順と、その復元を取り消す手順を載せる。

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

1. Cloudflare のダッシュボードで、「Storage & databases」の「R2 Object Storage」を開く。
   - 想定結果: 「Get started with R2」の画面が開く
2. 「Add R2 subscription to my account」を押す。
   - 想定結果: 契約の確認の画面が開き、そのあと、バケットを作る「Create bucket」のボタンがある画面になる

## 状態ファイルのバケットの作成

開発環境と本番環境の分を、1回だけ作る。

1. リポジトリのルートで、Cloudflare にログインするコマンドを実行する。

   ```sh
   npx --prefix backend wrangler login
   ```

   - 想定結果: ブラウザが開く
2. ブラウザに表示された画面の指示に従って、Wrangler にアカウントへのアクセスを許可する。
   - 想定結果: ターミナルに「Successfully logged in.」と表示される
3. 開発環境の状態ファイルのバケットを作る。

   ```sh
   npx --prefix backend wrangler r2 bucket create uchino-dx-tfstate-dev
   ```

   - 想定結果: バケットを作ったと表示される
4. 本番環境の状態ファイルのバケットを作る。

   ```sh
   npx --prefix backend wrangler r2 bucket create uchino-dx-tfstate-prod
   ```

   - 想定結果: バケットを作ったと表示される

## Terraform の状態ファイルの準備

以下は開発環境の場合。本番環境は `dev` を `prod` に読み替える。環境変数は、環境ごとに設定し直す。

1. Cloudflare のダッシュボードで、「R2 Object Storage」の「API Tokens」を開く。
   - 想定結果: 「API Tokens」の画面が開く
2. 「Account API Tokens」の「Create Account API token」を押す。
   - 想定結果: 「Create Account API Token」の画面が開く
3. 「Token name」に `uchino-dx-tfstate-dev` を入力する。
   - 想定結果: 「Token name」が `uchino-dx-tfstate-dev` になっている
4. 「Permissions」に「Object Read & Write」を選ぶ。
   - 想定結果: 「Object Read & Write」が選ばれている
5. 「Specify bucket(s)」に「Apply to specific buckets only」を選ぶ。
   - 想定結果: バケットを選ぶ入力欄が表示される
6. バケットを選ぶ入力欄で、`uchino-dx-tfstate-dev` を選ぶ。
   - 想定結果: 選んだバケットが `uchino-dx-tfstate-dev` だけになっている
7. 「Create Account API Token」を押す。
   - 想定結果: 「Access Key ID」と「Secret Access Key」が表示される
8. 環境変数に、手順 7 の「Access Key ID」を設定する。

   ```sh
   export AWS_ACCESS_KEY_ID={{Access Key ID}}
   ```

   - 想定結果: 何も表示されない
9. 環境変数に、手順 7 の「Secret Access Key」を設定する。

   ```sh
   export AWS_SECRET_ACCESS_KEY={{Secret Access Key}}
   ```

   - 想定結果: 何も表示されない
10. 環境変数に、R2 のエンドポイントを設定する。`{{アカウント ID}}` は、アカウントの ID に置き換える。ID は、Cloudflare のダッシュボードの「Workers & Pages」の「Account Details」にある「Account ID」の横のコピーボタンで確認する。

    ```sh
    export AWS_ENDPOINT_URL_S3=https://{{アカウント ID}}.r2.cloudflarestorage.com
    ```

    - 想定結果: 何も表示されない
11. Terraform を初期化する。

    ```sh
    terraform -chdir=infra/environments/dev init
    ```

    - 想定結果: 「Terraform has been successfully initialized!」と表示される

## D1 と AI Gateway の作成

以下は開発環境の場合。本番環境は `dev` を `prod` に読み替える。

1. Cloudflare のダッシュボードで、「User settings」の「API credentials」の「API tokens」を開く。
   - 想定結果: 「API tokens」の画面が開く
2. 「Create token」を押す。
   - 想定結果: 「Create token」の画面が開く
3. 「Token name」に `uchino-dx-terraform` を入力する。
   - 想定結果: 「Token name」が `uchino-dx-terraform` になっている
4. 「Policies」の「Start from scratch」を押す。
   - 想定結果: 「Start with an Account policy」「Start with a Zone policy」「Start with a User policy」が表示される
5. 「Start with an Account policy」を選ぶ。
   - 想定結果: 「Edit Account policy」が表示される
6. 「Search for permission groups...」に `D1` を入力する。
   - 想定結果: 「Developer Platform」の下に、「D1」の「Read」と「Edit」が表示される
7. 「D1」の「Edit」にチェックを入れる。
   - 想定結果: 「D1」の「Edit」にチェックが入っている
8. 「Search for permission groups...」に `AI Gateway` を入力する。
   - 想定結果: 「AI & Machine Learning」の下に、「AI Gateway」の「Read」と「Run」と「Edit」が表示される
9. 「AI Gateway」の「Edit」にチェックを入れる。
   - 想定結果: 「AI Gateway」の「Edit」にチェックが入っている
10. 「Token expiration」に「30 days」を選ぶ。
    - 想定結果: 「30 days」が選ばれている
11. 「Continue to summary」を押す。
    - 想定結果: 「Permission policies」に「D1: Edit」と「AI Gateway: Edit」だけが表示される
12. 「Create Token」を押す。
    - 想定結果: 「uchino-dx-terraform API token was successfully created」と、API トークンが表示される
13. 環境変数に、手順 12 の API トークンを設定する。開発環境で設定済みなら、同じトークンを本番環境でも使える。

    ```sh
    export CLOUDFLARE_API_TOKEN={{API トークン}}
    ```

    - 想定結果: 何も表示されない
14. Terraform の反映を実行する。`{{アカウント ID}}` は、前の節の手順 10 と同じアカウントの ID に置き換える。

    ```sh
    terraform -chdir=infra/environments/dev apply -var account_id={{アカウント ID}}
    ```

    - 想定結果: 反映の計画が表示される
15. 反映の計画を確かめる。
    - 想定結果: 「Plan: 2 to add, 0 to change, 0 to destroy.」と表示される
16. 承認の入力欄に `yes` を入力する。
    - 想定結果: 「Apply complete!」と、D1 の ID が表示される
17. `backend/wrangler.jsonc` をエディタで開く。
    - 想定結果: `backend/wrangler.jsonc` の内容が表示される
18. `env.dev.d1_databases` の `database_id` の値を、手順 16 に表示された D1 の ID に書き換えて、ファイルを保存する。
    - 想定結果: `env.dev.d1_databases` の `database_id` が、手順 16 に表示された D1 の ID になっている

## D1 へのマイグレーションの適用と診断マスターの投入

以下は開発環境の場合。本番環境は `dev` を `prod` に読み替える。D1 の ID を書き終えていること。前の節の手順 13 で、環境変数 `CLOUDFLARE_API_TOKEN` を設定済みであること。

`{{診断マスターのファイルの場所}}` は、診断マスターのファイルの絶対パスか、リポジトリのルートからの相対パスに置き換える。診断マスターのファイルだけを確かめるときは、次のコマンドを実行する。成功すると「診断マスターのバリデーションに成功しました」と表示される。

```sh
npm run seed:validate --prefix backend -- --master-seed-file "{{診断マスターのファイルの場所}}"
```

1. 環境変数に、アカウントの ID を設定する。`{{アカウント ID}}` は、前の節の手順 14 と同じアカウントの ID に置き換える。

   ```sh
   export CLOUDFLARE_ACCOUNT_ID={{アカウント ID}}
   ```

   - 想定結果: 何も表示されない
2. D1 にマイグレーションを適用するコマンドを実行する。

   ```sh
   npx --prefix backend wrangler d1 migrations apply DB --remote --env dev --config backend/wrangler.jsonc
   ```

   - 想定結果: 「Migrations to be applied:」と、適用する移行の表が表示される
3. 適用する移行を確かめる。
   - 想定結果: 表に `0000_create_master_tables.sql` と `0001_remove_business_form_defaults.sql` が表示されている
4. 「About to apply 2 migration(s)」の確認に、`y` を入力して Enter キーを押す。
   - 想定結果: `0000_create_master_tables.sql` と `0001_remove_business_form_defaults.sql` の行に ✅ が表示され、エラーなく終わる
5. D1 に投入する診断マスターの差分を確認する。

   ```sh
   make check-master-seed ENVIRONMENT=dev MASTER_SEED_FILE="{{診断マスターのファイルの場所}}"
   ```

   - 想定結果: 「診断マスターの差分を確認しました。書き込んでいません」と、テーブルごとの件数が表示され、最後に「追加後の診断マスターは、バリデーションに通ります」と表示される
6. 手順 5 の件数を確かめる。
   - 想定結果: すべてのテーブルで `conflicting` が 0 になっていて、「主キーが同じで中身が違う行があります。書き込みません」は表示されていない
   - `conflicting` が 0 でないテーブルがあるときは、手順 7 に進まず、作業を止める
7. 診断マスターの差分を D1 に投入する。

   ```sh
   make apply-master-seed ENVIRONMENT=dev MASTER_SEED_FILE="{{診断マスターのファイルの場所}}"
   ```

   - 想定結果: 「続けるには dev と入力する」と表示される
8. `dev` を入力する。
   - 想定結果: 最後に「診断マスターの差分を投入しました」と、投入した行の件数 `insertCount` が表示される
9. 診断マスターが入ったことを確かめる。

   ```sh
   make check-d1-master-count ENVIRONMENT=dev
   ```

   - 想定結果: 結果の件数が 1 以上になっている

## デプロイ用の API トークンの作成と GitHub への登録

以下は開発環境の場合。本番環境は `dev` を `prod` に読み替える。環境ごとに別のトークンを作る。この節で設定する環境変数 `CLOUDFLARE_API_TOKEN` は、前の節までの値を置き換える。

1. Cloudflare のダッシュボードで、「User settings」の「API credentials」の「API tokens」を開く。
   - 想定結果: 「API tokens」の画面が開く
2. 「Create token」を押す。
   - 想定結果: 「Create token」の画面が開く
3. 「Token name」に `uchino-dx-deploy-dev` を入力する。
   - 想定結果: 「Token name」が `uchino-dx-deploy-dev` になっている
4. 「Policies」の「Start from scratch」を押す。
   - 想定結果: 「Start with an Account policy」「Start with a Zone policy」「Start with a User policy」が表示される
5. 「Start with an Account policy」を選ぶ。
   - 想定結果: 「Edit Account policy」が表示される
6. 「Include」の対象に、デプロイするアカウントを選ぶ。
   - 想定結果: 選んだアカウントだけが対象になっている
7. 「Search for permission groups...」に `Workers Scripts` を入力する。
   - 想定結果: 「Workers Scripts」の「Read」と「Edit」が表示される
8. 「Workers Scripts」の「Edit」にチェックを入れる。
   - 想定結果: 「Workers Scripts」の「Edit」にチェックが入っている
9. 「Search for permission groups...」に `D1` を入力する。
   - 想定結果: 「Developer Platform」の下に、「D1」の「Read」と「Edit」が表示される
10. 「D1」の「Edit」にチェックを入れる。
    - 想定結果: 「D1」の「Edit」にチェックが入っている
11. 「Token expiration」に「90 days」を選ぶ。
    - 想定結果: 「90 days」が選ばれている
12. 「Continue to summary」を押す。
    - 想定結果: 「Permission policies」に「Workers Scripts: Edit」と「D1: Edit」だけが表示される
13. 「Create Token」を押す。
    - 想定結果: 「uchino-dx-deploy-dev API token was successfully created」と、API トークンが表示される
14. 環境変数に、手順 13 の API トークンを設定する。

    ```sh
    export CLOUDFLARE_API_TOKEN={{API トークン}}
    ```

    - 想定結果: 何も表示されない
15. 環境変数に、アカウントの ID を設定する。`{{アカウント ID}}` は、「Terraform の状態ファイルの準備」の節の手順 10 と同じアカウントの ID に置き換える。

    ```sh
    export CLOUDFLARE_ACCOUNT_ID={{アカウント ID}}
    ```

    - 想定結果: 何も表示されない
16. GitHub のリポジトリで、「Settings」の「Environments」を開く。
    - 想定結果: 「Environments」の画面が開く
17. 「New environment」を押す。
    - 想定結果: 環境の名前を入力する画面が開く
18. 環境の名前に `dev` を入力する。
    - 想定結果: 環境の名前が `dev` になっている
19. 「Configure environment」を押す。
    - 想定結果: `dev` の環境の設定画面が開く
20. 「Environment secrets」の「Add environment secret」を押す。
    - 想定結果: シークレットの名前と値を入力する画面が開く
21. 「Name」に `CLOUDFLARE_DEPLOY_API_TOKEN` を入力する。
    - 想定結果: 「Name」が `CLOUDFLARE_DEPLOY_API_TOKEN` になっている
22. 「Secret」に、手順 13 の API トークンを入力する。
    - 想定結果: 「Secret」に値が入力されている
23. 「Add secret」を押す。
    - 想定結果: 「Environment secrets」に `CLOUDFLARE_DEPLOY_API_TOKEN` が表示される
24. 「Add environment secret」を押す。
    - 想定結果: シークレットの名前と値を入力する画面が開く
25. 「Name」に `CLOUDFLARE_ACCOUNT_ID` を入力する。
    - 想定結果: 「Name」が `CLOUDFLARE_ACCOUNT_ID` になっている
26. 「Secret」に、手順 15 のアカウントの ID を入力する。
    - 想定結果: 「Secret」に値が入力されている
27. 「Add secret」を押す。
    - 想定結果: 「Environment secrets」に `CLOUDFLARE_DEPLOY_API_TOKEN` と `CLOUDFLARE_ACCOUNT_ID` が表示される

## AI Gateway のトークンの作成

以下は開発環境の場合。本番環境は `dev` を `prod` に読み替える。環境ごとに別のトークンを作る。

1. Cloudflare のダッシュボードで、「User settings」の「API credentials」の「API tokens」を開く。
   - 想定結果: 「API tokens」の画面が開く
2. 「Create token」を押す。
   - 想定結果: 「Create token」の画面が開く
3. 「Token name」に `uchino-dx-ai-gateway-dev` を入力する。
   - 想定結果: 「Token name」が `uchino-dx-ai-gateway-dev` になっている
4. 「Policies」の「Start from scratch」を押す。
   - 想定結果: 「Start with an Account policy」「Start with a Zone policy」「Start with a User policy」が表示される
5. 「Start with an Account policy」を選ぶ。
   - 想定結果: 「Edit Account policy」が表示される
6. 「Search for permission groups...」に `AI Gateway` を入力する。
   - 想定結果: 「AI & Machine Learning」の下に、「AI Gateway」の「Read」と「Run」と「Edit」が表示される
7. 「AI Gateway」の「Run」にチェックを入れる。
   - 想定結果: 「AI Gateway」の「Run」にチェックが入っている
8. 「Token expiration」に「90 days」を選ぶ。
   - 想定結果: 「90 days」が選ばれている
9. 「Continue to summary」を押す。
   - 想定結果: 「Permission policies」に「AI Gateway: Run」だけが表示される
10. 「Create Token」を押す。
    - 想定結果: 「uchino-dx-ai-gateway-dev API token was successfully created」と、API トークンが表示される。このトークンを、「Worker のシークレットの登録」の節の手順 7 で入力する

## Worker のシークレットの登録

以下は開発環境の場合。本番環境は `dev` を `prod` に読み替える。「デプロイ用の API トークンの作成と GitHub への登録」の節の手順 14 と 15 の環境変数を、同じターミナルで設定済みであること。最初のデプロイより前に行う。

1. 接続元のハッシュの鍵を、ランダムな値で登録する。

   ```sh
   openssl rand -base64 32 | npx --prefix backend wrangler secret put IP_HASH_KEY --env dev --config backend/wrangler.jsonc
   ```

   - 想定結果: 「Creating new Worker "uchino-dx-dev"...」と「Success! Uploaded secret IP_HASH_KEY」と表示される。Worker がすでにあるときは、「Success! Uploaded secret IP_HASH_KEY」だけが表示される
2. Claude API のキーを登録するコマンドを実行する。

   ```sh
   npx --prefix backend wrangler secret put ANTHROPIC_API_KEY --env dev --config backend/wrangler.jsonc
   ```

   - 想定結果: 「Enter a secret value:」と表示される
3. Claude API のキー `{{Claude API のキー}}` を入力する。
   - 想定結果: 「Success! Uploaded secret ANTHROPIC_API_KEY」と表示される
4. AI Gateway の URL を登録するコマンドを実行する。

   ```sh
   npx --prefix backend wrangler secret put AI_GATEWAY_BASE_URL --env dev --config backend/wrangler.jsonc
   ```

   - 想定結果: 「Enter a secret value:」と表示される
5. AI Gateway の URL `https://gateway.ai.cloudflare.com/v1/{{アカウント ID}}/uchino-dx-dev/anthropic` を入力する。`{{アカウント ID}}` は、「デプロイ用の API トークンの作成と GitHub への登録」の節の手順 15 と同じアカウントの ID に置き換える。
   - 想定結果: 「Success! Uploaded secret AI_GATEWAY_BASE_URL」と表示される
6. AI Gateway のトークンを登録するコマンドを実行する。

   ```sh
   npx --prefix backend wrangler secret put AI_GATEWAY_TOKEN --env dev --config backend/wrangler.jsonc
   ```

   - 想定結果: 「Enter a secret value:」と表示される
7. 「AI Gateway のトークンの作成」の節の手順 10 の API トークンを入力する。
   - 想定結果: 「Success! Uploaded secret AI_GATEWAY_TOKEN」と表示される
8. 登録したシークレットの名前を確かめる。

   ```sh
   npx --prefix backend wrangler secret list --env dev --config backend/wrangler.jsonc
   ```

   - 想定結果: `ANTHROPIC_API_KEY`、`AI_GATEWAY_BASE_URL`、`AI_GATEWAY_TOKEN`、`IP_HASH_KEY` の 4 つの名前が表示される

## GitHub Pages の有効化

リポジトリで 1 回だけ行う。開発環境の手順で行い、本番環境では行わない。デプロイのワークフローが、テストケースカタログを GitHub Pages に公開するために必要である。

1. GitHub のリポジトリで、「Settings」の「Pages」を開く。
   - 想定結果: 「GitHub Pages」の画面が開く
2. 「Build and deployment」の「Source」で、「GitHub Actions」を選ぶ。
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

1. GitHub のリポジトリで、「Settings」の「Environments」を開く。
   - 想定結果: 「Environments」の画面が開く
2. `dev` を押す。
   - 想定結果: `dev` の環境の設定画面が開く
3. 「Environment variables」の「Add environment variable」を押す。
   - 想定結果: 変数の名前と値を入力する画面が開く
4. 「Name」に `DEV_BASE_URL` を入力する。
   - 想定結果: 「Name」が `DEV_BASE_URL` になっている
5. 「Value」に `{{開発環境の Worker の公開 URL}}` を入力する。
   - 想定結果: 「Value」に値が入力されている
6. 「Add variable」を押す。
   - 想定結果: 「Environment variables」に `DEV_BASE_URL` が表示される
7. 開発環境へのデプロイのワークフローを実行する。

   ```sh
   make deploy-dev
   ```

   - 想定結果: 「Created workflow_dispatch event for deploy-dev.yml at main」と表示される
8. GitHub のリポジトリで、「Actions」の「Deploy Dev」を開く。
   - 想定結果: 「Deploy Dev」のワークフローの実行の一覧が開く
9. 手順 7 の実行を開く。
   - 想定結果: 「CI」「Deploy」「Scenario Tests (dev)」「Publish Test Case Catalog to GitHub Pages」のジョブが成功している
10. ブラウザーで `https://kenyamaneko.github.io/uchino-dx/` を開く。
    - 想定結果: テストケースカタログが開く

## 本番環境への最初のデプロイ

「D1 へのマイグレーションの適用と診断マスターの投入」の節と、「デプロイ用の API トークンの作成と GitHub への登録」「AI Gateway のトークンの作成」「Worker のシークレットの登録」の節を、`dev` を `prod` に読み替えて終えていること。最初のバージョンタグだけは、手動で打つ。

1. main のコミットに、最初のバージョンタグ `v0.1.0` を付ける。`{{main のコミット}}` は、dev で検証したコミットの SHA に置き換える。

   ```sh
   git tag v0.1.0 {{main のコミット}}
   ```

   - 想定結果: 何も表示されない
2. 最初のバージョンタグを、リモートに送る。

   ```sh
   git push origin v0.1.0
   ```

   - 想定結果: 「[new tag]」と表示される
3. 最初のリリースを実行する。`{{バージョンアップの種類}}` は、次のとおり選んで置き換える。迷ったときは、小さいほうを選ぶ。
   - 機能が増えていないとき: `patch`
   - 見える機能の追加や改善があり、体験を一新するほどではないとき: `minor`
   - ユーザー体験が大きく変わる規模の機能追加があるとき: `major`

   ```sh
   make release BUMP_KIND={{バージョンアップの種類}}
   ```

   - 想定結果: 「続けるには prod と入力する」と表示される
4. `prod` を入力する。
   - 想定結果: 「Created workflow_dispatch event for release.yml at main」と表示される
5. GitHub のリポジトリで、「Actions」の「Release」の実行を開く。
   - 想定結果: 「Create version tag」と「Deploy to prod」のジョブが成功している

## AI Gateway のトークンの発行し直し

AI Gateway のトークンの有効期限は 90 日である。期限が切れると AI の呼び出しが失敗し、アラートを置かないため気づけない。そのため、「AI Gateway のトークンの作成」の節の手順 10 を行った日から 90 日が過ぎる前に、環境ごとに、トークンを作り直して Worker のシークレットを置き換える。

以下は開発環境の場合。本番環境は `dev` を `prod` に読み替える。

- 前提: 「デプロイ用の API トークンの作成と GitHub への登録」の節の手順 14 と 15 の環境変数を、同じターミナルで設定済みであること。本番環境では、本番環境のトークンで設定する

1. Cloudflare のダッシュボードで、「User settings」の「API credentials」の「API tokens」を開く。
   - 想定結果: 「API tokens」の画面が開く
2. 「Create token」を押す。
   - 想定結果: 「Create token」の画面が開く
3. 「Token name」に `uchino-dx-ai-gateway-dev` を入力する。
   - 想定結果: 「Token name」が `uchino-dx-ai-gateway-dev` になっている
4. 「Policies」の「Start from scratch」を押す。
   - 想定結果: 「Start with an Account policy」「Start with a Zone policy」「Start with a User policy」が表示される
5. 「Start with an Account policy」を選ぶ。
   - 想定結果: 「Edit Account policy」が表示される
6. 「Search for permission groups...」に `AI Gateway` を入力する。
   - 想定結果: 「AI & Machine Learning」の下に、「AI Gateway」の「Read」と「Run」と「Edit」が表示される
7. 「AI Gateway」の「Run」にチェックを入れる。
   - 想定結果: 「AI Gateway」の「Run」にチェックが入っている
8. 「Token expiration」に「90 days」を選ぶ。
   - 想定結果: 「90 days」が選ばれている
9. 「Continue to summary」を押す。
   - 想定結果: 「Permission policies」に「AI Gateway: Run」だけが表示される
10. 「Create Token」を押す。
    - 想定結果: 「uchino-dx-ai-gateway-dev API token was successfully created」と、新しい API トークンが表示される
11. AI Gateway のトークンを登録するコマンドを実行する。

    ```sh
    npx --prefix backend wrangler secret put AI_GATEWAY_TOKEN --env dev --config backend/wrangler.jsonc
    ```

    - 想定結果: 「Enter a secret value:」と表示される
12. 手順 10 の新しい API トークンを入力する。
    - 想定結果: 「Success! Uploaded secret AI_GATEWAY_TOKEN」と表示される

## 本番環境の D1 の復元

本番環境の D1 を、誤った書き込みや削除の前の時点に戻す。

- 復元は、データベースを上書きする。復元した後の書き込みは失われる
- 復元を取り消すときは、手順 6 に表示される、復元する直前の時点のブックマークを控え、「本番環境の D1 の復元の取り消し」の節の手順を行う
- 7 日を過ぎた時点には戻せない。診断マスターだけを入れ直すときは、「D1 へのマイグレーションの適用と診断マスターの投入」の節の手順 5 から 9 を、`dev` を `prod` に読み替えて行う
- 前提: 「デプロイ用の API トークンの作成と GitHub への登録」の節の手順 14 と 15 の環境変数を、本番環境のトークンで設定済みであること

1. 誤った書き込みや削除を行った操作の開始時刻を確かめる。診断マスターの投入などを手で実行したときは、そのコマンドを実行した時刻を見る。デプロイのワークフローによるマイグレーションの適用のときは、GitHub のリポジトリの「Actions」で該当の実行を開き、実行の日時を見る。
   - 想定結果: 操作の開始時刻が分かる
2. 戻したい時点を決める。`{{戻す時点}}` は、手順 1 の開始時刻の直前の時刻を、UTC の RFC 3339 形式 (例: `2026-12-12T03:00:00Z`) で書く。
   - 想定結果: 7 日以内の時刻が決まっている
3. 戻したい時点のブックマークを確かめる。

   ```sh
   make check-d1-bookmark ENVIRONMENT=prod TIMESTAMP={{戻す時点}}
   ```

   - 想定結果: 指定した時点のブックマークが表示される
4. 本番環境の D1 を、その時点に復元する。

   ```sh
   make restore-d1 ENVIRONMENT=prod TIMESTAMP={{戻す時点}}
   ```

   - 想定結果: 「続けるには prod と入力する」と表示される
5. `prod` を入力する。
   - 想定結果: 「OK to proceed (y/N)」と表示される
6. `y` を入力して Enter キーを押す。
   - 想定結果: エラーなく終わり、復元の直前の時点を示すブックマークが表示される
7. 診断マスターが戻ったことを確かめる。

   ```sh
   make check-d1-master-count ENVIRONMENT=prod
   ```

   - 想定結果: 結果の件数が 1 以上になっている

## 本番環境の D1 の復元の取り消し

「本番環境の D1 の復元」の節の復元を取り消し、復元する直前の状態に戻す。

- 取り消しは、データベースを上書きする。復元してから取り消すまでの間の書き込みは失われる
- 前提: 「本番環境の D1 の復元」の節の手順 6 で表示された、復元の直前の時点を示すブックマークを控えていること
- 前提: 「デプロイ用の API トークンの作成と GitHub への登録」の節の手順 14 と 15 の環境変数を、本番環境のトークンで設定済みであること

1. 本番環境の D1 を、控えたブックマークの時点に復元する。`{{ブックマーク}}` は、「本番環境の D1 の復元」の節の手順 6 に表示されたブックマークを書く。

   ```sh
   make restore-d1 ENVIRONMENT=prod BOOKMARK={{ブックマーク}}
   ```

   - 想定結果: 「続けるには prod と入力する」と表示される
2. `prod` を入力する。
   - 想定結果: 「OK to proceed (y/N)」と表示される
3. `y` を入力して Enter キーを押す。
   - 想定結果: エラーなく終わり、取り消しの直前の時点を示すブックマークが表示される
