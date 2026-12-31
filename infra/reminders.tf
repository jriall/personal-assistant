# Asks the API every evening to send a push notification of what is left today.
# Applying this starts the reminders.

# The API accepts only this account, and it can do nothing else.
resource "google_service_account" "reminder_scheduler" {
  account_id   = "reminder-scheduler"
  display_name = "Cloud Scheduler: send reminders"
}

resource "google_cloud_scheduler_job" "reminders" {
  name      = "personal-assistant-reminders"
  region    = local.region
  schedule  = "0 21 * * *"
  time_zone = "Europe/London"
  # Longer than the API's own limit of 30 seconds, with time for it to start.
  attempt_deadline = "60s"

  # The next run is a day away. A phone that already has the reminder shows the
  # new one in its place.
  retry_config {
    retry_count          = 2
    min_backoff_duration = "60s"
    max_backoff_duration = "120s"
  }

  http_target {
    http_method = "POST"
    uri         = local.reminders_url

    oidc_token {
      service_account_email = google_service_account.reminder_scheduler.email
      # The API builds the same value from PUBLIC_API_URL.
      audience = "${local.public_api_url}/reminders/runs"
    }
  }

  # The endpoint does not exist until the API has the account's address.
  depends_on = [
    google_project_service.enabled,
    google_cloud_run_v2_service.api,
  ]
}

# Counts the runs that worked, for the alert in monitoring.tf.
resource "google_logging_metric" "reminder_runs" {
  name        = "reminder_runs"
  description = "Runs of the evening reminders that succeeded"
  filter      = <<-EOT
    resource.type="cloud_run_revision"
    resource.labels.service_name="${google_cloud_run_v2_service.api.name}"
    httpRequest.requestMethod="POST"
    httpRequest.requestUrl="${local.reminders_url}"
    httpRequest.status>=200
    httpRequest.status<300
  EOT

  metric_descriptor {
    metric_kind = "DELTA"
    value_type  = "INT64"
  }

  depends_on = [google_project_service.enabled]
}
