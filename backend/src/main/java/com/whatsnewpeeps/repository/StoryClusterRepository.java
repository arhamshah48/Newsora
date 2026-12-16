package com.whatsnewpeeps.repository;

import com.whatsnewpeeps.domain.StoryCluster;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface StoryClusterRepository extends JpaRepository<StoryCluster, Long> {

    List<StoryCluster> findByLastUpdatedAtAfter(Instant since);

    @Query("select c from StoryCluster c where c.lastUpdatedAt > :since order by c.importanceScore desc")
    List<StoryCluster> topSince(@Param("since") Instant since, Pageable page);

    @Query("select c from StoryCluster c where c.status = 'BREAKING' order by c.breakingSince desc")
    List<StoryCluster> breaking(Pageable page);

    @Query("select c from StoryCluster c where c.status in ('BREAKING','DEVELOPING') and c.lastUpdatedAt > :since order by c.importanceScore desc")
    List<StoryCluster> developing(@Param("since") Instant since, Pageable page);

    @Query(value = """
            select c.* from story_cluster c
            where c.last_updated_at > :since
              and exists (select 1 from article a join article_category ac on ac.article_id = a.id
                          join category cat on cat.id = ac.category_id
                          where a.story_cluster_id = c.id and cat.slug = :slug and a.archived = false)
            order by c.importance_score desc limit :lim
            """, nativeQuery = true)
    List<StoryCluster> topByCategory(@Param("slug") String slug, @Param("since") Instant since, @Param("lim") int limit);

    @Query(value = """
            select c.* from story_cluster c
            where c.last_updated_at > :since
              and exists (select 1 from article a where a.story_cluster_id = c.id and a.archived = false
                          and a.country = any(cast(:countriesArr as text[])))
            order by c.importance_score desc limit :lim
            """, nativeQuery = true)
    List<StoryCluster> topByCountries(@Param("countriesArr") String countriesArr,
                                      @Param("since") Instant since, @Param("lim") int limit);

    @Query(value = "select count(*) from story_cluster where last_updated_at > :since and publisher_count >= :minPublishers", nativeQuery = true)
    long countSignificantSince(@Param("since") Instant since, @Param("minPublishers") int minPublishers);

    long countByLastUpdatedAtAfter(Instant since);
}
