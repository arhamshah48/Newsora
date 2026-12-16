package com.whatsnewpeeps.provider;

import com.whatsnewpeeps.domain.NewsSource;
import com.whatsnewpeeps.domain.SourceType;

public interface NewsProvider {
    SourceType type();

    FetchOutcome fetch(NewsSource source) throws ProviderException;
}
