package com.whatsnewpeeps.provider;

import java.time.Instant;

/**
 * A single item returned by a provider, before sanitisation and deduplication.
 * Hazard fields are set only by official monitoring feeds (USGS, GDACS) which supply real coordinates.
 */
public record FetchedItem(
        String externalId,
        String title,
        String description,
        String url,
        String imageUrl,
        Instant publishedAt,
        String publisher,
        Hazard hazard) {

    public record Hazard(String type, String severity, double lat, double lon, String countryIso2, String label) {}

    public boolean isHazard() { return hazard != null; }
}
