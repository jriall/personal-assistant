terraform {
  required_version = "~> 1.17"

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.30"
    }
  }

  # The same bucket as the Google Cloud setup in the folder above, which keeps
  # its own state at the top of it.
  backend "gcs" {
    bucket = "personal-assistant-518815-terraform"
    prefix = "cloudflare"
  }
}

# Reads its token from CLOUDFLARE_API_TOKEN.
provider "cloudflare" {}
