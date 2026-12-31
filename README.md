# uchino-dx

## 概要

中小企業の「で、結局うちのDXは何をすればいいんですか？」に答えるための IT 投資診断アプリ。事業の内容や強みを元に、投資すべき対象を分析して表示する。

## 技術スタック

| レイヤー | 技術 |
|---|---|
| フロントエンド | TypeScript, React |
| バックエンド | TypeScript, Hono |
| バリデーション | Zod |
| データベース | Cloudflare D1, Drizzle ORM, Cloudflare Durable Objects |
| AI | Claude API, Cloudflare AI Gateway |
| インフラ | Cloudflare Workers, Cloudflare |
| IaC | Terraform |
| CI/CD | GitHub Actions |
| テスト | Vitest, Testing Library, MSW, Playwright |
| 静的解析 | Biome |
| 開発ツール | Vite |

## テストケースカタログ

[テスト名から自動生成した、テスト済みの振る舞いの一覧](https://kenyamaneko.github.io/uchino-dx/)
