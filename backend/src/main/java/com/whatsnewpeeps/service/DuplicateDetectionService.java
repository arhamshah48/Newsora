package com.whatsnewpeeps.service;

import com.whatsnewpeeps.repository.ArticleRepository;
import com.whatsnewpeeps.text.TextUtils;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;

/**
 * Exact and near-exact duplicate prevention. Different publishers reporting the same event are NOT
 * duplicates - those are grouped by StoryClusteringService instead.
 */
@Service
public class DuplicateDetectionService {

    private final ArticleRepository articles;

    public DuplicateDetectionService(ArticleRepository articles) {
        this.articles = articles;
    }

    public static String urlHash(String url) {
        return TextUtils.sha256(TextUtils.canonicalUrl(url));
    }

    /** True when the item is already stored: same canonical URL, same feed GUID, or same headline from the same publisher within 3 days. */
    public boolean isDuplicate(Long sourceId, String externalId, String url, String publisher, String normalizedTitle) {
        if (articles.existsByUrlHash(urlHash(url))) return true;
        if (externalId != null && articles.existsBySourceIdAndExternalId(sourceId, externalId)) return true;
        return !normalizedTitle.isBlank()
                && articles.existsSameTitle(publisher, normalizedTitle, Instant.now().minus(Duration.ofDays(3)));
    }
}
