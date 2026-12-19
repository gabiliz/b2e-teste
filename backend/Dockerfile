FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Restore from the project files first so this layer is cached when only code changes.
COPY global.json Directory.Build.props ./
COPY src/B2e.Products.Domain/*.csproj src/B2e.Products.Domain/
COPY src/B2e.Products.Application/*.csproj src/B2e.Products.Application/
COPY src/B2e.Products.Infrastructure/*.csproj src/B2e.Products.Infrastructure/
COPY src/B2e.Products.Api/*.csproj src/B2e.Products.Api/
RUN dotnet restore src/B2e.Products.Api/B2e.Products.Api.csproj

COPY src/ src/
RUN dotnet publish src/B2e.Products.Api/B2e.Products.Api.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /app .
USER app
EXPOSE 8080
ENTRYPOINT ["dotnet", "B2e.Products.Api.dll"]
