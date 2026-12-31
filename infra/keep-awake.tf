# Cloud Run usually stops a service after 15 minutes without requests, and
# starting both again takes over 10 seconds. This keeps them awake for far less
# than paying for instances that always run. Google may still stop them, so the
# app must not depend on this. The alert for the web app being down does use its
# results, and also notices if the job itself stops.
resource "google_cloud_scheduler_job" "keep_awake" {
  name             = "personal-assistant-keep-awake"
  region           = local.region
  schedule         = "*/10 * * * *"
  time_zone        = "Etc/UTC"
  attempt_deadline = "30s"

  http_target {
    http_method = "GET"
    # Goes through Cloudflare, like visitors, so that the alert also notices when
    # the app's own address stops working. The web app forwards this to the API, so
    # it reaches both. It does not use
    # the database, because waking that would use up most of Neon's free hours.
    uri = "${local.web_url}/api/health/live"
  }

  depends_on = [google_project_service.enabled]
}

# Counts the requests above that worked, for the alert in monitoring.tf. Cloud
# Scheduler has no metrics of its own, and Cloud Run's also count visitors, and
# leave out requests that never reach the app.
resource "google_logging_metric" "web_checks" {
  name        = "web_checks"
  description = "Scheduled requests through the web app that succeeded"
  filter      = <<-EOT
    resource.type="cloud_scheduler_job"
    resource.labels.job_id="${google_cloud_scheduler_job.keep_awake.name}"
    httpRequest.status>=200
    httpRequest.status<300
  EOT

  metric_descriptor {
    metric_kind = "DELTA"
    value_type  = "INT64"
  }

  depends_on = [google_project_service.enabled]
}
