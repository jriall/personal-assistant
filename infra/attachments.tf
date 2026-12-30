# Private files attached to tasks, projects, areas, books and notes. They are
# apart from images so that web pages may still load only images. The API saves
# and deletes them, and gives out short-lived links for opening them.

resource "google_storage_bucket" "attachments" {
  name                        = "${local.project}-attachments"
  location                    = local.region
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"

  # As for images, deleted files can be recovered for as long as database backups
  # are kept.
  soft_delete_policy {
    retention_duration_seconds = 90 * 24 * 60 * 60
  }

  lifecycle {
    prevent_destroy = true
  }
}

# The same role as for images, so the API cannot list these files either.
resource "google_storage_bucket_iam_member" "api_attachments" {
  bucket = google_storage_bucket.attachments.name
  role   = google_project_iam_custom_role.image_files.name
  member = google_service_account.runtime["api"].member
}
