# Asks the API every hour to check what to notify the owner about. The API
# creates each notification only once, so this can run as often as it likes.

# The API accepts only this account, and it can do nothing else.
resource "google_service_account" "notification_scheduler" {
  account_id   = "notification-scheduler"
  display_name = "Cloud Scheduler: check notifications"
}

# If one fails, the next is the retry.
resource "google_cloud_scheduler_job" "notification_checks" {
  name   = "personal-assistant-notification-checks"
  region = local.region
  # Just after the backup, which has already woken the database, and soon after
  # midnight in any time zone.
  schedule         = "2 * * * *"
  time_zone        = "Etc/UTC"
  attempt_deadline = "30s"

  http_target {
    http_method = "POST"
    uri         = local.notification_checks_url

    oidc_token {
      service_account_email = google_service_account.notification_scheduler.email
      # Otherwise it would be the address above, which the API does not know. The
      # API builds the same value from PUBLIC_API_URL.
      audience = "${local.public_api_url}/notification-checks"
    }
  }

  # The endpoint does not exist until the API has the account's address.
  depends_on = [
    google_project_service.enabled,
    google_cloud_run_v2_service.api,
  ]
}

# Counts the checks that worked, for the alert in monitoring.tf.
resource "google_logging_metric" "notification_checks" {
  name        = "notification_checks"
  description = "Checks for notifications that succeeded"
  filter      = <<-EOT
    resource.type="cloud_run_revision"
    resource.labels.service_name="${google_cloud_run_v2_service.api.name}"
    httpRequest.requestMethod="POST"
    httpRequest.requestUrl="${local.notification_checks_url}"
    httpRequest.status>=200
    httpRequest.status<300
  EOT

  metric_descriptor {
    metric_kind = "DELTA"
    value_type  = "INT64"
  }

  depends_on = [google_project_service.enabled]
}
