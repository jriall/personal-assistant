# Prints the commit of the version of a service that is really serving, which is
# not the newest one after a failed release or a rollback. Prints nothing for a
# version from before releases recorded their commit.
#   live-commit.sh <service>
set -euo pipefail

service=$1

revision=$(gcloud run services describe "$service" --format json |
  jq --exit-status --raw-output '.status.traffic | max_by(.percent // 0) | .revisionName')
gcloud run revisions describe "$revision" --format 'value(metadata.labels.commit)'
