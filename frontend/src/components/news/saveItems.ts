import type { Article, Story } from "@/lib/types";
import type { SavedItem } from "@/lib/storage";

export const storySaveItem = (s: Story): Omit<SavedItem, "savedAt"> => ({
  key: `story:${s.id}`, kind: "story", id: s.id, title: s.headline, url: s.lead?.url ?? null,
  publisher: s.lead?.publisher ?? null, imageUrl: s.imageUrl, summary: s.summary, publishedAt: s.lastUpdatedAt,
});

export const articleSaveItem = (a: Article): Omit<SavedItem, "savedAt"> => ({
  key: `article:${a.id}`, kind: "article", id: a.id, title: a.title, url: a.url, publisher: a.publisher,
  imageUrl: a.imageUrl, summary: a.summary, publishedAt: a.publishedAt,
});
