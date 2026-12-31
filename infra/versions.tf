terraform {
  required_version = "~> 1.17"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 8.12"
    }
  }

  # Created by hand, because it must exist before Terraform can run.
  backend "gcs" {
    bucket = "personal-assistant-518815-terraform"
  }
}

provider "google" {
  project = local.project
  region  = local.region

  # The budget API rejects personal credentials without a project to bill.
  user_project_override = true
  billing_project       = local.project
}
