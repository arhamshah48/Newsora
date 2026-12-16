package com.whatsnewpeeps.domain;

import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name = "news_source")
public class NewsSource {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public String name;
    public String website;
    @Column(name = "feed_url") public String feedUrl;
    @Enumerated(EnumType.STRING) @Column(name = "source_type") public SourceType sourceType;
    public String country;
    @Column(name = "credibility_weight") public double credibilityWeight;
    public boolean active = true;
    public String priority = "NORMAL";
    @Column(name = "category_hint") public String categoryHint;
    @Column(name = "country_hint") public String countryHint;
    @Column(name = "region_hint") public String regionHint;
    @Column(name = "last_attempt_at") public Instant lastAttemptAt;
    @Column(name = "last_success_at") public Instant lastSuccessAt;
    @Column(name = "last_error") public String lastError;
    @Column(name = "consecutive_failures") public int consecutiveFailures;
    @Column(name = "backoff_until") public Instant backoffUntil;
    @Column(name = "last_item_count") public int lastItemCount;
    public String etag;
    @Column(name = "last_modified") public String lastModified;
    @Column(name = "created_at", insertable = false, updatable = false) public Instant createdAt;

    public boolean isHighPriority() {
        return "HIGH".equalsIgnoreCase(priority);
    }
}
