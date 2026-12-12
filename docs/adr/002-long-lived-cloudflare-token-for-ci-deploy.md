# ADR-002: CI のデプロイに　Cloudflare API トークンを使う

## ステータス

Accepted

## 結論

GitHub Actions のデプロイには、環境ごとに分けた長期の API トークンを使う。

## 背景・課題

Cloudflare は ID 連携に対応しないため。
