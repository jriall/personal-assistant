# Asks the API every hour to look for the covers of books that have none. Each run
# does a few books, so the first ones take a couple of days.

# The API accepts only this account, and it can do nothing else.
resource "google_service_account" "book_cover_scheduler" {
  account_id   = "book-cover-scheduler"
  display_name = "Cloud Scheduler: find book covers"
}

# If one fails, the next is the retry.
resource "google_cloud_scheduler_job" "book_covers" {
  name   = "personal-assistant-book-covers"
  region = local.region
  # Just after the notification checks, which have already woken the database.
  schedule  = "4 * * * *"
  time_zone = "Etc/UTC"
  # Longer than the API's own limit of 30 seconds, with time for it to start.
  attempt_deadline = "60s"

  http_target {
    http_method = "POST"
    uri         = local.book_covers_url

    oidc_token {
      service_account_email = google_service_account.book_cover_scheduler.email
      # The API builds the same value from PUBLIC_API_URL.
      audience = "${local.public_api_url}/book-covers/runs"
    }
  }

  # The endpoint does not exist until the API has the account's address.
  depends_on = [
    google_project_service.enabled,
    google_cloud_run_v2_service.api,
  ]
}
