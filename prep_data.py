"""Step 1: turn raw Bay Wheels trip files into model inputs.

Usage
-----
    python prep_data.py --trips raw/2026*-baywheels-tripdata.csv.zip --region eastbay

Outputs (in --out, default data/processed/)
    stations.csv  station id, name, lat, lon, capacity, capacity source
    dist_km.npy   road-distance matrix (N x N), rows in stations.csv order
    events.csv    one row per departure (-1) / arrival (+1) at a region station
    bounds.csv    per day and station: L (bikes needed at start to never run
                  empty) and M (peak cumulative net inflow; U = capacity - M)
"""
import argparse
import glob
import json
import os
import sys
import urllib.request

import numpy as np
import pandas as pd

import config

# Bay Wheels has used two column layouts over the years; map both to one.
COLUMN_MAP = {
    # current layout (2020 onward)
    "ride_id": "trip_id",
    "started_at": "start_time",
    "ended_at": "end_time",
    "start_station_id": "start_station",
    "end_station_id": "end_station",
    "start_station_name": "start_name",
    "end_station_name": "end_name",
    "start_lat": "start_lat",
    "start_lng": "start_lon",
    "end_lat": "end_lat",
    "end_lng": "end_lon",
    # older layout (before 2020)
    "bike_id": "bike_id",
    "start_station_latitude": "start_lat",
    "start_station_longitude": "start_lon",
    "end_station_latitude": "end_lat",
    "end_station_longitude": "end_lon",
}


def load_trips(paths):
    frames = []
    for p in paths:
        print(f"  reading {p}")
        df = pd.read_csv(p, low_memory=False)  # pandas opens single-file .zip directly
        df = df.rename(columns={c: COLUMN_MAP.get(c, c) for c in df.columns})
        frames.append(df)
    df = pd.concat(frames, ignore_index=True)
    if "trip_id" not in df.columns:
        df["trip_id"] = np.arange(len(df))
    needed = ["start_time", "end_time", "start_station", "end_station",
              "start_lat", "start_lon", "end_lat", "end_lon"]
    missing = [c for c in needed if c not in df.columns]
    if missing:
        sys.exit(f"Trip file is missing columns {missing}. Found: {list(df.columns)}")
    df["start_time"] = pd.to_datetime(df["start_time"], errors="coerce")
    df["end_time"] = pd.to_datetime(df["end_time"], errors="coerce")
    df = df.dropna(subset=["start_time", "end_time"])
    for c in ["start_station", "end_station"]:
        df[c] = df[c].astype("string").str.strip()
        df.loc[df[c].isin(["", "nan", "NaN", "None"]), c] = pd.NA
    return df


def build_stations(trips, box):
    """One row per docked station, located by its median recorded coordinate."""
    s = pd.concat([
        trips[["start_station", "start_name", "start_lat", "start_lon"]].set_axis(
            ["station", "name", "lat", "lon"], axis=1),
        trips[["end_station", "end_name", "end_lat", "end_lon"]].set_axis(
            ["station", "name", "lat", "lon"], axis=1),
    ]).dropna(subset=["station"])
    st = s.groupby("station").agg(
        name=("name", lambda x: x.mode().iat[0] if x.notna().any() else ""),
        lat=("lat", "median"), lon=("lon", "median"), n_events=("lat", "size"),
    ).reset_index()
    inside = (st.lat.between(box["lat_min"], box["lat_max"])
              & st.lon.between(box["lon_min"], box["lon_max"]))
    return st[inside].sort_values("station").reset_index(drop=True)


def fetch_gbfs(capacity_json):
    if capacity_json:
        with open(capacity_json) as f:
            return json.load(f)["data"]["stations"]
    for url in config.GBFS_STATION_INFO_URLS:
        try:
            with urllib.request.urlopen(url, timeout=15) as r:
                data = json.load(r)
            print(f"  GBFS capacities from {url}")
            return data["data"]["stations"]
        except Exception as e:  # noqa: BLE001
            print(f"  could not read {url}: {e}")
    return None


def haversine_km(lat1, lon1, lat2, lon2):
    lat1, lon1, lat2, lon2 = map(np.radians, (lat1, lon1, lat2, lon2))
    a = (np.sin((lat2 - lat1) / 2) ** 2
         + np.cos(lat1) * np.cos(lat2) * np.sin((lon2 - lon1) / 2) ** 2)
    return 2 * 6371.0 * np.arcsin(np.sqrt(a))


def attach_capacity(st, gbfs):
    """Match by short code, then by name, then by nearest coordinate (< 50 m)."""
    st = st.copy()
    st["capacity"] = np.nan
    st["cap_source"] = "default"
    if gbfs is None:
        print(f"  WARNING: no GBFS data; every station gets capacity {config.DEFAULT_CAPACITY}")
    else:
        g = pd.DataFrame(gbfs)
        g = g[g["capacity"].fillna(0) > 0]
        by_code = dict(zip(g.get("short_name", pd.Series(dtype=str)).astype(str), g["capacity"]))
        by_id = dict(zip(g["station_id"].astype(str), g["capacity"]))
        by_name = dict(zip(g["name"].str.strip().str.lower(), g["capacity"]))
        for k, row in st.iterrows():
            code = str(row.station)
            name = str(row["name"]).strip().lower()
            if code in by_code:
                st.at[k, "capacity"], st.at[k, "cap_source"] = by_code[code], "gbfs_code"
            elif code in by_id:
                st.at[k, "capacity"], st.at[k, "cap_source"] = by_id[code], "gbfs_id"
            elif name in by_name:
                st.at[k, "capacity"], st.at[k, "cap_source"] = by_name[name], "gbfs_name"
            else:
                d = haversine_km(row.lat, row.lon, g["lat"].values, g["lon"].values)
                j = int(np.argmin(d))
                if d[j] < 0.05:
                    st.at[k, "capacity"], st.at[k, "cap_source"] = g["capacity"].iat[j], "gbfs_nearest"
    st["capacity"] = st["capacity"].fillna(config.DEFAULT_CAPACITY).astype(int)
    return st


def build_events(trips, station_index):
    """Departure (-1) and arrival (+1) events at region stations.

    Both events of a trip are filed under the trip's start date (its
    operating day), so a trip that ends after midnight still belongs to the
    day it began.
    """
    t = trips.copy()
    t["day"] = t["start_time"].dt.normalize()
    dep = t[t["start_station"].isin(station_index)]
    arr = t[t["end_station"].isin(station_index)]
    ev = pd.concat([
        pd.DataFrame({"trip_id": dep["trip_id"].values, "day": dep["day"].values,
                      "time": dep["start_time"].values,
                      "station": dep["start_station"].map(station_index).values, "kind": -1}),
        pd.DataFrame({"trip_id": arr["trip_id"].values, "day": arr["day"].values,
                      "time": arr["end_time"].values,
                      "station": arr["end_station"].map(station_index).values, "kind": 1}),
    ], ignore_index=True)
    # departures before arrivals at identical timestamps (conservative)
    return ev.sort_values(["day", "time", "kind"]).reset_index(drop=True)


def build_bounds(events, n_stations):
    """L = max(0, -min cumulative net flow), M = max(0, max cumulative net flow)."""
    ev = events.copy()
    ev["cum"] = ev.groupby(["day", "station"])["kind"].cumsum()
    agg = ev.groupby(["day", "station"])["cum"].agg(["min", "max"]).reset_index()
    agg["L"] = (-agg["min"]).clip(lower=0).astype(int)
    agg["M"] = agg["max"].clip(lower=0).astype(int)
    days = np.sort(events["day"].unique())
    full = pd.MultiIndex.from_product([days, range(n_stations)], names=["day", "station"])
    out = (agg.set_index(["day", "station"])[["L", "M"]]
           .reindex(full, fill_value=0).reset_index())
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--trips", nargs="+", required=True, help="trip CSV or ZIP files (globs ok)")
    ap.add_argument("--region", default="eastbay", choices=list(config.REGIONS))
    ap.add_argument("--capacity-json", default=None, help="saved GBFS station_information.json")
    ap.add_argument("--min-events", type=int, default=30,
                    help="drop stations with fewer trip events than this (inactive/temporary)")
    ap.add_argument("--out", default="data/processed")
    args = ap.parse_args()

    paths = sorted(p for pat in args.trips for p in glob.glob(pat))
    if not paths:
        sys.exit("No trip files matched --trips")
    os.makedirs(args.out, exist_ok=True)

    print("Loading trips ...")
    trips = load_trips(paths)
    print(f"  {len(trips):,} trips, {trips.start_time.min():%Y-%m-%d} to {trips.start_time.max():%Y-%m-%d}")

    print("Building station table ...")
    st = build_stations(trips, config.REGIONS[args.region])
    st = st[st.n_events >= args.min_events].reset_index(drop=True)
    st = attach_capacity(st, fetch_gbfs(args.capacity_json))
    station_index = {sid: k for k, sid in enumerate(st.station)}
    print(f"  {len(st)} stations in region '{args.region}'; capacity sources: "
          f"{st.cap_source.value_counts().to_dict()}")

    dist = config.DETOUR_FACTOR * haversine_km(
        st.lat.values[:, None], st.lon.values[:, None], st.lat.values[None, :], st.lon.values[None, :])

    print("Building events and daily bounds ...")
    events = build_events(trips, station_index)
    bounds = build_bounds(events, len(st))
    days = bounds.day.nunique()
    print(f"  {len(events):,} events over {days} days")

    st.drop(columns="n_events").to_csv(f"{args.out}/stations.csv", index=False)
    np.save(f"{args.out}/dist_km.npy", dist)
    events.to_csv(f"{args.out}/events.csv", index=False)
    bounds.to_csv(f"{args.out}/bounds.csv", index=False)

    # quick sanity summary for the report's data section
    b = bounds.merge(st[["capacity"]], left_on="station", right_index=True)
    print("\nSummary (per station-day):")
    print(f"  mean L = {b.L.mean():.2f}, mean M = {b.M.mean():.2f}, mean capacity = {st.capacity.mean():.1f}")
    print(f"  station-days where L > capacity/2: {(b.L > b.capacity / 2).mean():.1%}")
    print(f"Saved to {args.out}/")


if __name__ == "__main__":
    main()
