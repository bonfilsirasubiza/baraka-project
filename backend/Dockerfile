FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY backend/pom.xml backend/pom.xml
COPY backend/src backend/src
COPY database database
RUN mvn -q -f backend/pom.xml -DskipTests package

FROM eclipse-temurin:21-jre
RUN useradd --system --create-home app && mkdir -p /data/uploads && chown app /data/uploads
USER app
COPY --from=build /src/backend/target/*.jar /app/app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
