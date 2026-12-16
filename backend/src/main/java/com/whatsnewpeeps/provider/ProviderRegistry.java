package com.whatsnewpeeps.provider;

import com.whatsnewpeeps.domain.SourceType;
import org.springframework.stereotype.Component;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Component
public class ProviderRegistry {
    private final Map<SourceType, NewsProvider> providers = new EnumMap<>(SourceType.class);

    public ProviderRegistry(List<NewsProvider> all) {
        all.forEach(p -> providers.put(p.type(), p));
    }

    public Optional<NewsProvider> forType(SourceType type) {
        return Optional.ofNullable(providers.get(type));
    }
}
