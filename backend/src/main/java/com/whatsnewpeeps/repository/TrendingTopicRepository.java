package com.whatsnewpeeps.repository;

import com.whatsnewpeeps.domain.TrendingTopic;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TrendingTopicRepository extends JpaRepository<TrendingTopic, Long> {
    List<TrendingTopic> findAllByOrderByScoreDesc();
}
