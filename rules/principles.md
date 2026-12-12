> NOTE: このファイルは原則として人間が運用する。例外的に許可があった場合のみClaude Codeが修正しても良い。

# uchino-dx 固有ルール

## [uchino-dx] ブランチ戦略とデプロイ

- ブランチ戦略は keyandnotes-rules の GitHub Flow に従う
- デプロイ戦略は keyandnotes-rules の Merge → Dev, Tag → Prod に従う

## [uchino-dx] バージョニング

- バージョン番号は Git タグ `vX.Y.Z` で示す。タグはリリースのワークフローが打つ
- 上げ方は keyandnotes-rules のバージョニングとCI方針「直接のユーザーがいる場合」に従う。

## [uchino-dx] ブランチ保護 (GitHub Rulesets)

- main へのマージに必要なステータスチェック: Lint、Test

## [uchino-dx] コスト方針

- 月の予算の上限は、Cloudflare は 0 円、Claude API は 100 ドルにする
- 非稼働時のコスト発生は許容しない

## [uchino-dx] 監視

- 無料枠の方針を優先し、アラートと予算アラートの通知は置かない
- 要求の失敗、ERROR ログ、D1 の使用量、Cloudflare と Claude API の費用は、Cloudflare と Claude API の管理画面で手動で確認する
- Workers のログ (Workers Logs) は、dev・prod とも有効にし、ERROR ログを Cloudflare の画面で確認できるようにする

## [uchino-dx] ポート番号

- ポート番号の範囲: 25000–25099

## [uchino-dx] 画面の大きさ

- 最も多く使われると想定する画面の大きさ: パソコンの画面幅 (1280px 前後)。スマートフォンは、崩れない範囲で対応する

## [uchino-dx] データファイルのバリデーション

診断マスターのバリデーションで確かめる項目と基準は @data-validation.md に従う。
