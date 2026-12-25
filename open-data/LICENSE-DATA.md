# Licence for the data
**Code** (`scripts/`, `recount/*.py`, `story/scripts/`, `trust/*.py`): MIT, see [LICENSE](../LICENSE).

**My part of the tables**: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). My part is which rows were kept, the reasons for the rest, the columns I added (`travel_minutes`, `snap_km`, `node`, `used`, `reason`, `group`), and everything in `results/`, `recount/` and `trust/` that I worked out. Credit: "Orphan Wave cleaned gauge times, Vedhanth Mellamputi, 2026", and cite NOAA as below.

**NOAA's part**: the gauge names, positions, times and event facts are NOAA's. I claim no rights in them. I read NOAA's own pages on Dec 23, 2026:
- [Tsunami database record](https://www.ncei.noaa.gov/access/metadata/landing-page/bin/iso?id=gov.noaa.ngdc.mgg.hazards:G02151): "Access to this dataset is unrestricted." It asks to be cited. It names no licence, and I found none elsewhere. Cite: National Geophysical Data Center / World Data Service: NCEI/WDS Global Historical Tsunami Database. NOAA National Centers for Environmental Information. doi:10.7289/V5PN93H7 [accessed Dec 23, 2026]
- [ETOPO 2022](https://doi.org/10.25921/fd45-gt74), the sea depths: NOAA waives its rights through CC0 1.0. It says not to use the data for navigation. Cite: NOAA National Centers for Environmental Information. 2022: ETOPO 2022 15 Arc-Second Global Relief Model.

NOAA did not check or approve this work.

**Published times**: `results/published_check_20.csv` and `results/published_check_all.csv` compare NOAA's times with times from Bressan and Tinti 2012 (CC BY 3.0, doi:10.5194/nhess-12-1583-2012), Merrifield and others 2005 (copyright American Geophysical Union, doi:10.1029/2005GL022610) and US National Tsunami Warning Center event pages. Those numbers belong to their sources and are not under my licence. The papers' full tables are not here.
