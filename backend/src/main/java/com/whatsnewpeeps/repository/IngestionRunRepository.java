package com.whatsnewpeeps.repository;

import com.whatsnewpeeps.domain.IngestionRun;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Optional;

public interface IngestionRunRepository extends JpaRepository<IngestionRun, Long> {
    /** Timestamp of the last run that actually succeeded in fetching at least one source. */
    @Query("select max(r.finishedAt) from IngestionRun r where r.success = true")
    Instant lastSuccessfulFinish();

    Optional<IngestionRun> findTopByOrderByStartedAtDesc();
}
