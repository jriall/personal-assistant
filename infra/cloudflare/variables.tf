# Repeated from ../variables.tf, because reading them from the other setup would
# give this one access to its whole state. Change both together.
locals {
  domain   = "jamesriall.com"
  web_host = "assistant.${local.domain}"

  # Where the Worker forwards requests.
  web_cloud_run_url = "https://personal-assistant-web-931112818529.europe-west2.run.app"
}
