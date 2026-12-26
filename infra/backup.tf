# Backs up the database to Cloud Storage every 6 hours. Uses only standard
# PostgreSQL tools, so it does not depend on where the database is hosted.

# Kept apart from the runtime accounts, because the deployer can act as those,
# and GitHub must not be able to read or delete backups.
resource "google_service_account" "backup" {
  account_id   = "backup-runtime"
  display_name = "Cloud Run: backup"
}

resource "google_storage_bucket" "backups" {
  name                        = "${local.project}-backups"
  location                    = local.region
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"

  # Deleted and overwritten backups can be recovered for another 30 days.
  soft_delete_policy {
    retention_duration_seconds = 30 * 24 * 60 * 60
  }

  lifecycle_rule {
    condition {
      age = 90
    }
    action {
      type = "Delete"
    }
  }

  lifecycle {
    prevent_destroy = true
  }
}

resource "google_storage_bucket_iam_member" "backup" {
  bucket = google_storage_bucket.backups.name
  role   = "roles/storage.objectUser"
  member = google_service_account.backup.member
}

resource "google_secret_manager_secret_iam_member" "backup" {
  secret_id = google_secret_manager_secret.app["database-url"].id
  role      = "roles/secretmanager.secretAccessor"
  member    = google_service_account.backup.member
}

resource "google_cloud_run_v2_job" "backup" {
  name     = "personal-assistant-backup"
  location = local.region

  template {
    template {
      service_account = google_service_account.backup.email
      timeout         = "300s"
      # A retry after lost data would compare with the smaller backup and pass.
      max_retries = 0

      containers {
        # Must not be older than the database's own major version.
        image   = "docker.io/library/postgres:18-alpine"
        command = ["sh", "-c", file("${path.module}/backup.sh")]

        resources {
          limits = { cpu = "1000m", memory = "512Mi" }
        }

        env {
          name  = "BACKUP_DIR"
          value = "/backups"
        }
        env {
          name  = "PGSSLROOTCERT"
          value = "system" # Check the database's certificate.
        }
        env {
          name = "DATABASE_URL"
          value_source {
            secret_key_ref {
              secret  = google_secret_manager_secret.app["database-url"].secret_id
              version = "latest"
            }
          }
        }

        volume_mounts {
          name       = "backups"
          mount_path = "/backups"
        }
      }

      volumes {
        name = "backups"
        gcs {
          bucket = google_storage_bucket.backups.name
        }
      }
    }
  }

  lifecycle {
    ignore_changes = [client, client_version]
  }

  depends_on = [
    google_secret_manager_secret_iam_member.backup,
    google_storage_bucket_iam_member.backup,
  ]
}

resource "google_service_account" "backup_scheduler" {
  account_id   = "backup-scheduler"
  display_name = "Cloud Scheduler: start backups"
}

resource "google_cloud_run_v2_job_iam_member" "backup_scheduler" {
  name     = google_cloud_run_v2_job.backup.name
  location = local.region
  role     = "roles/run.invoker"
  member   = google_service_account.backup_scheduler.member
}

resource "google_cloud_scheduler_job" "backup" {
  name      = "personal-assistant-backup"
  region    = local.region
  schedule  = "0 3,9,15,21 * * *"
  time_zone = "Etc/UTC" # Keeps the runs 6 hours apart when the clocks change.

  http_target {
    http_method = "POST"
    uri         = "https://run.googleapis.com/v2/${google_cloud_run_v2_job.backup.id}:run"

    oauth_token {
      service_account_email = google_service_account.backup_scheduler.email
    }
  }

  depends_on = [
    google_project_service.enabled,
    google_cloud_run_v2_job_iam_member.backup_scheduler,
  ]
}
