# URL Shortener Service

A production-ready URL shortener service built with Node.js, Express.js, Prisma ORM, PostgreSQL, and TypeScript.

## Features

- **Create short links**: POST `/api/links` with a URL to generate a short code
- **Redirect**: GET `/:code` to redirect to the original URL (302 redirect)
- **Link details**: GET `/api/links/:code` to get link information
- **Custom codes**: Optionally provide a custom code when creating links
- **Expiry/TTL**: Optionally set expiration date for links (returns 410 when expired)

## Setup

### Prerequisites

- Node 18
- PostgreSQL
- Docker

### Database Setup
**Start the database**:
   ```bash
   docker-compose up -d
   ```

**Stop the database**:
   ```bash
   docker-compose down
   ```

**Stop and remove all data** (clean slate):
   ```bash
   docker-compose down -v
   ```

### Application Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Set up environment variables**:
   Create a `.env` file in the root directory:
   ```
   DATABASE_URL="postgresql://postgres:postgres@localhost:5432/beetchy?schema=public"
   PORT=3000
   ```

3. **Generate Prisma client**:
   ```bash
   npm run prisma:generate
   ```

4. **Set up database tables**:
   ```bash
   npm run prisma:migrate
   ```

5. **Start the server**:
   
   Development (with auto-reload):
   ```bash
   npm run dev
   ```
   
   Production:
   ```bash
   npm run build
   npm start
   ```

The server will run on `http://localhost:3000` (or the port specified in `PORT` environment variable).

### Viewing Database Records

Use Prisma Studio to view and edit database records:
```bash
npm run prisma:studio
```

This opens a web interface at `http://localhost:5555`.

## API Endpoints

### POST /api/links

Create a new short link.

**Request body**:
```json
{
  "url": "https://example.com/some/long/path",
  "code": "custom123",  // optional: custom code
  "expiresInDays": 30   // optional: expiration in days
}
```

**Response**:
```json
{
  "code": "abc123",
  "url": "https://example.com/some/long/path",
  "shortUrl": "http://localhost:3000/abc123"
}
```

### GET /:code

Redirect to the original URL.

- Returns 302 redirect to the original URL
- Increments visit counter
- Returns 404 if code doesn't exist
- Returns 410 if link has expired

### GET /api/links/:code

Get link details.

**Response**:
```json
{
  "code": "abc123",
  "url": "https://example.com/some/long/path",
  "visits": 42,
  "createdAt": "2024-01-01T00:00:00.000Z"
}
```

## Testing the API

### Quick Test (Command Line)

**Create a short link:**
```bash
curl -X POST http://localhost:3000/api/links \
  -H "Content-Type: application/json" \
  -d '{"url":"https://example.com"}'
```

**Create a link with custom code:**
```bash
curl -X POST http://localhost:3000/api/links \
  -H "Content-Type: application/json" \
  -d '{"url":"https://example.com","code":"my-link"}'
```

**Create a link with expiration:**
```bash
curl -X POST http://localhost:3000/api/links \
  -H "Content-Type: application/json" \
  -d '{"url":"https://example.com","expiresInDays":30}'
```

**Get link details:**
```bash
curl http://localhost:3000/api/links/YOUR_CODE
```

**Test the redirect** (opens in browser):
Just visit `http://localhost:3000/YOUR_CODE` in your browser

## Data Model

```prisma
model Link {
  id        Int       @id @default(autoincrement())
  code      String    @unique
  url       String
  visits    Int       @default(0)
  createdAt DateTime  @default(now())
  expiresAt DateTime?
}
```

