"""Shared settings for the Bay Wheels rebalancing project.

Every number here is a modelling assumption, not a Bay Wheels figure.
Change them here or override them from the command line.
"""

# Bounding boxes (lat/lon) for the study region.
REGIONS = {
    # Berkeley, Emeryville, Oakland
    "eastbay": dict(lat_min=37.77, lat_max=37.90, lon_min=-122.32, lon_max=-122.20),
    # Downtown / SoMa / Mission San Francisco (larger instance)
    "sf": dict(lat_min=37.75, lat_max=37.81, lon_min=-122.43, lon_max=-122.38),
}

# Public GBFS station_information feeds, tried in order. If none respond,
# pass a saved JSON file with --capacity-json, or capacities fall back to
# DEFAULT_CAPACITY (a warning is printed).
GBFS_STATION_INFO_URLS = [
    "https://gbfs.lyft.com/gbfs/2.3/bay/en/station_information.json",  # verified Dec 2026
    "https://gbfs.baywheels.com/gbfs/en/station_information.json",
    "https://gbfs.lyft.com/gbfs/1.1/bay/en/station_information.json",
]
DEFAULT_CAPACITY = 19

DETOUR_FACTOR = 1.3  # road distance ~= 1.3 x straight-line distance

TEST_DAYS = 28  # the last 28 days of data are the out-of-sample test period

# Model parameters (see the "Assumptions" section of the formulation doc)
PARAMS = dict(
    h=1.0,        # $ handling cost per bike moved
    kappa=0.5,    # $ per bike per km
    p_e=4.0,      # $ penalty per lost pickup (empty station)
    p_f=2.0,      # $ penalty per lost return (full station)
    B=150,        # max bikes moved per night (crew capacity)
    R_km=5.0,     # only allow moves between stations within R km
    K=20,         # number of historical same-type days used as scenarios
)
