#!/usr/bin/env python3
"""Builds the country gazetteer (backend) and simplified boundaries (frontend)
from Natural Earth 1:50m admin-0 countries (public domain).

Usage: python3 tools/build_geo.py <ne_50m_admin_0_countries.geojson>
"""
import json, sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = json.load(open(sys.argv[1]))

MIDDLE_EAST = {"TR","IL","PS","SA","AE","QA","KW","BH","OM","YE","IQ","SY","LB","JO","IR","EG"}
CAUCASUS = {"GE","AM","AZ","CY"}

def region_for(iso, p):
    if iso in ("US", "CA"): return "north-america"
    if iso in MIDDLE_EAST: return "middle-east"
    if iso in CAUCASUS or p["REGION_UN"] == "Europe": return "europe"
    if iso == "GL": return "europe"
    if p["REGION_UN"] == "Africa": return "africa"
    if p["REGION_UN"] == "Americas": return "latin-america"
    if p["REGION_UN"] in ("Asia", "Oceania"): return "asia-pacific"
    return None

# Extra aliases (case-sensitive proper nouns): demonyms, capitals, major cities, sub-national units.
ALIASES = {
 "US": ["United States","U.S.","US","USA","U.S.A.","America","American","Americans","Washington","White House","Pentagon","New York","California","Texas","Florida","Chicago","Los Angeles","San Francisco","Wall Street","Capitol Hill","Hawaii","Alaska","Arizona","Ohio","Michigan","Pennsylvania","Massachusetts","Illinois","Seattle","Boston","Atlanta","Miami","Las Vegas","Silicon Valley"],
 "CA": ["Canada","Canadian","Canadians","Ottawa","Toronto","Montreal","Vancouver","Calgary","Edmonton","Winnipeg","Quebec","Ontario","Alberta","British Columbia","Manitoba","Saskatchewan","Nova Scotia","New Brunswick","Newfoundland","Halifax"],
 "IN": ["India","Indian","Indians","New Delhi","Delhi","Mumbai","Bengaluru","Bangalore","Kolkata","Chennai","Hyderabad","Pune","Ahmedabad","Lok Sabha","Rajya Sabha","Kerala","Tamil Nadu","Karnataka","Maharashtra","Uttar Pradesh","Bihar","Punjab","Gujarat","West Bengal","Rajasthan","Telangana","Andhra Pradesh","Odisha","Assam","Manipur","Jammu and Kashmir","Kashmir"],
 "GB": ["United Kingdom","UK","U.K.","Britain","British","London","England","English","Scotland","Scottish","Wales","Welsh","Northern Ireland","Downing Street","Westminster","Manchester","Liverpool","Birmingham","Edinburgh","Glasgow"],
 "CN": ["China","Chinese","Beijing","Shanghai","Hong Kong","Shenzhen","Xinjiang","Tibet","Guangzhou","Wuhan"],
 "RU": ["Russia","Russian","Russians","Moscow","Kremlin","St Petersburg","Siberia"],
 "UA": ["Ukraine","Ukrainian","Ukrainians","Kyiv","Kiev","Kharkiv","Odesa","Odessa","Donbas","Zaporizhzhia","Lviv","Kherson","Dnipro"],
 "FR": ["France","French","Paris","Marseille","Lyon","Elysee","Élysée"],
 "DE": ["Germany","German","Germans","Berlin","Munich","Frankfurt","Hamburg","Bundestag"],
 "IT": ["Italy","Italian","Italians","Rome","Milan","Naples","Venice","Sicily"],
 "ES": ["Spain","Spanish","Madrid","Barcelona","Catalonia","Valencia"],
 "PT": ["Portugal","Portuguese","Lisbon"],
 "NL": ["Netherlands","Dutch","Amsterdam","The Hague","Rotterdam"],
 "BE": ["Belgium","Belgian","Brussels"],
 "CH": ["Switzerland","Swiss","Geneva","Zurich","Bern","Davos"],
 "AT": ["Austria","Austrian","Vienna"],
 "PL": ["Poland","Polish","Warsaw"],
 "SE": ["Sweden","Swedish","Stockholm"],
 "NO": ["Norway","Norwegian","Oslo"],
 "DK": ["Denmark","Danish","Copenhagen"],
 "FI": ["Finland","Finnish","Helsinki"],
 "IE": ["Ireland","Irish","Dublin"],
 "GR": ["Greece","Greek","Athens"],
 "HU": ["Hungary","Hungarian","Budapest"],
 "CZ": ["Czech Republic","Czechia","Czech","Prague"],
 "RO": ["Romania","Romanian","Bucharest"],
 "RS": ["Serbia","Serbian","Belgrade"],
 "BY": ["Belarus","Belarusian","Minsk"],
 "MD": ["Moldova","Moldovan"],
 "GE": ["Tbilisi"],
 "AM": ["Armenia","Armenian","Yerevan"],
 "AZ": ["Azerbaijan","Azerbaijani","Baku"],
 "TR": ["Turkey","Türkiye","Turkish","Ankara","Istanbul","Erdogan"],
 "IL": ["Israel","Israeli","Israelis","Jerusalem","Tel Aviv","IDF","Knesset"],
 "PS": ["Palestine","Palestinian","Palestinians","Gaza","West Bank","Ramallah","Hamas"],
 "LB": ["Lebanon","Lebanese","Beirut","Hezbollah"],
 "SY": ["Syria","Syrian","Syrians","Damascus","Aleppo"],
 "IQ": ["Iraq","Iraqi","Baghdad","Mosul","Kurdistan"],
 "IR": ["Iran","Iranian","Iranians","Tehran"],
 "SA": ["Saudi Arabia","Saudi","Riyadh","Jeddah","Mecca"],
 "AE": ["United Arab Emirates","UAE","Emirati","Dubai","Abu Dhabi"],
 "QA": ["Qatar","Qatari","Doha"],
 "KW": ["Kuwait","Kuwaiti"],
 "BH": ["Bahrain","Bahraini"],
 "OM": ["Oman","Omani","Muscat"],
 "YE": ["Yemen","Yemeni","Houthi","Houthis","Sanaa","Aden"],
 "JO": ["Jordan","Jordanian","Amman"],
 "EG": ["Egypt","Egyptian","Cairo","Suez"],
 "PK": ["Pakistan","Pakistani","Islamabad","Karachi","Lahore"],
 "AF": ["Afghanistan","Afghan","Kabul","Taliban"],
 "BD": ["Bangladesh","Bangladeshi","Dhaka"],
 "LK": ["Sri Lanka","Sri Lankan","Colombo"],
 "NP": ["Nepal","Nepali","Nepalese","Kathmandu"],
 "MM": ["Myanmar","Burma","Burmese","Yangon","Naypyidaw"],
 "TH": ["Thailand","Thai","Bangkok"],
 "VN": ["Vietnam","Vietnamese","Hanoi","Ho Chi Minh City"],
 "KH": ["Cambodia","Cambodian","Phnom Penh"],
 "MY": ["Malaysia","Malaysian","Kuala Lumpur"],
 "SG": ["Singapore","Singaporean"],
 "ID": ["Indonesia","Indonesian","Jakarta","Bali"],
 "PH": ["Philippines","Philippine","Filipino","Manila"],
 "JP": ["Japan","Japanese","Tokyo","Osaka","Kyoto","Fukushima"],
 "KR": ["South Korea","South Korean","Seoul","Busan"],
 "KP": ["North Korea","North Korean","Pyongyang"],
 "TW": ["Taiwan","Taiwanese","Taipei"],
 "MN": ["Mongolia","Mongolian"],
 "KZ": ["Kazakhstan","Kazakh","Astana"],
 "AU": ["Australia","Australian","Australians","Canberra","Sydney","Melbourne","Brisbane","Perth","Queensland","New South Wales","Victoria state"],
 "NZ": ["New Zealand","Wellington","Auckland"],
 "PG": ["Papua New Guinea"],
 "MX": ["Mexico","Mexican","Mexicans","Mexico City"],
 "BR": ["Brazil","Brazilian","Brasilia","Brasília","Rio de Janeiro","Sao Paulo","São Paulo"],
 "AR": ["Argentina","Argentine","Argentinian","Buenos Aires"],
 "CL": ["Chile","Chilean","Santiago"],
 "CO": ["Colombia","Colombian","Bogota","Bogotá"],
 "PE": ["Peru","Peruvian","Lima"],
 "VE": ["Venezuela","Venezuelan","Caracas"],
 "EC": ["Ecuador","Ecuadorian","Quito"],
 "BO": ["Bolivia","Bolivian"],
 "CU": ["Cuba","Cuban","Havana"],
 "HT": ["Haiti","Haitian","Port-au-Prince"],
 "NG": ["Nigeria","Nigerian","Lagos","Abuja"],
 "ZA": ["South Africa","South African","Johannesburg","Cape Town","Pretoria"],
 "KE": ["Kenya","Kenyan","Nairobi"],
 "ET": ["Ethiopia","Ethiopian","Addis Ababa","Tigray"],
 "SD": ["Sudan","Sudanese","Khartoum","Darfur"],
 "SS": ["South Sudan","Juba"],
 "SO": ["Somalia","Somali","Mogadishu"],
 "CD": ["Democratic Republic of Congo","Democratic Republic of the Congo","DR Congo","DRC","Congo","Kinshasa","Goma"],
 "CG": ["Republic of Congo","Congo-Brazzaville","Brazzaville"],
 "GH": ["Ghana","Ghanaian","Accra"],
 "MA": ["Morocco","Moroccan","Rabat","Casablanca"],
 "DZ": ["Algeria","Algerian","Algiers"],
 "TN": ["Tunisia","Tunisian","Tunis"],
 "LY": ["Libya","Libyan","Tripoli","Benghazi"],
 "ML": ["Mali","Malian","Bamako"],
 "NE": ["Niger","Niamey"],
 "SN": ["Senegal","Senegalese","Dakar"],
 "UG": ["Uganda","Ugandan","Kampala"],
 "TZ": ["Tanzania","Tanzanian","Dar es Salaam"],
 "RW": ["Rwanda","Rwandan","Kigali"],
 "ZW": ["Zimbabwe","Zimbabwean","Harare"],
 "MZ": ["Mozambique","Mozambican"],
 "CM": ["Cameroon","Cameroonian"],
 "BF": ["Burkina Faso"],
 "TD": ["Chad","Chadian","N'Djamena"],
 "GL": ["Greenland","Greenlandic","Nuuk"],
 "IS": ["Iceland","Icelandic","Reykjavik"],
}
DISPLAY = {"US": "United States", "CD": "DR Congo", "CG": "Republic of the Congo", "CZ": "Czechia", "PS": "Palestine"}
# Country names that are too ambiguous to match on their own.
SKIP_NAME = {"GE"}  # "Georgia" collides with the US state

gaz, features = [], []
seen = set()
for f in src["features"]:
    p = f["properties"]
    iso = p["ISO_A2"] if p["ISO_A2"] != "-99" else p["ISO_A2_EH"]
    if iso in ("-99", None):
        continue
    name = DISPLAY.get(iso) or p["NAME_EN"] or p["NAME"]
    reg = region_for(iso, p)
    if iso not in seen:
        seen.add(iso)
        aliases = set(ALIASES.get(iso, []))
        if iso not in SKIP_NAME:
            aliases.update({p["NAME"], name})
        aliases = sorted(a for a in aliases if a and len(a) >= 2 and "." not in a.replace("U.S.","").replace("U.K.","").replace("U.S.A.",""))
        gaz.append({"iso2": iso, "name": name, "region": reg, "lat": round(p["LABEL_Y"], 4), "lon": round(p["LABEL_X"], 4), "aliases": aliases})

    def rnd(c):
        if isinstance(c[0], (int, float)):
            return [round(c[0], 2), round(c[1], 2)]
        return [rnd(x) for x in c]
    geom = f["geometry"]
    features.append({"type": "Feature", "properties": {"iso2": iso, "name": name},
                     "geometry": {"type": geom["type"], "coordinates": rnd(geom["coordinates"])}})

gaz.sort(key=lambda g: g["iso2"])
json.dump(gaz, open(os.path.join(ROOT, "backend/src/main/resources/geo/countries.json"), "w"), ensure_ascii=False, indent=0)
json.dump({"type": "FeatureCollection", "features": features},
          open(os.path.join(ROOT, "frontend/public/geo/countries.geojson"), "w"), separators=(",", ":"), ensure_ascii=False)
print(len(gaz), "countries;", len(features), "features")
