package com.whatsnewpeeps.service;

import org.springframework.stereotype.Component;

import java.util.concurrent.locks.ReentrantLock;

/** Serialises write-heavy background jobs (ingestion, maintenance, trending) so they never interleave. */
@Component
public class PipelineLock {
    private final ReentrantLock lock = new ReentrantLock(true);

    public void run(Runnable r) {
        lock.lock();
        try { r.run(); } finally { lock.unlock(); }
    }

    public boolean isBusy() { return lock.isLocked(); }
}
