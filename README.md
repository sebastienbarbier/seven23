# Seven23 webapp

[![Build action badge](https://github.com/sebastienbarbier/seven23/actions/workflows/build.yaml/badge.svg?branch=main)](https://github.com/sebastienbarbier/seven23/actions/) [![Documentation Status](https://readthedocs.org/projects/seven23/badge/?version=latest)](https://seven23.readthedocs.io/en/latest/?badge=latest) [![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](https://github.com/sebastienbarbier/seven23/blob/main/LICENSE)

Fully manual budget app to track your expenses. Completely opensource, with privacy by design.

<a href="https://app.seven23.io/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/transactions-dark.webp">
    <img alt="Transactions of a month in Seven23, with the balance and the spending per category" src="docs/images/transactions-light.webp">
  </picture>
</a>

- [Seven23 official website](https://seven23.io/)
- [Web application](https://app.seven23.io/)
- [Documentation](https://seven23.readthedocs.io/en/latest/)
- [Issue tracker](https://github.com/sebastienbarbier/seven23/issues)
- [Code repository](https://github.com/sebastienbarbier/seven23)
- [Change log](https://github.com/sebastienbarbier/seven23/blob/main/CHANGELOG.md)

App can run on device, **no account needed**, but need a server instance to sync and backup your data. 
Server code is also open source and available as a separate repository: [seven23_server](https://github.com/sebastienbarbier/seven23_server).


## Quickstart

### Run locally

```
nvm use
npm i
npm start
```

### Run backend locally

```
npm run backend
```

### Run locally from public docker image

```
docker run -p 8000:80 sebastienbarbier/seven23_app
```

Web app is available at [http://localhost:8000](http://localhost:8000)

### Building docker

```
docker build -t seven23_app -f Dockerfile .
docker run -p 8000:80 seven23_app
```

Web app is available at [http://localhost:8000](http://localhost:8000)

## Self-hosting with Shellui Identity

Seven23 v3 signs people in with Shellui. A self-hosted install runs the Seven23 server and this web app next to [Shellui Identity](https://github.com/shellui/identity-service) (`shellui/identity-service`). The browser talks to Identity directly, so `identity_url` must be a URL the browser can open, not only a Docker network name.

`GET /api/init` on the Seven23 server returns:

```json
{
  "shellui": {
    "identity_url": "https://id.example.com",
    "company_id": null,
    "admin_url": "https://admin.example.com"
  }
}
```

`company_id` can be null for a self-hosted Identity with no tenant. When the field is omitted, the official app uses Shellui EU (`https://id.eu.shellui.com`, company `8`). `admin_url` defaults to `https://admin.shellui.com`.

Choosing another server in the app reloads the Shellui host so sign-in uses that server's Identity and admin URL.

```yaml
services:
  identity:
    image: shellui/identity-service
    ports:
      - "8100:8000"
    environment:
      SECRET_KEY: "change-me"
      DEBUG: "true"
  api:
    image: sebastienbarbier/seven23
    ports:
      - "8000:8000"
  app:
    image: sebastienbarbier/seven23_app
    ports:
      - "8080:80"
```

Point the Seven23 server so `/api/init` advertises `identity_url: http://localhost:8100` (and `company_id: null` until you create a company). Open the web app at `http://localhost:8080`. The fullscreen host loads Seven23. Sign-in stays in the Seven23 screens: an email magic link, and the OAuth providers that Identity has enabled for the company. The app route is `/sign-in`. The shell owns `/login`, and it copies the iframe hash onto that host path. The host still completes `/login/callback` and keeps the session.

For a local shell during development, run `npm start` for the app and `npm run start:host` for the host at `http://localhost:4173`.