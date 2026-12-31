resource "google_project_service" "enabled" {
  for_each = toset([
    "artifactregistry.googleapis.com",
    "billingbudgets.googleapis.com",
    "calendar-json.googleapis.com",
    "cloudresourcemanager.googleapis.com",
    "cloudscheduler.googleapis.com",
    "cloudtrace.googleapis.com",
    # Google needs this in the project of the account that sends push
    # notifications, as well as in the Firebase project.
    "fcm.googleapis.com",
    "iam.googleapis.com",
    "iamcredentials.googleapis.com",
    "logging.googleapis.com",
    "monitoring.googleapis.com",
    "run.googleapis.com",
    "secretmanager.googleapis.com",
    "sts.googleapis.com",
    "telemetry.googleapis.com",
  ])

  service            = each.key
  disable_on_destroy = false
}

# Google gives this account the Editor role when it creates it. Nothing here runs
# as it, so without the role a mistake cannot give a service that much access.
resource "google_project_iam_member_remove" "default_compute_editor" {
  project = local.project
  role    = "roles/editor"
  member  = "serviceAccount:${local.project_number}-compute@developer.gserviceaccount.com"
}

# Sends email alerts. It does not stop spending. Normal use costs about £2,
# so the first alert, at 10%, already means that something is wrong.
resource "google_billing_budget" "monthly" {
  billing_account = var.billing_account
  display_name    = "Personal assistant"

  budget_filter {
    projects = ["projects/${local.project_number}"]
  }

  amount {
    specified_amount {
      currency_code = "GBP"
      units         = "23"
    }
  }

  dynamic "threshold_rules" {
    for_each = [0.1, 0.5, 0.9, 1.0]
    content {
      threshold_percent = threshold_rules.value
    }
  }
}

resource "google_artifact_registry_repository" "app" {
  repository_id = "app"
  format        = "DOCKER"

  cleanup_policies {
    id     = "keep-recent"
    action = "KEEP"
    most_recent_versions {
      keep_count = 3
    }
  }

  cleanup_policies {
    id     = "delete-old"
    action = "DELETE"
    condition {
      tag_state  = "ANY"
      older_than = "7d"
    }
  }
}
