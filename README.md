# cardiomatskoOS

A geographic directory of PhD pathways for cardiovascular engineering and related fields. Choose a university on the map, then open a degree pathway to explore its admissions steps and faculty. The smaller branches let you switch pathways or return to the university.

## Running locally

Run `python3 -m http.server 8081 --bind 127.0.0.1 --directory dist` and open [the university map](http://127.0.0.1:8081/). The app is static and requires no build step. Run `node verify.mjs` after changing the directory, portraits or map.

## Filtering the map

**University tier** groups schools by personal application priority. Gold marks Tier 1, blue marks Tier 2 and gray marks Tier 3. The starting tiers are subjective. Choose **Edit tiers** to change them locally. Each school's ring reflects its own tier, even in a stack. The number on a stack counts all matching schools. Select it to open the full list.

**Cardiovascular work** rates the evidence available for each research group, separately from university tier and lab priority.

- **Direct** means a lab profile or recent project explicitly describes work on the heart, vessels or circulation. It includes collaborations.
- **Prior** means earlier work is documented but continuation needs confirmation.
- **Potential** identifies a possible extension of the lab's methods. The suggested project is an idea to discuss with a supervisor.

Every lab has an explanation and source in its Research tab. These labels describe the evidence reviewed for the directory. Projects, supervisors and funding can change. Map filters carry over into the school tree. Search across the full directory with Command-K or Ctrl-K.

## Coverage

- The directory has 41 university settings, 57 pathways and 108 research groups. Joint programs use a single representative campus marker. Markers with counts open lists of nearby universities.
- Some entries cover transferable engineering methods. Confirm the availability of a cardiovascular project, a supervisor and funding. Application dates are planning references from earlier cycles.
- Each of the 108 named researchers has a portrait and a dated [OpenAlex](https://openalex.org/) author snapshot. Each profile links to its portrait source and author record. Metrics are author-level counts from the linked record and may differ across databases. The Michigan INSIGHT-CPR project lists two people separately. The [Porterfield laboratory](https://medschool.cuanschutz.edu/bioengineering/research/the-porterfield-laboratory-for-cardiac-electrophysiology-innovation) is a group-only listing.
- Some labels identify a project, research center or research focus. Previous labels remain searchable. The data does not establish current availability or advising eligibility.

## Data and privacy

`dist/data.json` holds labs, programs and source links. Stable lab keys connect the directory to `dist/profiles.json` and to personal records. Portrait thumbnails are stored under `dist/portraits` by author ID. The profile source links identify the original publishers.

`dist/geo.json` contains campus points and state outlines projected with D3 geoAlbers at scale 1300 and translation [487.5, 305]. The outlines use the [US Atlas](https://github.com/topojson/us-atlas) distribution of Census Bureau boundaries. Its license is included in `dist/us-atlas-LICENSE.txt`.

Personal notes, application progress and saved groups stay in the browser. The original storage and backup identifiers are preserved. Export a backup before switching browsers or addresses. Keep exported planning files out of version control.
