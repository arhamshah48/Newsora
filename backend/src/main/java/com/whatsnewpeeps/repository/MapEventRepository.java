package com.whatsnewpeeps.repository;

import com.whatsnewpeeps.domain.MapEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface MapEventRepository extends JpaRepository<MapEvent, Long> {
    Optional<MapEvent> findByExternalKey(String key);

    List<MapEvent> findByEventTypeIn(List<String> types);

    @Modifying @Transactional
    @Query("delete from MapEvent m where m.clusterId is not null")
    int deleteNewsDerived();

    @Modifying @Transactional
    @Query("delete from MapEvent m where m.clusterId is null and m.eventTime < :before")
    int deleteHazardsBefore(@Param("before") Instant before);
}
