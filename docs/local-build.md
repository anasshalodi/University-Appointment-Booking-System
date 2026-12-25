# Run the downloaded UABS build

Download the `uabs-local-*` artifact from a successful **UABS checks** run
in GitHub Actions. Extract it and open PowerShell in the extracted folder.
You need Node.js 22, npm registry access for dependencies, and a running local
PostgreSQL instance with a database dedicated to UABS.

## Start the backend

```powershell
Set-Location backend
npm.cmd ci --omit=dev
Copy-Item -LiteralPath .env.example -Destination .env
notepad .env
```

Set `NODE_ENV=production`, `PORT=3000`, and your local PostgreSQL connection
values in `.env`. Replace `JWT_SECRET` with a new private random value. To
create an administrator in a fresh database, set `ADMIN_EMAIL` and
`ADMIN_PASSWORD` with a password of at least 12 characters.

Apply the compiled migrations and start the backend. Both commands load
the same `.env` file.

```powershell
node --env-file=.env node_modules/typeorm/cli.js -d dist/data-source.js migration:run
node --env-file=.env dist/main.js
```

## Start the frontend

In a second PowerShell at the extracted folder root, run the following.
The build forwards API requests to the local backend on port 3000.

```powershell
Set-Location frontend
npm.cmd ci --omit=dev
npm.cmd start -- -p 3001 -H 127.0.0.1
```

Open [the login page](http://localhost:3001/login). The bundle contains both
compiled apps, and npm installs runtime dependencies for your computer.
