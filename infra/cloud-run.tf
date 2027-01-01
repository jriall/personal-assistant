resource "google_service_account" "runtime" {
  for_each     = toset(["api", "web", "migrate"])
  account_id   = "${each.key}-runtime"
  display_name = "Cloud Run: ${each.key}"
}

resource "google_cloud_run_v2_service" "api" {
  name     = "personal-assistant-api"
  location = local.region

  template {
    service_account = google_service_account.runtime["api"].email
    # Long enough to upload a 20 MB attachment, which passes through both services.
    # A limit also stops slow connections keeping an instance billable.
    timeout = "60s"

    scaling {
      max_instance_count = 1
    }

    containers {
      image = local.placeholder_image

      ports {
        container_port = 8080
      }

      resources {
        limits            = { cpu = "1000m", memory = "512Mi" }
        startup_cpu_boost = true
        cpu_idle          = true # Pay for CPU only while handling requests.
      }

      # Makes the API log in Google Cloud's format.
      env {
        name  = "GOOGLE_CLOUD_PROJECT"
        value = local.project
      }
      # Google Cloud Trace. The API signs in as its own service account.
      env {
        name  = "OTEL_EXPORTER_OTLP_ENDPOINT"
        value = "https://telemetry.googleapis.com"
      }
      env {
        name  = "PUBLIC_API_URL"
        value = local.public_api_url
      }
      env {
        name  = "GOOGLE_CLIENT_ID"
        value = var.google_client_id
      }
      env {
        name  = "OWNER_EMAIL"
        value = var.owner_email
      }
      env {
        name  = "IMAGES_BUCKET"
        value = google_storage_bucket.images.name
      }
      env {
        name  = "ATTACHMENTS_BUCKET"
        value = google_storage_bucket.attachments.name
      }
      # Lets Claude connect, once the owner approves it. Without this, the API has
      # neither the MCP server nor its OAuth.
      env {
        name  = "MCP_ENABLED"
        value = "true"
      }

      # Where push notifications are sent. Set only once Firebase has been added.
      env {
        name  = "FIREBASE_PROJECT_ID"
        value = google_firebase_project.push.project
      }

      # The only account that may ask for notifications to be checked. Without this,
      # the API has no endpoint for that.
      env {
        name  = "NOTIFICATION_CHECKS_ACCOUNT"
        value = google_service_account.notification_scheduler.email
      }

      # The same for sending the evening reminders.
      env {
        name  = "REMINDERS_ACCOUNT"
        value = google_service_account.reminder_scheduler.email
      }

      # The same for finding the covers of books.
      env {
        name  = "BOOK_COVERS_ACCOUNT"
        value = google_service_account.book_cover_scheduler.email
      }

      # The same for writing the morning briefing.
      dynamic "env" {
        for_each = google_service_account.morning_briefing_scheduler
        content {
          name  = "MORNING_BRIEFING_ACCOUNT"
          value = env.value.email
        }
      }

      # Lets Claude suggest areas for new tasks. It needs the key below.
      dynamic "env" {
        for_each = var.area_suggestions_enabled ? ["true"] : []
        content {
          name  = "AREA_SUGGESTIONS_ENABLED"
          value = env.value
        }
      }

      dynamic "env" {
        for_each = var.sentry_dsn == "" ? [] : [var.sentry_dsn]
        content {
          name  = "SENTRY_DSN"
          value = env.value
        }
      }

      # The API can read these calendars only because each has been shared with its
      # service account. No role here gives access to any calendar.
      dynamic "env" {
        for_each = length(var.calendar_ids) == 0 ? [] : [join(",", var.calendar_ids)]
        content {
          name  = "CALENDAR_IDS"
          value = env.value
        }
      }

      dynamic "env" {
        for_each = merge(
          {
            DATABASE_URL         = "database-url"
            GOOGLE_CLIENT_SECRET = "google-client-secret"
          },
          var.morning_briefing_enabled ? { ANTHROPIC_API_KEY = "anthropic-api-key" } : {},
        )
        content {
          name = env.key
          value_source {
            secret_key_ref {
              secret  = google_secret_manager_secret.app[env.value].secret_id
              version = "latest"
            }
          }
        }
      }

      # Checks only the process, so that starting does not depend on the database.
      startup_probe {
        period_seconds    = 2
        timeout_seconds   = 2
        failure_threshold = 30
        http_get {
          path = "/health/live"
        }
      }
    }
  }

  # Releases set the image and label it with its commit.
  lifecycle {
    ignore_changes = [
      client,
      client_version,
      template[0].containers[0].image,
      template[0].labels,
    ]
  }

  depends_on = [google_secret_manager_secret_iam_member.reader]
}

resource "google_cloud_run_v2_service" "web" {
  name     = "personal-assistant-web"
  location = local.region

  template {
    service_account = google_service_account.runtime["web"].email
    # Long enough to upload a 20 MB attachment, which passes through both services.
    # A limit also stops slow connections keeping an instance billable.
    timeout = "60s"

    scaling {
      max_instance_count = 1
    }

    containers {
      image = local.placeholder_image

      ports {
        container_port = 8080
      }

      resources {
        limits            = { cpu = "1000m", memory = "512Mi" }
        startup_cpu_boost = true
        cpu_idle          = true # Pay for CPU only while handling requests.
      }

      env {
        name  = "API_URL"
        value = local.api_url
      }
      # The only other place that pages may load images from.
      env {
        name  = "IMAGES_URL"
        value = "https://storage.googleapis.com/${google_storage_bucket.images.name}/"
      }
      env {
        name  = "GOOGLE_CLOUD_PROJECT"
        value = local.project
      }
      # Google Cloud Trace. The web app signs in as its own service account.
      env {
        name  = "OTEL_EXPORTER_OTLP_ENDPOINT"
        value = "https://telemetry.googleapis.com"
      }
    }
  }

  # Releases set the image and label it with its commit.
  lifecycle {
    ignore_changes = [
      client,
      client_version,
      template[0].containers[0].image,
      template[0].labels,
    ]
  }
}

# Can only add traces, not read them.
resource "google_project_iam_member" "send_traces" {
  for_each = toset(["api", "web"])
  project  = local.project
  role     = "roles/telemetry.tracesWriter"
  member   = google_service_account.runtime[each.key].member
}

# Both have public addresses. The API checks for a session itself, and browsers
# and the Android app cannot use Google Cloud's own access control.
resource "google_cloud_run_v2_service_iam_member" "public" {
  for_each = {
    api = google_cloud_run_v2_service.api.name
    web = google_cloud_run_v2_service.web.name
  }

  name     = each.value
  location = local.region
  role     = "roles/run.invoker"
  member   = "allUsers"
}

resource "google_cloud_run_v2_job" "migrate" {
  name     = "personal-assistant-migrate"
  location = local.region

  template {
    template {
      service_account = google_service_account.runtime["migrate"].email
      timeout         = "300s"
      # A failed migration needs a person to look at it.
      max_retries = 0

      containers {
        image = local.placeholder_image

        resources {
          limits = { cpu = "1000m", memory = "1Gi" }
        }

        env {
          name = "DATABASE_URL"
          value_source {
            secret_key_ref {
              secret  = google_secret_manager_secret.app["database-url"].secret_id
              version = "latest"
            }
          }
        }
      }
    }
  }

  lifecycle {
    ignore_changes = [client, client_version, template[0].template[0].containers[0].image]
  }

  depends_on = [google_secret_manager_secret_iam_member.reader]
}
