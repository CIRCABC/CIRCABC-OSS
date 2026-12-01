# syntax=docker/dockerfile:1
#
# Self-contained build of the CIRCABC backend image for the docker/ stack:
# compiles the backend with Maven inside Docker (no local Java/Maven needed),
# then assembles the Alfresco image exactly like backend/src/main/docker/Dockerfile
# (the file Maven filters into target/Dockerfile for the classic build).
#
# Build context: ../backend (set in docker-compose.yml).
#
# KEEP IN SYNC with backend/src/main/docker/Dockerfile. The build fails if the
# Alfresco base image below differs from the one configured in backend/pom.xml.

ARG ACS_IMAGE=alfresco/alfresco-content-repository-community:26.1.0

# ---- 1. Build the backend (JAR, extensions, AMPs, filtered config) ----------
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY . .
# The Maven repository is cached between builds (BuildKit cache mount).
RUN --mount=type=cache,target=/root/.m2 \
    mvn -B -q clean package -DskipTests
ARG ACS_IMAGE
RUN expected="$(sed -n 's/^FROM //p' target/Dockerfile | head -1)"; \
    if [ "$expected" != "$ACS_IMAGE" ]; then \
      echo "docker/backend.Dockerfile: ACS_IMAGE=$ACS_IMAGE but backend/pom.xml uses $expected - update ACS_IMAGE." >&2; \
      exit 1; \
    fi

# ---- 2. Alfresco Content Services + CIRCABC ---------------------------------
FROM ${ACS_IMAGE}

ARG TOMCAT_DIR=/usr/local/tomcat
ARG USERNAME=alfresco

USER root

COPY --from=build /src/target/extensions/ /tmp/extensions/

RUN set -e; \
    for f in /tmp/extensions/*.jar; do [ -e "$f" ] && cp "$f" $TOMCAT_DIR/webapps/alfresco/WEB-INF/lib/; done; \
    mkdir -p $TOMCAT_DIR/amps; \
    for f in /tmp/extensions/*.amp; do [ -e "$f" ] && cp "$f" $TOMCAT_DIR/amps/; done; \
    java -jar $TOMCAT_DIR/alfresco-mmt/alfresco-mmt*.jar install \
         $TOMCAT_DIR/amps $TOMCAT_DIR/webapps/alfresco -directory -nobackup -force; \
    rm -rf /tmp/extensions

# OOTBee Support Tools Spring 7 compatibility patch (see the backend Dockerfile).
RUN find $TOMCAT_DIR/webapps/alfresco/WEB-INF/classes/alfresco/templates/webscripts/org/orderofthebee \
    -name '*.js' -exec sed -i "s/'}', ':', true)/'}', ':', null, true)/g" {} +

COPY --from=build /src/target/alfresco-global.properties $TOMCAT_DIR/shared/classes/alfresco-global.properties
COPY --from=build /src/target/dev-log4j2.properties $TOMCAT_DIR/shared/classes/alfresco/extension/
COPY --from=build /src/target/disable-webscript-caching-context.xml $TOMCAT_DIR/shared/classes/alfresco/extension/
COPY --from=build /src/target/ESAPI.properties $TOMCAT_DIR/webapps/alfresco/WEB-INF/classes/

USER ${USERNAME}
