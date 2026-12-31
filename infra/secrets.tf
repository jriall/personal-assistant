# Only the secrets themselves are managed here. Their values are added by hand,
# so that they never appear in Terraform's state.

locals {
  secret_readers = {
    "database-url"         = ["api", "migrate"]
    "google-client-secret" = ["api"]
    "anthropic-api-key"    = ["api"]
  }
}

resource "google_secret_manager_secret" "app" {
  for_each  = local.secret_readers
  secret_id = each.key

  replication {
    user_managed {
      replicas {
        location = local.region
      }
    }
  }
}

resource "google_secret_manager_secret_iam_member" "reader" {
  for_each = merge([
    for secret, readers in local.secret_readers : {
      for reader in readers : "${secret}/${reader}" => { secret = secret, reader = reader }
    }
  ]...)

  secret_id = google_secret_manager_secret.app[each.value.secret].id
  role      = "roles/secretmanager.secretAccessor"
  member    = google_service_account.runtime[each.value.reader].member
}
