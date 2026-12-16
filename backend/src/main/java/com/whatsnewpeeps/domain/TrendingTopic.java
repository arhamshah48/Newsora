package com.whatsnewpeeps.domain;

import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name = "trending_topic")
public class TrendingTopic {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public String topic;
    public String category;
    public double score;
    @Column(name = "article_count") public int articleCount;
    @Column(name = "publisher_count") public int publisherCount;
    @Column(name = "updated_at") public Instant updatedAt;
}
