# エンドポイントはアカウント ID を含むため、環境変数 AWS_ENDPOINT_URL_S3 で渡す。
terraform {
  backend "s3" {
    bucket = "uchino-dx-tfstate-prod"
    key    = "terraform.tfstate"
    region = "auto"

    skip_credentials_validation = true
    skip_metadata_api_check     = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    skip_s3_checksum            = true
    use_path_style              = true
  }
}
