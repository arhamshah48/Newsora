package com.whatsnewpeeps.ai;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;

import java.util.List;

/** Structured output requested from the LLM for one story cluster. Validated by AiOutputValidator before use. */
public record ClusterInsight(
        @JsonPropertyDescription("2-4 sentence neutral summary using only facts in the supplied reports")
        String summary,
        @JsonPropertyDescription("Primary category slug from the allowed list")
        String primaryCategory,
        @JsonPropertyDescription("Other relevant category slugs from the allowed list (0-3)")
        List<String> secondaryCategories,
        @JsonPropertyDescription("ISO 3166-1 alpha-2 codes of countries the story is about, most relevant first")
        List<String> countries,
        @JsonPropertyDescription("Organisations named in the reports")
        List<String> organizations,
        @JsonPropertyDescription("People named in the reports")
        List<String> people,
        @JsonPropertyDescription("3-6 short topic keywords")
        List<String> keywords,
        @JsonPropertyDescription("True if the reports describe an ongoing situation whose facts are still emerging")
        boolean developing) {}
