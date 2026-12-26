FROM eclipse-temurin:21-jdk AS builder
WORKDIR /app
ENV GRADLE_OPTS="-Djava.net.preferIPv4Stack=true"
COPY gradlew ./
COPY gradle ./gradle
COPY build.gradle settings.gradle ./
RUN chmod +x gradlew && ./gradlew dependencies --no-daemon
COPY src ./src
RUN ./gradlew bootJar -x test --no-daemon

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN addgroup --system appgroup && adduser --system --ingroup appgroup appuser
COPY --from=builder --chown=appuser:appgroup /app/build/libs/*-0.1.0.jar app.jar
USER appuser
EXPOSE 8080
CMD ["java", "-jar", "app.jar"]
