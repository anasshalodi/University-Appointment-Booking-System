
# Database

## Database Management System
The project uses PostgreSQL as its database management system.

## Database Setup
PostgreSQL runs inside a Docker container using the official `postgres:17` image.

The database is configured through the root `docker-compose.yml` file.

## Database Configuration

| Setting | Value |
|---|---|
| Database | uabs_db |
| Username | uabs_user |
| Port | 5432 |
| Host (local development) | localhost |
| Docker service | postgres |

## Starting the Database

Run the following commands from the project root directory:

```bash
cp .env.example .env
docker compose up -d postgres
```

## Checking Database Status

```bash
docker compose ps
```

## Connecting to PostgreSQL

```bash
docker exec -it uabs-postgres psql -U uabs_user -d uabs_db
```

To list the database tables:

```sql
\dt
```

To exit PostgreSQL:

```sql
\q
```

## Database Schema

The tables are defined by the TypeORM entities (`*.entity.ts`) in `backend/src`. Development updates them automatically. Production uses the migrations in `backend/src/migrations`.
