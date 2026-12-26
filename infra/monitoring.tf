# Early warnings of traffic that could run up a bill. Limiting instances caps
# compute, but not data transfer. Normal use is far below these limits.

resource "google_monitoring_notification_channel" "owner" {
  display_name = "Owner"
  type         = "email"
  labels       = { email_address = var.owner_email }

  depends_on = [google_project_service.enabled]
}

locals {
  traffic_alerts = {
    requests = {
      display_name = "Over 2,000 requests in an hour"
      metric       = "run.googleapis.com/request_count"
      limit        = 2000
    }
    data-sent = {
      display_name = "Over 500 MB sent in an hour"
      metric       = "run.googleapis.com/container/network/sent_bytes_count"
      limit        = 500 * 1000 * 1000
    }
  }
}

resource "google_monitoring_alert_policy" "traffic" {
  for_each     = local.traffic_alerts
  display_name = each.value.display_name
  combiner     = "OR"

  conditions {
    display_name = each.value.display_name

    condition_threshold {
      filter          = "resource.type = \"cloud_run_revision\" AND metric.type = \"${each.value.metric}\""
      comparison      = "COMPARISON_GT"
      threshold_value = each.value.limit
      duration        = "0s"

      # The total for both services over the last hour.
      aggregations {
        alignment_period     = "3600s"
        per_series_aligner   = "ALIGN_DELTA"
        cross_series_reducer = "REDUCE_SUM"
      }
    }
  }

  documentation {
    mime_type = "text/markdown"
    content   = "If this traffic is not yours, see \"Unexpected traffic or costs\" in the README for how to take the app offline."
  }

  notification_channels = [google_monitoring_notification_channel.owner.id]
}
