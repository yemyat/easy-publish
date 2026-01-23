# Project Documentation

A quick overview of our API architecture and setup guide.

## Architecture

```mermaid
graph LR
    A[Client] --> B[API Gateway]
    B --> C[Auth Service]
    B --> D[User Service]
    C --> E[(Database)]
    D --> E
```

## Quick Start

Install dependencies and run the server:

```bash
npm install
npm run dev
```

## Code Example

```typescript
interface User {
  id: string;
  name: string;
  email: string;
}

async function getUser(id: string): Promise<User> {
  const response = await fetch(`/api/users/${id}`);
  return response.json();
}
```

## Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 3000 | Server port |
| `DB_URL` | localhost | Database connection |
| `LOG_LEVEL` | info | Logging verbosity |

## Status

- [x] Authentication
- [x] User management
- [ ] Rate limiting
