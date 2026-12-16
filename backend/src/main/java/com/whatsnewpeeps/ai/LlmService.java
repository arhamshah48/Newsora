package com.whatsnewpeeps.ai;

import java.util.List;
import java.util.Optional;

public interface LlmService {
    boolean enabled();

    /** Summary + classification for a story. Empty when disabled, refused, or on any failure. */
    Optional<ClusterInsight> analyzeCluster(List<ArticleBrief> reports);

    /** Whether two reports cover the same event. Empty when the model cannot be consulted. */
    Optional<Boolean> sameEvent(ArticleBrief a, ArticleBrief b);
}
