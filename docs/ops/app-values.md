# 手順書に入れる値

[keyandnotes-runbooks](https://github.com/kenyamaneko/keyandnotes-runbooks/blob/main/README.md) の手順書の `{{...}}` に入れる、uchino-dx の値。keyandnotes-runbooks は非公開のリポジトリで、読むには閲覧の権限が要る。

`{{環境}}` は `dev` か `prod` に置き換える。開発環境と本番環境で、同じ Cloudflare のアカウントを使う。

## Cloudflare と Terraform

| 手順書の値 | uchino-dx の値 |
|---|---|
| wrangler のフォルダ | `backend` |
| wrangler の設定ファイル | `backend/wrangler.jsonc` |
| Terraform のバージョン | 1.6 以上 |
| Terraform のフォルダ | `infra/environments/{{環境}}` |
| 状態ファイル用のバケット名 | `uchino-dx-tfstate-{{環境}}` |
| D1 のバインディング名 | `DB` |
| D1 の ID | Terraform の出力の `d1_database_id` |

## Cloudflare の API トークン

| 用途 | トークン名 | 権限グループと権限 | 有効期限 | 分け方 |
|---|---|---|---|---|
| 状態ファイル (R2 の API トークン) | `uchino-dx-tfstate-{{環境}}` | R2 の権限は「Object Read & Write」。バケットは `uchino-dx-tfstate-{{環境}}` | 指定しない | 環境ごと |
| Terraform | `uchino-dx-terraform` | 「D1」の「Edit」と「AI Gateway」の「Edit」 | 「30 days」 | 開発環境と本番環境で同じトークンを使える |
| デプロイ | `uchino-dx-deploy-{{環境}}` | 「Workers Scripts」の「Edit」と「D1」の「Edit」 | 「90 days」 | 環境ごと |
| AI Gateway | `uchino-dx-ai-gateway-{{環境}}` | 「AI Gateway」の「Run」 | 「90 days」 | 環境ごと |

## Worker のシークレット

| シークレット名 | 値 |
|---|---|
| `IP_HASH_KEY` | 接続元のハッシュの鍵。乱数の鍵を登録する |
| `ANTHROPIC_API_KEY` | 環境ごとの Claude API のキー |
| `AI_GATEWAY_BASE_URL` | `https://gateway.ai.cloudflare.com/v1/{{アカウント ID}}/uchino-dx-{{環境}}/anthropic` |
| `AI_GATEWAY_TOKEN` | 上の表の AI Gateway の API トークン |

## GitHub の変数とシークレット

| 名前 | 登録する先 | 値 |
|---|---|---|
| `CLOUDFLARE_DEPLOY_API_TOKEN` | `dev` と `prod` の環境のシークレット | 環境ごとのデプロイの API トークン |
| `CLOUDFLARE_ACCOUNT_ID` | `dev` と `prod` の環境のシークレット | アカウントの ID |
| `DEV_BASE_URL` | `dev` の環境の変数 | 開発環境の Worker の公開 URL |

## リリース

| 手順書の値 | uchino-dx の値 |
|---|---|
| 最初のバージョンタグ | `v0.1.0` |
| 本番デプロイのワークフロー名 | 「Release」 |
