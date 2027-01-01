# Private images added to tasks, projects, areas, books and notes, and the
# covers of projects, areas, books and notes. The API saves and deletes them, and
# gives out short-lived links for viewing them.

resource "google_storage_bucket" "images" {
  name                        = "${local.project}-images"
  location                    = local.region
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"

  # Deleted images can be recovered for as long as database backups are kept, so
  # that a restored backup can get its images back. This is Google's maximum.
  soft_delete_policy {
    retention_duration_seconds = 90 * 24 * 60 * 60
  }

  lifecycle {
    prevent_destroy = true
  }
}

# Google's own roles that can read and delete files can also list them.
resource "google_project_iam_custom_role" "image_files" {
  role_id     = "imageFiles"
  title       = "Image files"
  description = "Create, read and delete files, but not list them."
  permissions = [
    "storage.objects.create",
    "storage.objects.delete",
    "storage.objects.get",
  ]
}

resource "google_storage_bucket_iam_member" "api_images" {
  bucket = google_storage_bucket.images.name
  role   = google_project_iam_custom_role.image_files.name
  member = google_service_account.runtime["api"].member
}

# Links are signed by Google, so there is no key to keep. Google's own role for
# this can also create access tokens.
resource "google_project_iam_custom_role" "link_signer" {
  role_id     = "linkSigner"
  title       = "Link signer"
  description = "Sign links to files as a service account."
  permissions = ["iam.serviceAccounts.signBlob"]
}

# Granted on the API's own account, so it can sign only as itself. Never grant
# this on the project, which would let it act as every account.
resource "google_service_account_iam_member" "api_link_signer" {
  service_account_id = google_service_account.runtime["api"].name
  role               = google_project_iam_custom_role.link_signer.name
  member             = google_service_account.runtime["api"].member
}
