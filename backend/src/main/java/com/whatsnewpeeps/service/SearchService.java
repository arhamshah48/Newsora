package com.whatsnewpeeps.service;

import com.whatsnewpeeps.domain.Article;
import com.whatsnewpeeps.geo.CountryGazetteer;
import com.whatsnewpeeps.repository.ArticleRepository;
import com.whatsnewpeeps.web.dto.Dtos.SearchResultDto;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;

/**
 * Full-text search (Postgres tsvector over headline, entities/keywords and description) with filters.
 * The query string is always passed as a bind parameter to websearch_to_tsquery, never concatenated.
 */
@Service
public class SearchService {

    private final NamedParameterJdbcTemplate jdbc;
    private final ArticleRepository articles;
    private final CountryGazetteer gazetteer;
    private final DtoMapper mapper;

    public SearchService(NamedParameterJdbcTemplate jdbc, ArticleRepository articles, CountryGazetteer gazetteer, DtoMapper mapper) {
        this.jdbc = jdbc;
        this.articles = articles;
        this.gazetteer = gazetteer;
        this.mapper = mapper;
    }

    public record Query(String q, String category, String country, String publisher, Instant from, Instant to,
                        String sort, int page, int size) {}

    public SearchResultDto search(Query in) {
        int size = Math.max(1, Math.min(in.size(), 50));
        int page = Math.max(0, Math.min(in.page(), 100));
        String q = in.q() == null ? "" : in.q().trim();
        if (q.length() > 200) q = q.substring(0, 200);
        String matchedCountry = q.isEmpty() ? null : gazetteer.isoForPhrase(q).orElse(null);

        StringBuilder sql = new StringBuilder("select a.id from article a where true");
        MapSqlParameterSource p = new MapSqlParameterSource();
        if (!q.isEmpty()) {
            p.addValue("q", q);
            if (matchedCountry != null) {
                sql.append(" and (a.search_tsv @@ websearch_to_tsquery('english', :q) or a.country = :qc)");
                p.addValue("qc", matchedCountry);
            } else {
                sql.append(" and a.search_tsv @@ websearch_to_tsquery('english', :q)");
            }
        }
        if (in.category() != null && !in.category().isBlank()) {
            sql.append(" and exists (select 1 from article_category ac join category c on c.id = ac.category_id where ac.article_id = a.id and c.slug = :cat)");
            p.addValue("cat", in.category());
        }
        if (in.country() != null && !in.country().isBlank()) {
            sql.append(" and a.country = :country");
            p.addValue("country", in.country().toUpperCase(Locale.ROOT));
        }
        if (in.publisher() != null && !in.publisher().isBlank()) {
            sql.append(" and a.publisher = :publisher");
            p.addValue("publisher", in.publisher());
        }
        if (in.from() != null) { sql.append(" and a.published_at >= :from"); p.addValue("from", Timestamp.from(in.from())); }
        if (in.to() != null) { sql.append(" and a.published_at <= :to"); p.addValue("to", Timestamp.from(in.to())); }

        if ("latest".equals(in.sort()) || q.isEmpty()) {
            sql.append(" order by a.published_at desc");
        } else {
            // Relevance blended with a gentle recency boost so fresh coverage of a topic surfaces first.
            sql.append(" order by ts_rank_cd(a.search_tsv, websearch_to_tsquery('english', :q))")
               .append(" * (1 + 1.0 / (1 + extract(epoch from (now() - a.published_at)) / 86400.0)) desc, a.published_at desc");
        }
        sql.append(" limit :lim offset :off");
        p.addValue("lim", size + 1);
        p.addValue("off", page * size);

        List<Long> ids = jdbc.queryForList(sql.toString(), p, Long.class);
        boolean more = ids.size() > size;
        List<Long> pageIds = ids.stream().limit(size).toList();
        Map<Long, Article> byId = new HashMap<>();
        articles.findAllById(pageIds).forEach(a -> byId.put(a.id, a));
        List<Article> ordered = pageIds.stream().map(byId::get).filter(Objects::nonNull).toList();
        return new SearchResultDto(mapper.articles(ordered), page, more, matchedCountry);
    }
}
