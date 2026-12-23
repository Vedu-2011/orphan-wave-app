# Credits: outside data, code and AI use
## Data
| What | Citation NOAA asks for | Link | Terms |
|---|---|---|---|
| Tsunami events and gauge arrival times, fetched Dec 23 2026 | National Geophysical Data Center / World Data Service: NCEI/WDS Global Historical Tsunami Database. NOAA National Centers for Environmental Information. doi:10.7289/V5PN93H7 [accessed Dec 23, 2026] | [record](https://www.ncei.noaa.gov/access/metadata/landing-page/bin/iso?id=gov.noaa.ngdc.mgg.hazards:G02151), [API](https://www.ngdc.noaa.gov/hazel/hazard-service/api/v1/tsunamis/events) | No named licence found; asks to be cited |
| Ocean depth, 60 arc-second ice-surface version | NOAA National Centers for Environmental Information. 2022: ETOPO 2022 15 Arc-Second Global Relief Model. NOAA National Centers for Environmental Information. https://doi.org/10.25921/fd45-gt74 . Accessed Dec 23, 2026. | [file list](https://www.ngdc.noaa.gov/thredds/catalog/global/ETOPO2022/60s/60s_surface_elev_netcdf/catalog.html) | See the NOAA record |
| Published arrival times used only for the 20-row check | Bressan and Tinti 2012 (CC BY 3.0); Merrifield and others 2005 (AGU copyright, numbers only); US National Tsunami Warning Center event pages | data/published_sources.md | The papers and pages themselves are not in this repo |

The plan named ETOPO1. I used ETOPO 2022, NOAA's newer model.
## Code
Python 3.12, NumPy, SciPy (its Dijkstra routine), h5py, pytest. Everything in scripts/ is new. The Dec 23 rough trial scripts were read for their event-split rule; no code was copied from them.
The method is old: long waves travel at sqrt(g x depth), and running arrival times backwards is decades-old practice.
## AI use
Claude (Anthropic) wrote the scripts and docs in this repo under a job plan. A separate Claude agent collected the published arrival tables, another reviewed the code and another recounted the results with its own code. No AI model is used inside the solver.
