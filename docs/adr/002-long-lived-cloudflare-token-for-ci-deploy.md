# ADR-002: CI のデプロイに、環境ごとに分けた長期の Cloudflare API トークンを使う

## ステータス

Accepted

## 結論

Cloudflare は ID 連携に対応しないため、GitHub Actions のデプロイには、環境ごとに分けた長期の API トークンを使う。

## 背景・課題

- デプロイのワークフローは、D1 のマイグレーションの適用と Worker のデプロイで Cloudflare の API を呼ぶため、Cloudflare に認証する資格情報が要る。
- Cloudflare は、GitHub Actions からの短命トークンによる認証 (ID 連携) に対応していない。
- Cloudflare のアカウントは、開発環境と本番環境で1つにしている ([ADR-001](001-single-cloudflare-account.md))。環境はアカウントで分けられないため、環境ごとにトークンを別に発行し、GitHub の環境 (dev・prod) のシークレットに置く。
- 長期のトークンには有効期限がある。期限は90日で、期限の前に発行し直して、環境のシークレットを置き換える。
