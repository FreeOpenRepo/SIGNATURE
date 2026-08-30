# Build Stage
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY ["signature-api.csproj", "./"]
RUN dotnet restore "signature-api.csproj"

COPY . .
RUN dotnet publish "signature-api.csproj" -c Release -o /app/publish /p:UseAppHost=false

# Runtime Stage
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends libgssapi-krb5-2 curl && rm -rf /var/lib/apt/lists/*
COPY --from=build /app/publish .
ENV ASPNETCORE_URLS=http://0.0.0.0:5070
ENV ASPNETCORE_HTTP_PORTS=5070
EXPOSE 5070
ENTRYPOINT ["dotnet", "signature-api.dll"]


