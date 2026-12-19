resource "cloudflare_d1_database" "master" {
  account_id = var.account_id
  name       = var.database_name

  # 診断マスターを Terraform の削除や作り直しで失わないため、環境の違いを名前だけにして、dev にも同じ保護をかける。
  lifecycle {
    prevent_destroy = true
  }
}

resource "cloudflare_ai_gateway" "claude" {
  account_id = var.account_id
  id         = var.ai_gateway_id

  # AI の入力と出力のログを残すため、保持が最長7日（アカウントの仕様）でも有効にする。
  collect_logs = true

  # アプリが AI Gateway のトークンを付けて呼び出すため、認証を有効にする。
  authentication = true

  cache_ttl                  = 0
  cache_invalidate_on_update = false
  rate_limiting_interval     = 0
  rate_limiting_limit        = 0
}
