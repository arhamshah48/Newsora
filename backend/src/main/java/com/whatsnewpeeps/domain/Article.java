package com.whatsnewpeeps.domain;

import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name = "article")
public class Article {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Column(name = "external_id") public String externalId;
    public String title;
    @Column(name = "title_normalized") public String titleNormalized;
    public String description;
    public String summary;
    @Column(name = "summary_type") public String summaryType;
    @Column(name = "original_url") public String originalUrl;
    @Column(name = "url_hash") public String urlHash;
    @Column(name = "image_url") public String imageUrl;
    @Column(name = "source_id") public Long sourceId;
    public String publisher;
    @Column(name = "published_at") public Instant publishedAt;
    @Column(name = "fetched_at") public Instant fetchedAt;
    public String region;
    public String country;
    public String countries;
    public Double latitude;
    public Double longitude;
    @Column(name = "importance_score") public double importanceScore;
    @Column(name = "story_cluster_id") public Long storyClusterId;
    @Column(name = "primary_category") public String primaryCategory;
    public String keywords;
    public String organizations;
    public String people;
    @Column(name = "ai_processed") public boolean aiProcessed;
    @Column(name = "processing_state") public String processingState = "NEW";
    public boolean archived;
}
