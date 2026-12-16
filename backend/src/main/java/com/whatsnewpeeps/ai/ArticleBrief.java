package com.whatsnewpeeps.ai;

import java.time.Instant;

/** The only article information ever sent to the LLM: headline, publisher excerpt, publisher, time. */
public record ArticleBrief(String publisher, String title, String description, Instant publishedAt) {}
