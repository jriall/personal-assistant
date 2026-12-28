# Searches saved in the Logs Explorer.

locals {
  log_searches = {
    errors = {
      display_name = "Errors"
      filter       = "severity>=ERROR"
    }
    rejected-sign-ins = {
      display_name = "Rejected sign-ins"
      filter       = "jsonPayload.message:\"Sign-in rejected\""
    }
    # Includes the time spent starting a service that had stopped.
    slow-requests = {
      display_name = "Slow requests"
      filter       = "httpRequest.latency>\"1s\""
    }
  }
}

resource "google_logging_saved_query" "search" {
  for_each     = local.log_searches
  name         = each.key
  display_name = each.value.display_name
  parent       = "projects/${local.project}"
  location     = "global"
  visibility   = "SHARED"

  logging_query {
    filter = "resource.type=\"cloud_run_revision\" AND ${each.value.filter}"
  }

  depends_on = [google_project_service.enabled]
}
