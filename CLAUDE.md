## Working preferences

- In every application, without being asked:
  - Find and fix N+1 queries: batch lookups and writes, and never run queries inside loops.
  - Index the columns that queries filter, search and sort by, and check each index with EXPLAIN.
  - Cache data that rarely changes: an in-memory TTL cache on the server, HTTP cache headers, and a long client staleTime.
  - Lazy-load every image below the fold. Load hero images eagerly with high fetch priority.
  - Use optimistic UI for user changes: update the screen before the server answers. On failure, roll back with a clear message, then refetch.
