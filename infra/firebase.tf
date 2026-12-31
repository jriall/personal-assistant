# Firebase Cloud Messaging, which carries push notifications to the Android app.
# It has a project of its own because adding Firebase cannot be undone, and it
# turns on services and creates accounts that should not sit beside the app's data.

# It has no billing account, because messaging is free, so it cannot cost anything.
resource "google_project" "firebase" {
  project_id = var.firebase_project_id
  name       = "Personal assistant push"

  # Shows the project in lists of Firebase projects.
  labels = { firebase = "enabled" }

  # A new project would need a new build of the Android app.
  deletion_policy = "PREVENT"
  lifecycle {
    prevent_destroy = true
  }
}

# Only what Terraform needs to add Firebase, which turns on the rest itself.
resource "google_project_service" "firebase" {
  for_each = toset([
    "cloudresourcemanager.googleapis.com",
    "firebase.googleapis.com",
    "serviceusage.googleapis.com",
  ])

  project            = google_project.firebase.project_id
  service            = each.key
  disable_on_destroy = false
}

# Fails until the owner has accepted Firebase's terms. See docs/deployment.md.
resource "google_firebase_project" "push" {
  provider = google-beta
  project  = google_project.firebase.project_id

  depends_on = [google_project_service.firebase]
}

# Only the everyday app. The development app has no push notifications.
resource "google_firebase_android_app" "everyday" {
  provider     = google-beta
  project      = google_firebase_project.push.project
  display_name = "Personal assistant"
  package_name = "com.jriall.personalassistant"
}

# Google's own role for sending can also manage topics.
resource "google_project_iam_custom_role" "push_sender" {
  project     = google_firebase_project.push.project
  role_id     = "pushSender"
  title       = "Push sender"
  description = "Send push notifications, and nothing else."
  permissions = ["cloudmessaging.messages.create"]
}

resource "google_project_iam_member" "api_push_sender" {
  project = google_firebase_project.push.project
  role    = google_project_iam_custom_role.push_sender.name
  member  = google_service_account.runtime["api"].member
}
