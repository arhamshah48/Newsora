package com.whatsnewpeeps.ai;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;

public record SameEventVerdict(
        @JsonPropertyDescription("True only if both reports describe the same specific real-world event or development")
        boolean sameEvent) {}
