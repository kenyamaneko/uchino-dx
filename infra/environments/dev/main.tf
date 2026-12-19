terraform {
  required_version = ">= 1.6"
  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.0"
    }
  }
}

provider "cloudflare" {}

module "cloudflare_backend" {
  source = "../../modules/cloudflare-backend"

  account_id    = var.account_id
  database_name = "uchino-dx-dev"
  ai_gateway_id = "uchino-dx-dev"
}

output "d1_database_id" {
  description = "wrangler.jsonc の dev 環境の database_id に書く D1 データベースの ID"
  value       = module.cloudflare_backend.d1_database_id
}
