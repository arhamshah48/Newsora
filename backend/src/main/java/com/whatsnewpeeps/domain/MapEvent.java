package com.whatsnewpeeps.domain;

import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name = "map_event")
public class MapEvent {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Column(name = "external_key") public String externalKey;
    public String title;
    /** MAJOR | BREAKING | DISASTER | WEATHER | ECONOMIC | CYBER */
    @Column(name = "event_type") public String eventType;
    public String country;
    public double latitude;
    public double longitude;
    /** EXACT (coordinates supplied by the data provider) or COUNTRY (country-level indicator). */
    @Column(name = "location_precision") public String precision;
    @Column(name = "article_id") public Long articleId;
    @Column(name = "cluster_id") public Long clusterId;
    @Column(name = "source_url") public String sourceUrl;
    public String severity;
    /** True only when the event comes from an official monitoring agency feed (USGS, GDACS). */
    public boolean verified;
    @Column(name = "event_time") public Instant eventTime;
    @Column(name = "created_at") public Instant createdAt = Instant.now();
}
