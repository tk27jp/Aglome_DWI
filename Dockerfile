# Aglome · imagen única: compila el front (Angular), lo mete dentro del back (Spring Boot) y ejecuta el JAR.
# Construir:  docker build -t aglome .
# Ejecutar:   docker run -p 8080:8080 -e DB_URL=jdbc:postgresql://host:5432/aglome -e DB_USUARIO=... -e DB_CLAVE=... aglome

# 1) Front
FROM node:22-alpine AS front
WORKDIR /app/aglome-front
COPY aglome-front/package.json aglome-front/package-lock.json ./
RUN npm ci
COPY aglome-front/ ./
RUN npx ng build

# 2) Back (con el front dentro de /static)
FROM maven:3.9-eclipse-temurin-21 AS back
WORKDIR /app/aglome-tienda
COPY aglome-tienda/pom.xml ./
RUN mvn -q -B dependency:go-offline
COPY aglome-tienda/src ./src
RUN rm -rf src/main/resources/static && mkdir -p src/main/resources/static
COPY --from=front /app/aglome-front/dist/aglome-front/browser/ ./src/main/resources/static/
RUN mvn -q -B -DskipTests package

# 3) Ejecución
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=back /app/aglome-tienda/target/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]