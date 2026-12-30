# Releases a new version of a service, but sends it traffic only once it answers
# at an address of its own. If anything fails, the version already live stays so.
#   release.sh <service> <image> <commit> <path to check>...
set -euo pipefail

service=$1
image=$2
commit=$3
shift 3

# This also fails if the new version does not start. The label is how
# live-commit.sh knows what is live, because Cloud Run keeps only the image's
# digest. Do not use --tag here: it fixes the version's name in the service's
# settings, which Terraform would then try to undo.
gcloud run services update "$service" --image "$image" \
  --update-labels "commit=$commit" --no-traffic
revision=$(gcloud run services describe "$service" \
  --format 'value(status.latestCreatedRevisionName)')

# The address is public, like the app's own, so remove it even after a failure.
trap 'gcloud run services update-traffic "$service" --clear-tags' EXIT
gcloud run services update-traffic "$service" --set-tags "candidate=$revision"
url=$(gcloud run services describe "$service" --format json |
  jq --exit-status --raw-output '.status.traffic[] | select(.tag == "candidate") | .url')

for path in "$@"; do
  echo "Checking $path on $revision"
  # A new address can take a few seconds to work.
  curl --fail --silent --show-error --max-time 30 --retry 5 --retry-all-errors \
    --output /dev/null "$url$path"
done

# Following the latest version, rather than naming this one, is what lets a
# change applied with Terraform go live.
gcloud run services update-traffic "$service" --clear-tags --to-latest
trap - EXIT
