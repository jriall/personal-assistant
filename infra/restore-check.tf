# Restores the latest backup every day, to prove that it works. The database is
# inside the job's own container and disappears with it.

# Can read backups, but not change them or reach the live database.
resource "google_service_account" "restore_check" {
  account_id   = "restore-check-runtime"
  display_name = "Cloud Run: restore check"
}

resource "google_storage_bucket_iam_member" "restore_check" {
  bucket = google_storage_bucket.backups.name
  role   = "roles/storage.objectViewer"
  member = google_service_account.restore_check.member
}

resource "google_cloud_run_v2_job" "restore_check" {
  name     = "personal-assistant-restore-check"
  location = local.region

  template {
    template {
      service_account = google_service_account.restore_check.email
      timeout         = "600s"
      max_retries     = 1

      containers {
        # The same version as the backup job.
        image   = google_cloud_run_v2_job.backup.template[0].template[0].containers[0].image
        command = ["sh", "-c", file("${path.module}/restore-check.sh")]

        # Files are kept in memory, so this must hold the whole database.
        resources {
          limits = { cpu = "1000m", memory = "1Gi" }
        }

        env {
          name  = "BACKUP_DIR"
          value = "/backups"
        }
        env {
          name  = "RESTORE_SCRIPT"
          value = file("${path.module}/restore.sh")
        }

        volume_mounts {
          name       = "backups"
          mount_path = "/backups"
        }
      }

      volumes {
        name = "backups"
        gcs {
          bucket    = google_storage_bucket.backups.name
          read_only = true
        }
      }
    }
  }

  lifecycle {
    ignore_changes = [client, client_version]
  }

  depends_on = [google_storage_bucket_iam_member.restore_check]
}

resource "google_cloud_run_v2_job_iam_member" "restore_check_scheduler" {
  name     = google_cloud_run_v2_job.restore_check.name
  location = local.region
  role     = "roles/run.invoker"
  member   = google_service_account.backup_scheduler.member
}

resource "google_cloud_scheduler_job" "restore_check" {
  name      = "personal-assistant-restore-check"
  region    = local.region
  schedule  = "30 3 * * *" # Between two backups, which are on the hour.
  time_zone = "Etc/UTC"

  http_target {
    http_method = "POST"
    uri         = "https://run.googleapis.com/v2/${google_cloud_run_v2_job.restore_check.id}:run"

    oauth_token {
      service_account_email = google_service_account.backup_scheduler.email
    }
  }

  depends_on = [
    google_project_service.enabled,
    google_cloud_run_v2_job_iam_member.restore_check_scheduler,
  ]
}
