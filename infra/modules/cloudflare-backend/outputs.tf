output "d1_database_id" {
  description = "wrangler.jsonc の同じ環境の database_id に書く D1 データベースの ID"
  value       = cloudflare_d1_database.master.id
}
