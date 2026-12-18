SET search_path TO wnp;

-- Wildfires. BC Wildfire Service (Open Government Licence – British Columbia): active fires only, and only the
-- fields the app shows. CWFIS (Natural Resources Canada, Open Government Licence – Canada): agency-reported
-- active fires for the rest of the country; BC fires are taken from the BC feed instead.
INSERT INTO news_source (name, website, feed_url, source_type, country, credibility_weight, priority, category_hint, country_hint) VALUES
('BC Wildfire Service', 'https://wildfiresituation.nrs.gov.bc.ca/', 'https://services6.arcgis.com/ubm4tcTYICKBpist/arcgis/rest/services/BCWS_ActiveFires_PublicView/FeatureServer/0/query?where=FIRE_STATUS%3C%3E%27Out%27&outFields=FIRE_YEAR,FIRE_NUMBER,INCIDENT_NAME,FIRE_STATUS,CURRENT_SIZE,FIRE_CAUSE,GEOGRAPHIC_DESCRIPTION,IGNITION_DATE,FIRE_URL,FIRE_OF_NOTE_IND,LATITUDE,LONGITUDE&outSR=4326&resultRecordCount=2000&f=geojson', 'BCWS_FIRES', 'CA', 0.95, 'NORMAL', NULL, 'CA'),
('Natural Resources Canada (CWFIS)', 'https://cwfis.cfs.nrcan.gc.ca/', 'https://cwfis.cfs.nrcan.gc.ca/geoserver/public/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=public:cwfif_national_activefires&outputFormat=application/json&srsName=urn:ogc:def:crs:OGC:1.3:CRS84&count=5000', 'CWFIS_FIRES', 'CA', 0.95, 'NORMAL', NULL, 'CA')
ON CONFLICT (feed_url) DO NOTHING;
