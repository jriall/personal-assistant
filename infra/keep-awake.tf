# Cloud Run usually stops a service after 15 minutes without requests, and
# starting both again takes over 10 seconds. This keeps them awake for far less
# than paying for instances that always run. Google may still stop them.
resource "google_cloud_scheduler_job" "keep_awake" {
  name             = "personal-assistant-keep-awake"
  region           = local.region
  schedule         = "*/10 * * * *"
  time_zone        = "Etc/UTC"
  attempt_deadline = "30s"

  http_target {
    http_method = "GET"
    # The web app forwards this to the API, so it reaches both. It does not use
    # the database, because waking that would use up most of Neon's free hours.
    uri = "${local.web_url}/api/health/live"
  }

  depends_on = [google_project_service.enabled]
}
