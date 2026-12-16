package com.whatsnewpeeps.domain;

import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name = "story_cluster")
public class StoryCluster {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Column(name = "primary_headline") public String primaryHeadline;
    public String summary;
    @Column(name = "summary_type") public String summaryType;
    @Column(name = "first_published_at") public Instant firstPublishedAt;
    @Column(name = "last_updated_at") public Instant lastUpdatedAt;
    @Column(name = "importance_score") public double importanceScore;
    @Column(name = "publisher_count") public int publisherCount = 1;
    @Column(name = "article_count") public int articleCount = 1;
    @Column(name = "primary_category") public String primaryCategory;
    public String country;
    public String region;
    public String status = "NORMAL";
    @Column(name = "breaking_since") public Instant breakingSince;
    public String keywords;
    @Column(name = "summary_article_count") public int summaryArticleCount;
    @Column(name = "summary_generated_at") public Instant summaryGeneratedAt;
    @Column(name = "developing_hint") public boolean developingHint;
}
