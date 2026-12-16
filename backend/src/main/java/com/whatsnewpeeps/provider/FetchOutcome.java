package com.whatsnewpeeps.provider;

import java.util.List;

public record FetchOutcome(List<FetchedItem> items, boolean notModified, String etag, String lastModified) {
    public static FetchOutcome notModified(String etag, String lastModified) {
        return new FetchOutcome(List.of(), true, etag, lastModified);
    }
}
