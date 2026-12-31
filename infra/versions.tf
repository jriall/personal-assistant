terraform {
  required_version = "~> 1.17"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 8.12"
    }
    # Only for Firebase, which the main provider does not support.
    google-beta = {
      source  = "hashicorp/google-beta"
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

# Firebase's API must be on in the project that requests count towards, and is
# only on in Firebase's own.
provider "google-beta" {
  project = var.firebase_project_id

  user_project_override = true
  billing_project       = var.firebase_project_id
}
