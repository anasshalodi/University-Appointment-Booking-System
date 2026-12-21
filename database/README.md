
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

Run the following command from the project root directory:

```bash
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

The database schema will be implemented using TypeORM entities and migrations based on the project's ERD.
