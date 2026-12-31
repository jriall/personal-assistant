# Asks the API to write the morning briefing before anyone is up. Without this,
# the first visit of the day writes it, and waits several seconds for it.

# The API accepts only this account, and it can do nothing else.
resource "google_service_account" "morning_briefing_scheduler" {
  count        = var.morning_briefing_enabled ? 1 : 0
  account_id   = "morning-briefing-scheduler"
  display_name = "Cloud Scheduler: write the morning briefing"
}

# If it fails, the first visit is the retry.
resource "google_cloud_scheduler_job" "morning_briefing" {
  count  = var.morning_briefing_enabled ? 1 : 0
  name   = "personal-assistant-morning-briefing"
  region = local.region
  # The API writes none before 05:00, so this leaves room for clocks that differ.
  schedule  = "1 5 * * *"
  time_zone = "Europe/London"
  # Longer than the API's own limit of 30 seconds, with time for it to start.
  attempt_deadline = "60s"

  http_target {
    http_method = "POST"
    uri         = "${local.api_url}/morning-briefing/runs"

    oidc_token {
      service_account_email = google_service_account.morning_briefing_scheduler[0].email
      # The API builds the same value from PUBLIC_API_URL.
      audience = "${local.public_api_url}/morning-briefing/runs"
    }
  }

  # The endpoint does not exist until the API has the account's address.
  depends_on = [
    google_project_service.enabled,
    google_cloud_run_v2_service.api,
  ]
}
