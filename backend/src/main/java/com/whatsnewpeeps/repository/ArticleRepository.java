package com.whatsnewpeeps.repository;

import com.whatsnewpeeps.domain.Article;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

public interface ArticleRepository extends JpaRepository<Article, Long> {

    boolean existsByUrlHash(String urlHash);

    boolean existsBySourceIdAndExternalId(Long sourceId, String externalId);

    @Query("select count(a) > 0 from Article a where a.publisher = :publisher and a.titleNormalized = :title and a.publishedAt > :since")
    boolean existsSameTitle(@Param("publisher") String publisher, @Param("title") String title, @Param("since") Instant since);

    @Query("select a from Article a where a.processingState = 'NEW' order by a.publishedAt desc")
    List<Article> findUnprocessed(Pageable page);

    List<Article> findByStoryClusterIdOrderByPublishedAtAsc(Long clusterId);

    List<Article> findByStoryClusterIdIn(Collection<Long> clusterIds);

    List<Article> findByPublishedAtAfterAndArchivedFalse(Instant since);

    long countByArchivedFalse();

    @Query("select max(a.fetchedAt) from Article a")
    Instant lastFetchedAt();

    /** Candidate articles for clustering, retrieved via full-text match on the new article's significant terms. */
    @Query(value = """
            select a.* from article a
            where a.published_at > :since and a.id <> :excludeId and a.story_cluster_id is not null
              and a.search_tsv @@ to_tsquery('english', :tsquery)
            order by ts_rank(a.search_tsv, to_tsquery('english', :tsquery)) desc
            limit 40
            """, nativeQuery = true)
    List<Article> clusterCandidates(@Param("tsquery") String tsquery, @Param("since") Instant since, @Param("excludeId") Long excludeId);

    @Query(value = """
            select a.* from article a
            where a.archived = false
              and (cast(:category as text) is null or exists (select 1 from article_category ac join category c on c.id = ac.category_id
                                                where ac.article_id = a.id and c.slug = cast(:category as text)))
              and (cast(:countriesArr as text) is null or a.country = any(cast(:countriesArr as text[])))
            order by a.published_at desc
            offset :off limit :lim
            """, nativeQuery = true)
    List<Article> latest(@Param("category") String category, @Param("countriesArr") String countriesArr,
                         @Param("off") int offset, @Param("lim") int limit);

    @Query(value = """
            select a.* from article a
            where a.archived = false and a.published_at > :since
              and (cast(:category as text) is null or exists (select 1 from article_category ac join category c on c.id = ac.category_id
                                                where ac.article_id = a.id and c.slug = cast(:category as text)))
              and (cast(:countriesArr as text) is null or a.country = any(cast(:countriesArr as text[])))
            order by a.importance_score desc, a.published_at desc
            offset :off limit :lim
            """, nativeQuery = true)
    List<Article> important(@Param("category") String category, @Param("countriesArr") String countriesArr,
                            @Param("since") Instant since, @Param("off") int offset, @Param("lim") int limit);

    @Query(value = """
            select a.* from article a join story_cluster c on c.id = a.story_cluster_id
            where a.archived = false and a.published_at > :since
              and (cast(:category as text) is null or exists (select 1 from article_category ac join category cat on cat.id = ac.category_id
                                                where ac.article_id = a.id and cat.slug = cast(:category as text)))
              and (cast(:countriesArr as text) is null or a.country = any(cast(:countriesArr as text[])))
            order by c.publisher_count desc, c.last_updated_at desc, a.published_at desc
            offset :off limit :lim
            """, nativeQuery = true)
    List<Article> trending(@Param("category") String category, @Param("countriesArr") String countriesArr,
                           @Param("since") Instant since, @Param("off") int offset, @Param("lim") int limit);

    /** Articles mentioning a country where it is not the primary country: "international news involving the country". */
    @Query(value = """
            select a.* from article a
            where a.archived = false and a.published_at > :since
              and a.country <> :iso and :iso = any(string_to_array(a.countries, ','))
            order by a.importance_score desc limit :lim
            """, nativeQuery = true)
    List<Article> involvingCountry(@Param("iso") String iso, @Param("since") Instant since, @Param("lim") int limit);

    // ---- categories (join table managed natively to keep entities simple) ----

    @Query(value = "select c.slug from article_category ac join category c on c.id = ac.category_id where ac.article_id = :id", nativeQuery = true)
    List<String> categorySlugs(@Param("id") Long articleId);

    @Query(value = "select ac.article_id as articleId, c.slug as slug from article_category ac join category c on c.id = ac.category_id where ac.article_id in (:ids)", nativeQuery = true)
    List<ArticleCategoryRow> categorySlugsFor(@Param("ids") Collection<Long> articleIds);

    interface ArticleCategoryRow { Long getArticleId(); String getSlug(); }

    @Modifying @Transactional
    @Query(value = "delete from article_category where article_id = :id", nativeQuery = true)
    void clearCategories(@Param("id") Long articleId);

    @Modifying @Transactional
    @Query(value = "insert into article_category (article_id, category_id) select :id, c.id from category c where c.slug in (:slugs) on conflict do nothing", nativeQuery = true)
    void addCategories(@Param("id") Long articleId, @Param("slugs") Collection<String> slugs);

    // ---- maintenance ----

    @Modifying @Transactional
    @Query(value = "update article set archived = true where archived = false and published_at < :before", nativeQuery = true)
    int archiveOlderThan(@Param("before") Instant before);

    @Modifying @Transactional
    @Query(value = "delete from article where published_at < :before", nativeQuery = true)
    int deleteOlderThan(@Param("before") Instant before);

    /** Related categories: which other categories most often co-occur with this one. */
    @Query(value = """
            select c2.slug from article_category ac1
            join category c1 on c1.id = ac1.category_id and c1.slug = :slug
            join article_category ac2 on ac2.article_id = ac1.article_id and ac2.category_id <> ac1.category_id
            join category c2 on c2.id = ac2.category_id
            join article a on a.id = ac1.article_id and a.published_at > :since
            group by c2.slug order by count(*) desc limit 4
            """, nativeQuery = true)
    List<String> relatedCategories(@Param("slug") String slug, @Param("since") Instant since);

    @Query(value = """
            select country as iso2, count(*) as articles, count(distinct story_cluster_id) as stories
            from article where archived = false and published_at > :since and country is not null
            group by country
            """, nativeQuery = true)
    List<CountryActivityRow> countryActivity(@Param("since") Instant since);

    interface CountryActivityRow { String getIso2(); long getArticles(); long getStories(); }

    @Query(value = "select count(distinct publisher) from article where published_at > :since", nativeQuery = true)
    long countPublishersSince(@Param("since") Instant since);

    @Query(value = "select distinct publisher from article order by publisher", nativeQuery = true)
    List<String> publishers();
}
