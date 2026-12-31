# The app's own address. Cloud Run cannot give a service in London one itself, and
# Google's load balancer costs more than everything else here, so a Cloudflare
# Worker forwards the address to the web app. Cloudflare can therefore read what
# passes through, but keeps none of it.

data "cloudflare_zone" "domain" {
  filter = { name = local.domain }
}

resource "cloudflare_workers_script" "web_proxy" {
  account_id         = data.cloudflare_zone.domain.account.id
  script_name        = "personal-assistant-web-proxy"
  main_module        = "web-proxy.js"
  content_file       = "${path.module}/web-proxy.js"
  content_sha256     = filesha256("${path.module}/web-proxy.js")
  compatibility_date = "2026-12-01"

  bindings = [{
    type = "plain_text"
    name = "CLOUD_RUN_URL"
    text = local.web_cloud_run_url
  }]

  # Logs would hold the address of every request, including Google's sign-in codes.
  observability = { enabled = false }
}

# Only the address below, not one on workers.dev as well.
resource "cloudflare_workers_script_subdomain" "web_proxy" {
  account_id       = data.cloudflare_zone.domain.account.id
  script_name      = cloudflare_workers_script.web_proxy.script_name
  enabled          = false
  previews_enabled = false
}

# Also creates the DNS record and the certificate.
resource "cloudflare_workers_custom_domain" "web" {
  account_id = data.cloudflare_zone.domain.account.id
  zone_id    = data.cloudflare_zone.domain.zone_id
  hostname   = local.web_host
  service    = cloudflare_workers_script.web_proxy.script_name
}
