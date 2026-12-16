package com.whatsnewpeeps.domain;

import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name = "ingestion_run")
public class IngestionRun {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public String job;
    @Column(name = "started_at") public Instant startedAt;
    @Column(name = "finished_at") public Instant finishedAt;
    @Column(name = "sources_ok") public int sourcesOk;
    @Column(name = "sources_failed") public int sourcesFailed;
    @Column(name = "new_articles") public int newArticles;
    public boolean success;
    public String message;
}
