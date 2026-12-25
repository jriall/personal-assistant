# Lets the deploy job in GitHub Actions act as the deployer account using a
# short-lived token, so no Google credentials are stored in GitHub.

resource "google_iam_workload_identity_pool" "github" {
  workload_identity_pool_id = "github"
  display_name              = "GitHub Actions"

  depends_on = [google_project_service.enabled]
}

resource "google_iam_workload_identity_pool_provider" "github" {
  workload_identity_pool_id          = google_iam_workload_identity_pool.github.workload_identity_pool_id
  workload_identity_pool_provider_id = "github"
  display_name                       = "GitHub Actions"

  oidc {
    issuer_uri = "https://token.actions.githubusercontent.com"
  }

  attribute_mapping = {
    "google.subject"          = "assertion.sub"
    "attribute.repository_id" = "assertion.repository_id"
  }

  # Any GitHub repository can request a token from this issuer, so accept only
  # pushes to master in this one. The ID, unlike the name, cannot be reused.
  attribute_condition = join(" && ", [
    "assertion.repository_id == '${local.github_repository_id}'",
    "assertion.ref == 'refs/heads/master'",
    "assertion.event_name == 'push'",
  ])
}

locals {
  github_repository_id = "1511350725" # jriall/personal-assistant
}

resource "google_service_account" "deployer" {
  account_id   = "deployer"
  display_name = "GitHub Actions: deploy"
}

resource "google_service_account_iam_member" "github_deployer" {
  service_account_id = google_service_account.deployer.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.github.name}/attribute.repository_id/${local.github_repository_id}"
}

# The deployer may only push images, and release the two services and the job.

resource "google_artifact_registry_repository_iam_member" "deployer" {
  repository = google_artifact_registry_repository.app.name
  location   = local.region
  role       = "roles/artifactregistry.writer"
  member     = google_service_account.deployer.member
}

resource "google_cloud_run_v2_service_iam_member" "deployer" {
  for_each = {
    api = google_cloud_run_v2_service.api.name
    web = google_cloud_run_v2_service.web.name
  }

  name     = each.value
  location = local.region
  role     = "roles/run.developer"
  member   = google_service_account.deployer.member
}

resource "google_cloud_run_v2_job_iam_member" "deployer" {
  name     = google_cloud_run_v2_job.migrate.name
  location = local.region
  role     = "roles/run.developer"
  member   = google_service_account.deployer.member
}

# Following a release's progress needs read access to the whole project.
resource "google_project_iam_member" "deployer_viewer" {
  project = local.project
  role    = "roles/run.viewer"
  member  = google_service_account.deployer.member
}

# Releasing a service means running code as that service's account.
resource "google_service_account_iam_member" "deployer_runtime" {
  for_each           = google_service_account.runtime
  service_account_id = each.value.name
  role               = "roles/iam.serviceAccountUser"
  member             = google_service_account.deployer.member
}
