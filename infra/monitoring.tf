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
    content   = "If this traffic is not yours, see \"Unexpected traffic or costs\" in docs/monitoring.md for how to take the app offline."
  }

  notification_channels = [google_monitoring_notification_channel.owner.id]
}

# Signs that something is wrong, such as lost data or missing backups.

locals {
  backup_runs = "run_googleapis_com:job_completed_execution_count{monitored_resource=\"cloud_run_job\", job_name=\"${google_cloud_run_v2_job.backup.name}\"}"

  restore_check_runs = replace(local.backup_runs, google_cloud_run_v2_job.backup.name, google_cloud_run_v2_job.restore_check.name)

  health_alerts = {
    backup-failed = {
      display_name = "A database backup failed, or found missing data or events"
      query        = "sum(increase(${replace(local.backup_runs, "}", ", result=\"failed\"}")}[15m])) > 0"
      advice       = "The job's log says whether the backup failed or there are fewer records than before. See docs/backups.md. If there are more event_mismatches, the backup is fine: see docs/events.md."
    }
    # Also notices backups that never start. Without a run there is no data, so
    # count that as zero.
    backup-missing = {
      display_name = "No database backup for 2 hours"
      query        = "(sum(increase(${replace(local.backup_runs, "}", ", result=\"succeeded\"}")}[2h])) or vector(0)) < 1"
      advice       = "Backups should run every hour. Check the schedule and the job's log. See docs/backups.md."
    }
    restore-check-failed = {
      display_name = "The latest database backup could not be restored"
      query        = "sum(increase(${replace(local.restore_check_runs, "}", ", result=\"failed\"}")}[15m])) > 0"
      advice       = "The job's log says whether the backup is old, damaged or not complete. Until this is fixed, do not rely on recent backups. See \"Testing\" in docs/backups.md."
    }
    # Runs are a day apart, so this allows a little longer. There is no data until
    # the first run, so run the job once soon after applying this, or it sends an
    # email.
    restore-check-missing = {
      display_name = "No database backup was restored for over a day"
      query        = "(sum(increase(${replace(local.restore_check_runs, "}", ", result=\"succeeded\"}")}[25h])) or vector(0)) < 1"
      duration     = "1800s"
      advice       = "A backup should be restored every day, to check that it works. Check the schedule and the job's log. See \"Testing\" in docs/backups.md."
    }
    api-errors = {
      display_name = "Over 4 API errors in 10 minutes"
      query        = "sum(increase(run_googleapis_com:request_count{monitored_resource=\"cloud_run_revision\", service_name=\"${google_cloud_run_v2_service.api.name}\", response_code_class=\"5xx\"}[10m])) > 4"
      advice       = "The database may be unreachable, or a release may be faulty. Check the API's log. See \"Rolling back a release\" in docs/deployment.md."
    }
    # As with backups, a missing check has no data, so count that as zero.
    notifications-missing = {
      display_name = "No check for notifications for 3 hours"
      query        = "(sum(increase(logging_googleapis_com:user_${google_logging_metric.notification_checks.name}{monitored_resource=\"cloud_run_revision\"}[3h])) or vector(0)) < 1"
      advice       = "A birthday today is missed if every check fails until midnight. Check the schedule and the API's log. See \"Notification checks\" in docs/monitoring.md."
    }
    # Alerts on metrics from logs can look back 25 hours at most. That is also how
    # long it is between runs when the clocks go back, so wait another 30 minutes.
    # A new metric has no data, so run the job once soon after applying this, or
    # it sends an email.
    reminders-missing = {
      display_name = "No evening reminders for over a day"
      query        = "(sum(increase(logging_googleapis_com:user_${google_logging_metric.reminder_runs.name}{monitored_resource=\"cloud_run_revision\"}[25h])) or vector(0)) < 1"
      duration     = "1800s"
      advice       = "The reminder of the habits left today did not reach Google. Check the schedule and the API's log. See \"Evening reminders\" in docs/monitoring.md."
    }
    # The scheduled request runs every 10 minutes, so one or two failures are
    # ignored. Three in a row leave none that worked in the last 15 minutes, for
    # 20 minutes. Waiting also gives a new metric time to get its first data,
    # which would otherwise send an email as soon as this is applied.
    web-down = {
      display_name = "The web app has not responded for over 30 minutes"
      query        = "(sum(increase(logging_googleapis_com:user_${google_logging_metric.web_checks.name}{monitored_resource=\"cloud_scheduler_job\"}[15m])) or vector(0)) < 1"
      duration     = "1200s"
      advice       = "Open the web app. If it does not load, a release may be faulty. If it does, the scheduled request may have stopped. If you removed public access, this is expected. See \"When the web app is down\" in docs/monitoring.md."
    }
  }
}

resource "google_monitoring_alert_policy" "health" {
  for_each     = local.health_alerts
  display_name = each.value.display_name
  combiner     = "OR"

  conditions {
    display_name = each.value.display_name

    condition_prometheus_query_language {
      query               = each.value.query
      duration            = try(each.value.duration, "0s")
      evaluation_interval = "60s"
      # Google otherwise refuses an alert whose metric it does not know yet, and a
      # new metric from logs can take minutes to appear.
      disable_metric_validation = contains(["notifications-missing", "reminders-missing", "web-down"], each.key) ? true : null
    }
  }

  documentation {
    mime_type = "text/markdown"
    content   = each.value.advice
  }

  notification_channels = [google_monitoring_notification_channel.owner.id]
}
