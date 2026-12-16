package com.whatsnewpeeps.repository;

import com.whatsnewpeeps.domain.NewsSource;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface NewsSourceRepository extends JpaRepository<NewsSource, Long> {
    List<NewsSource> findByActiveTrueOrderByIdAsc();
    boolean existsByFeedUrl(String feedUrl);
}
