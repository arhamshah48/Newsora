package com.whatsnewpeeps.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;

/** Server-Sent Events: tells open browsers that new stories were ingested so they can refetch. */
@Service
public class LiveUpdateService {

    private static final Logger log = LoggerFactory.getLogger(LiveUpdateService.class);
    private static final int MAX_CLIENTS = 5_000;

    private final CopyOnWriteArrayList<SseEmitter> emitters = new CopyOnWriteArrayList<>();

    public SseEmitter subscribe() {
        SseEmitter emitter = new SseEmitter(0L); // no server-side timeout; heartbeats detect dead clients
        if (emitters.size() >= MAX_CLIENTS) {
            emitter.completeWithError(new IllegalStateException("Too many live connections"));
            return emitter;
        }
        emitters.add(emitter);
        emitter.onCompletion(() -> emitters.remove(emitter));
        emitter.onTimeout(() -> emitters.remove(emitter));
        emitter.onError(e -> emitters.remove(emitter));
        send(emitter, "hello", Map.of("clients", emitters.size()));
        return emitter;
    }

    public void broadcast(String event, Object data) {
        for (SseEmitter e : emitters) send(e, event, data);
        log.debug("Broadcast '{}' to {} clients", event, emitters.size());
    }

    @Scheduled(fixedDelay = 25_000)
    public void heartbeat() {
        for (SseEmitter e : emitters) {
            try {
                e.send(SseEmitter.event().comment("keep-alive"));
            } catch (IOException | IllegalStateException ex) {
                emitters.remove(e);
            }
        }
    }

    private void send(SseEmitter e, String name, Object data) {
        try {
            e.send(SseEmitter.event().name(name).data(data));
        } catch (IOException | IllegalStateException ex) {
            emitters.remove(e);
        }
    }

    public int clientCount() { return emitters.size(); }
}
