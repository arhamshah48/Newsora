SET search_path TO wnp;

-- Keyless municipal road-closure layers (ArcGIS open data). Each URL requests only the fields the app uses;
-- contact names, phone numbers and e-mails in these layers are never fetched.
INSERT INTO news_source (name, website, feed_url, source_type, country, credibility_weight, priority, category_hint, country_hint) VALUES
('Region of Waterloo', 'https://www.regionofwaterloo.ca/', 'https://utility.arcgis.com/usrsvcs/servers/fe45821bc236443d84b5fc3698f583bf/rest/services/OpenData/OpenData/MapServer/24/query?where=STATUS%3C%3E%27No+Closure%27&outFields=CLOSURE_ID,CLOSURE_TYPE,STREET_NAME,STREET_FROM,STREET_TO,MUNICIPALITY,DATE_FROM,DATE_TO,REASON,STATUS,DETAILS,DETOUR,Edit_Date&outSR=4326&f=json', 'ARCGIS_ROADS', 'CA', 0.95, 'NORMAL', NULL, 'CA'),
('City of Cambridge', 'https://www.cambridge.ca/', 'https://maps.cambridge.ca/arcgispub03/rest/services/RoadClosuresPingStreet/MapServer/1/query?where=STATUS%3C%3E%27LOW%27&outFields=CLOSURE_ID,STREET_NAME,STREET_FROM,STREET_TO,DATE_FROM,DATE_TO,REASON,STATUS,DETAILS,LAST_UPDATED&outSR=4326&f=json', 'ARCGIS_ROADS', 'CA', 0.95, 'NORMAL', NULL, 'CA'),
('City of Brampton', 'https://www.brampton.ca/', 'https://services3.arcgis.com/rl7ACuZkiFsmDA2g/arcgis/rest/services/BramptonWorks_OpenData/FeatureServer/3/query?where=1%3D1&outFields=LIST_ID,DESCRIPTION,DIRECTION,STREET,PROJECTLOCATION,BODY,LISTINGSTARTDATETIME,LISTINGENDDATETIME,LAST_EDITED_DATE&outSR=4326&f=json', 'ARCGIS_ROADS', 'CA', 0.95, 'NORMAL', NULL, 'CA')
ON CONFLICT (feed_url) DO NOTHING;

-- Hydro-Québec real-time outages (open data, CC BY-NC 4.0). The app first reads the version file, then the outage list.
INSERT INTO news_source (name, website, feed_url, source_type, country, credibility_weight, priority, category_hint, country_hint) VALUES
('Hydro-Québec', 'https://www.hydroquebec.com/', 'https://pannes.hydroquebec.com/pannes/donnees/v3_0/bisversion.json', 'HQ_OUTAGES', 'CA', 0.95, 'NORMAL', NULL, 'CA')
ON CONFLICT (feed_url) DO NOTHING;

-- Undo the optional Ontario 511 source if a key was ever configured.
UPDATE news_source SET active = false WHERE source_type = 'ON511';
