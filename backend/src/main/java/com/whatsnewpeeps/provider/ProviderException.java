package com.whatsnewpeeps.provider;

import java.time.Duration;

public class ProviderException extends Exception {
    private final Duration retryAfter;

    public ProviderException(String message, Throwable cause) {
        super(message, cause);
        this.retryAfter = null;
    }

    public ProviderException(String message, Duration retryAfter) {
        super(message);
        this.retryAfter = retryAfter;
    }

    /** Non-null when the provider asked us to back off (HTTP 429 / 503 with Retry-After). */
    public Duration retryAfter() { return retryAfter; }
}
