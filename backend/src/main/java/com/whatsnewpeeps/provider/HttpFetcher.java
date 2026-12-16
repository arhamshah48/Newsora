package com.whatsnewpeeps.provider;

import com.whatsnewpeeps.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;
import java.util.zip.GZIPInputStream;

/** Outbound HTTP with timeouts, size caps, conditional GET, retries with backoff and Retry-After handling. */
@Component
public class HttpFetcher {

    private static final Logger log = LoggerFactory.getLogger(HttpFetcher.class);

    public record Response(int status, byte[] body, String etag, String lastModified) {
        public boolean notModified() { return status == 304; }
    }

    private final HttpClient client;
    private final AppProperties props;

    public HttpFetcher(HttpClient client, AppProperties props) {
        this.client = client;
        this.props = props;
    }

    public Response get(String url, String etag, String lastModified, Map<String, String> headers) throws ProviderException {
        URI uri = URI.create(url);
        if (!"https".equalsIgnoreCase(uri.getScheme()) && !"http".equalsIgnoreCase(uri.getScheme())) {
            throw new ProviderException("Unsupported URL scheme", (Throwable) null);
        }
        int maxRetries = Math.max(1, props.getIngestion().getMaxRetries());
        ProviderException last = null;
        for (int attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                HttpRequest.Builder b = HttpRequest.newBuilder(uri)
                        .timeout(Duration.ofMillis(props.getIngestion().getReadTimeoutMs()))
                        .header("User-Agent", props.getIngestion().getUserAgent())
                        .header("Accept", "application/rss+xml, application/atom+xml, application/xml, application/json, text/xml;q=0.9, */*;q=0.5")
                        .header("Accept-Encoding", "gzip")
                        .GET();
                if (etag != null) b.header("If-None-Match", etag);
                if (lastModified != null) b.header("If-Modified-Since", lastModified);
                if (headers != null) headers.forEach(b::header);

                HttpResponse<InputStream> res = client.send(b.build(), HttpResponse.BodyHandlers.ofInputStream());
                int status = res.statusCode();
                if (status == 304) {
                    res.body().close();
                    return new Response(304, new byte[0], etag, lastModified);
                }
                if (status == 429 || status == 503) {
                    res.body().close();
                    Duration retryAfter = parseRetryAfter(res.headers().firstValue("Retry-After").orElse(null));
                    throw new ProviderException("HTTP " + status + " (rate limited)", retryAfter);
                }
                if (status >= 500) {
                    res.body().close();
                    last = new ProviderException("HTTP " + status, (Throwable) null);
                } else if (status >= 400) {
                    res.body().close();
                    throw new ProviderException("HTTP " + status, (Throwable) null); // client errors are not retried
                } else {
                    boolean gzip = res.headers().firstValue("Content-Encoding").map(v -> v.contains("gzip")).orElse(false);
                    byte[] body = readCapped(gzip ? new GZIPInputStream(res.body()) : res.body());
                    return new Response(status, body,
                            res.headers().firstValue("ETag").orElse(null),
                            res.headers().firstValue("Last-Modified").orElse(null));
                }
            } catch (ProviderException e) {
                if (e.retryAfter() != null) throw e;
                if (e.getMessage() != null && e.getMessage().startsWith("HTTP 4")) throw e;
                last = e;
            } catch (IOException e) {
                last = new ProviderException("I/O error: " + e.getClass().getSimpleName() + (e.getMessage() == null ? "" : " " + e.getMessage()), e);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new ProviderException("Interrupted", e);
            }
            if (attempt < maxRetries) {
                long sleep = (long) (500 * Math.pow(2, attempt - 1));
                log.debug("Retrying {} in {} ms (attempt {}/{})", url, sleep, attempt + 1, maxRetries);
                try { Thread.sleep(sleep); } catch (InterruptedException ie) { Thread.currentThread().interrupt(); break; }
            }
        }
        throw last != null ? last : new ProviderException("Unknown fetch failure", (Throwable) null);
    }

    private byte[] readCapped(InputStream in) throws IOException {
        int max = props.getIngestion().getMaxResponseBytes();
        try (in; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[16_384];
            int total = 0, n;
            while ((n = in.read(buf)) != -1) {
                total += n;
                if (total > max) throw new IOException("Response exceeds " + max + " bytes");
                out.write(buf, 0, n);
            }
            return out.toByteArray();
        }
    }

    static Duration parseRetryAfter(String v) {
        if (v == null) return Duration.ofMinutes(10);
        try {
            return Duration.ofSeconds(Math.min(Long.parseLong(v.trim()), 6 * 3600));
        } catch (NumberFormatException e) {
            return Duration.ofMinutes(10);
        }
    }
}
