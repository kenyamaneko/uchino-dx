variable "account_id" {
  type        = string
  description = "リソースを作る Cloudflare アカウントの ID。環境が同じアカウントを共有するため、リソースの名前は環境ごとに変える"
}

variable "database_name" {
  type        = string
  description = "診断マスターを持つ D1 データベースの名前。wrangler.jsonc の同じ環境の database_name と同じにする"
}

variable "ai_gateway_id" {
  type        = string
  description = "Claude API を呼び出す AI Gateway の ID"
}
