# Trading Platform Dashboard Server

A production-ready REST API built with **Bun**, **Elysia.js**, and **Prisma** for high-performance trader performance analytics.

## Documentation
- 📚 [Analytics Architecture & Design Guide](./docs/analytics-architecture.md)

## Getting Started

### 1. Install Dependencies
```bash
bun install
```

### 2. Configure Environment variables
Create a `.env` file based on `.env.example`:
```bash
DATABASE_URL="postgresql://user:pass@localhost:5432/db"
JWT_SECRET="your-secret"
```

### 3. Analytics Mock Seeding
To test the analytics engine locally without real platform data, generate realistic trade cycles:
```bash
bun run src/seed/analytics-seed.ts
```

### 4. Running the Server

**Development Mode:**
```bash
# Starts hot-reloading dev server
bun run dev
```

**Production Build:**
```bash
# Compiles project and output single optimized executable
bun run build
bun start
```

## API Documentation (Swagger)
Once the server is running, interactive OpenAPI 3.0 documentation is automatically generated and accessible at:
[http://localhost:3000/swagger](http://localhost:3000/swagger)

---
*Built with [Bun](https://bun.sh/) • [Elysia](https://elysiajs.com/) • [Prisma](https://www.prisma.io/)*
