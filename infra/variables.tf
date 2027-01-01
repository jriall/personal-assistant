# Personal values, set in terraform.tfvars, which is not committed.

variable "owner_email" {
  description = "The only Google account allowed to sign in."
  type        = string
}

variable "google_client_id" {
  description = "Client ID of the Google OAuth client used for sign-in."
  type        = string
}

variable "billing_account" {
  description = "ID of the billing account that pays for the project."
  type        = string
}

variable "firebase_project_id" {
  description = "ID of the Google Cloud project to create for Firebase. Must be unused by anyone, and cannot be changed later."
  type        = string

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{4,28}[a-z0-9]$", var.firebase_project_id)) && var.firebase_project_id != local.project
    error_message = "Must be 6 to 30 lowercase letters, digits and hyphens, and not the project that runs the app."
  }
}

variable "sentry_dsn" {
  description = "Where the API reports errors, from Sentry. Reports none if empty."
  type        = string
  default     = ""
}

variable "calendar_ids" {
  description = "The Google calendars to show, each shared with the API's service account. Shows none if empty."
  type        = list(string)
  default     = []
}

variable "morning_briefing_enabled" {
  description = "Whether Claude writes a morning briefing, which sends events, birthdays and tasks to Anthropic. The secret anthropic-api-key must have a value first, or the API cannot start."
  type        = bool
  default     = false
}

variable "area_suggestions_enabled" {
  description = "Whether Claude suggests areas for new tasks, which sends their titles and the areas' names and descriptions to Anthropic. Needs the morning briefing, because the API only has a key for Anthropic with it."
  type        = bool
  default     = false

  validation {
    condition     = !var.area_suggestions_enabled || var.morning_briefing_enabled
    error_message = "area_suggestions_enabled needs morning_briefing_enabled, which gives the API its key for Anthropic."
  }
}

locals {
  project        = "personal-assistant-518815"
  project_number = "931112818529"
  region         = "europe-west2"

  # The app's own address, which Cloudflare forwards to the web app. The setup in
  # cloudflare/ repeats this and web_cloud_run_url, so change both together.
  web_url = "https://assistant.jamesriall.com"

  # Cloud Run addresses are predictable, which lets each service know the
  # other's without a circular dependency.
  web_cloud_run_url = "https://personal-assistant-web-${local.project_number}.${local.region}.run.app"
  api_url           = "https://personal-assistant-api-${local.project_number}.${local.region}.run.app"

  # The API's address as browsers see it, through the web app.
  public_api_url = "${local.web_url}/api"

  # Called directly, not through the web app.
  notification_checks_url = "${local.api_url}/notification-checks"
  reminders_url           = "${local.api_url}/reminders/runs"
  book_covers_url         = "${local.api_url}/book-covers/runs"

  # Only used to create a service. Releases change the image, not Terraform.
  placeholder_image = "us-docker.pkg.dev/cloudrun/container/hello"
}
