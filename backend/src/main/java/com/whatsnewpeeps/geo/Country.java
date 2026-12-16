package com.whatsnewpeeps.geo;

import java.util.List;

public record Country(String iso2, String name, String region, double lat, double lon, List<String> aliases) {}
