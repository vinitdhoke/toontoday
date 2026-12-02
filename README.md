# toontoday

A manga and manhwa reading web application powered by its own backend aggregation service (`@toontoday/api`) and a Next.js reader frontend (`@toontoday/web`).

## Architecture

- **`apps/api`**: Hono + Node.js (`node:sqlite`) backend service
  - Aggregates **MangaDex API** (chapters, page servers, search, covers) and **AniList GraphQL API** (scores, banners, popularity enrichment).
  - Normalizes responses into shared TypeScript contracts (`packages/shared`).
  - Provides an allowlisted image proxy (`/api/v1/proxy/image`) with caching headers.
  - Supports **Google OAuth** and **Continue as a Guest** sessions with SQLite persistence for bookmarks and reading history.
- **`apps/web`**: Next.js (App Router) + Tailwind CSS frontend
  - Home & Discovery shelves (Featured, Continue Reading, Trending Manhwa, Popular Manga, Recently Updated).
  - Browse & Search with format, status, genre, and sort filters.
  - Title Detail page with bookmarking and chapter filtering.
  - Dedicated Reader supporting **Vertical Webtoon Strip** (Manhwa) and **Single/Double Page** with **RTL/LTR** (Manga), keyboard shortcuts, and preloading.

## Getting Started

1. **Install dependencies**:
   ```bash
   pnpm install
   ```

2. **Configure environment (optional for Google OAuth)**:
   Copy `apps/api/.env.example` to `apps/api/.env` and fill in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` if you want Google Sign-In. Guest mode works out of the box without any keys.

3. **Run both backend and frontend**:
   ```bash
   pnpm dev
   ```
   - Backend API: `http://localhost:4000`
   - Frontend Web: `http://localhost:3000`

4. **Run tests & typecheck**:
   ```bash
   pnpm test
   pnpm typecheck
   ```
