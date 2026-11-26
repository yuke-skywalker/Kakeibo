# syntax=docker/dockerfile:1.7
# ---- Build stage ----------------------------------------------------------
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Copy csproj files first for better layer caching on source changes.
COPY Kakeibo.API/Kakeibo.API.csproj Kakeibo.API/
COPY Kakeibo.Infrastructure/Kakeibo.Infrastructure.csproj Kakeibo.Infrastructure/
RUN dotnet restore Kakeibo.API/Kakeibo.API.csproj

# Copy the rest of the source and publish a self-contained-ish release.
COPY Kakeibo.API/ Kakeibo.API/
COPY Kakeibo.Infrastructure/ Kakeibo.Infrastructure/
RUN dotnet publish Kakeibo.API/Kakeibo.API.csproj \
        -c Release \
        -o /app/publish \
        /p:UseAppHost=false

# ---- Runtime stage --------------------------------------------------------
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

# Drop root privileges — the aspnet image provides a non-root "app" user.
USER app

COPY --from=build --chown=app:app /app/publish .

EXPOSE 8080
ENV ASPNETCORE_URLS=http://+:8080 \
    ASPNETCORE_ENVIRONMENT=Production \
    DOTNET_RUNNING_IN_CONTAINER=true

ENTRYPOINT ["dotnet", "Kakeibo.API.dll"]
