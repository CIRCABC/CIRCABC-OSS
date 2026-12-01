#!/bin/bash
# Runtime configuration of the CIRCABC frontend image (used by the GitLab CI image,
# see docker-build-frontend in .gitlab-ci.yml).
#
# The Angular app is built once with <base href="/">; the deployment path and the
# runtime settings are injected here from environment variables, so the same image
# runs on every platform:
#   CONTEXT_PATH   path prefix in front of /ui/ (image default: /circabc-caas,
#                  i.e. /circabc-caas/ui/ as before; set "" to serve on /ui/)
#   other vars     see env.js below. Unset => same value as the static
#                  src/assets/env.js shipped before (backward compatible).
#
# Writes into /opt/bitnami/nginx/html/ui: the image makes it group-0 writable so it
# works with a random OpenShift UID (restricted SCC) as well as with UID 1001.
set -e

UI_DIR="/opt/bitnami/nginx/html/ui"
ENV_FILE="${UI_DIR}/assets/env.js"
BASE_HREF="${CONTEXT_PATH}/ui/"

echo "CIRCABC frontend: CONTEXT_PATH='${CONTEXT_PATH}' -> base href ${BASE_HREF}"
sed -i -E "s|<base href=\"[^\"]*\"[[:space:]]*/?>|<base href=\"${BASE_HREF}\">|" "${UI_DIR}/index.html"

# Optional keys: only written when set (otherwise environment.prod.ts defaults apply,
# exactly as with the former static env.js).
optional() {
  # $1 = env.js key, $2 = value
  if [ -n "$2" ]; then
    printf '  window["env"]["%s"] = "%s";\n' "$1" "$2"
  fi
}

mkdir -p "$(dirname "$ENV_FILE")"
{
  cat <<EOF
(function(window) {
  window["env"] = window["env"] || {};

  window["env"]["production"] = ${PRODUCTION:-true};
  window["env"]["baseHref"] = "${BASE_HREF}";
  window["env"]["alfrescoURL"] = "${ALFRESCO_URL:-../alfresco/service/api}";
  window["env"]["circabcURL"] = "${CIRCABC_URL:-../alfresco/service/circabc}";
  window["env"]["environmentType"] = "${ENVIRONMENT_TYPE:-acc}";
  window["env"]["circabcRelease"] = "${CIRCABC_RELEASE:-ent}";
  window["env"]["aresBridgeEnabled"] = ${ARES_BRIDGE_ENABLED:-true};
  window["env"]["aresBridgeServer"] = "${ARES_BRIDGE_SERVER:-https://webgate.acceptance.ec.testa.eu}";
  window["env"]["aresBridgeURL"] = "${ARES_BRIDGE_URL:-https://webgate.acceptance.ec.testa.eu/Ares/bridge/services/v1}";
  window["env"]["aresBridgeUiURL"] = "${ARES_BRIDGE_UI_URL:-https://webgate.acceptance.ec.testa.eu/Ares/bridge/ui}";
  window["env"]["aresBridgeKey"] = "${ARES_BRIDGE_KEY:-}";
  window["env"]["analyticsURL"] = "${ANALYTICS_URL:-circabc.acceptance.europa.eu}";
  window["env"]["analyticsSiteId"] = "${ANALYTICS_SITE_ID:-fe2aaaa0-456a-44c0-a2d9-f7ef92d20d5d}";
  window["env"]["analyticsInstance"] = "${ANALYTICS_INSTANCE:-testing}";
  window["env"]["officeClientId"] = "${OFFICE_CLIENT_ID:-32b07f1c-465c-477c-a325-f356ccc127e2}";
  window["env"]["shareURL"] = "${SHARE_URL:-https://circabc.acceptance.europa.eu/share/logincircabc}";
  window["env"]["captchaURL"] = "${CAPTCHA_URL:-https://circabc.acceptance.europa.eu/EuCaptcha-2.2.8}";
  window["env"]["useAlfrescoAPI"] = ${USE_ALFRESCO_API:-true};
  window["env"]["aiAgentUrl"] = "${AI_AGENT_URL:-${CONTEXT_PATH}/ai-agent}";
EOF
  optional serverURL "$SERVER_URL"
  optional alfrescoHost "$ALFRESCO_HOST"
  optional nodeName "$NODE_NAME"
  optional euloginUrl "$EULOGIN_URL"
  optional eulogoutUrl "$EULOGOUT_URL"
  echo "})(this);"
} > "$ENV_FILE"

echo "CIRCABC frontend: ${ENV_FILE} generated."

exec "$@"
