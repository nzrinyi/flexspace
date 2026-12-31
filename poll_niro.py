"""Read Kia Canada's cached telemetry or submit an explicitly requested action."""
import math
import hashlib
import argparse
import json
import logging
import os
import sys
import re
import time
from hyundai_kia_connect_api.const import OTP_NOTIFY_TYPE, ENGINE_TYPES
from hyundai_kia_connect_api.exceptions import AuthenticationOTPRequired
from datetime import datetime, timedelta, timezone

import firebase_admin
from firebase_admin import credentials, firestore
from hyundai_kia_connect_api.VehicleManager import VehicleManager
from hyundai_kia_connect_api.ApiImpl import ClimateRequestOptions
from hyundai_kia_connect_api.const import ORDER_STATUS

ACTIONS = ("force", "climate", "lock", "unlock", "charge_start", "charge_stop")
FIELDS = ("ev_battery_percentage", "ev_driving_range", "ev_battery_is_charging",
          "ev_battery_is_plugged_in", "ev_target_range_charge_AC", "car_battery_percentage",
          "is_locked", "air_control_is_on", "odometer", "last_updated_at")


class SetupError(Exception):
    pass


def diagnostic(stage, error):
    detail = str(error) if isinstance(error, SetupError) else type(error).__name__
    return f"{stage}: {detail}"


def database():
    firebase_admin.initialize_app(credentials.Certificate(json.loads(os.environ["FIREBASE_SERVICE_ACCOUNT"])))
    return firestore.client()


def authenticate(manager, db, channel=None):
    device = db.document("ev_private/device")
    saved = device.get().to_dict() or {}
    if isinstance(saved.get("device_id"), str):
        # Canada's pinned adapter generates a new device ID on each hosted runner.
        manager.api._device_id = saved["device_id"]
    try:
        manager.check_and_refresh_token()
    except AuthenticationOTPRequired:
        if not channel:
            raise SetupError("Run verify_email or verify_sms in Niro EV telemetry.") from None
        inbox = db.document("ev_private/verification")
        inbox.set({"status": "requesting"})
        try:
            manager.send_otp(OTP_NOTIFY_TYPE[channel.upper()])
            inbox.update({"status": "waiting"})
            print("::notice::Kia accepted the code request. Add code as a string in ev_private/verification.", flush=True)
            deadline = time.monotonic() + 240
            while time.monotonic() < deadline:
                code = (inbox.get().to_dict() or {}).get("code")
                if isinstance(code, str) and code.strip():
                    inbox.set({"status": "checking"})
                    manager.verify_otp_and_complete_login(code.strip())
                    break
                time.sleep(4)
            else:
                raise SetupError("Verification timed out. Run verification again.")
        finally:
            inbox.delete()
    device_id = getattr(manager.token, "device_id", None)
    if isinstance(device_id, str) and device_id:
        device.set({"device_id": device_id})


def normalize_vin(value):
    clean = re.sub(r"[\s\u200b\ufeff-]", "", value or "").upper()
    return clean if re.fullmatch(r"[A-HJ-NPR-Z0-9]{17}", clean) else None


def matches_cached_niro(vehicle, vin):
    suffix = (getattr(vehicle, "VIN", None) or "").strip().upper()
    return (len(suffix) == 4 and vin.endswith(suffix)
            and getattr(vehicle, "year", None) == 2026
            and "NIRO" in str(getattr(vehicle, "model", "")).upper()
            and getattr(vehicle, "engine_type", None) == ENGINE_TYPES.EV)


def connect(db, channel=None, *, cached_only=False):
    # Library diagnostics may include raw provider responses.
    logging.getLogger("hyundai_kia_connect_api").setLevel(logging.CRITICAL)
    manager = VehicleManager(region=2, brand=1, username=os.environ["KIA_USERNAME"],
                             password=os.environ["KIA_PASSWORD"], pin=os.environ["KIA_PIN"])
    # The pinned Canada adapter otherwise calls its remote find-my-car service
    # as a side effect of a cached update. This dashboard never needs location.
    manager.api.get_location = lambda token, vehicle: {}
    authenticate(manager, db, channel)
    vin = normalize_vin(os.environ.get("KIA_VIN"))
    vehicles = list(manager.vehicles.values())
    if not vehicles:
        raise SetupError("Kia returned no enrolled vehicles.")
    if not vin:
        raise SetupError("KIA_VIN is missing or has an invalid VIN format.")
    matches = [v for v in vehicles if normalize_vin(getattr(v, "VIN", None)) == vin]
    # Kia Canada can supply just the last four characters. Restrict this
    # fallback to passive reads with a single independently matching EV.
    if not matches and cached_only and len(vehicles) == 1 and matches_cached_niro(vehicles[0], vin):
        matches = vehicles
    if not matches:
        if any(not normalize_vin(getattr(v, "VIN", None)) for v in vehicles):
            raise SetupError("Kia returned incomplete or masked VIN data. No exact match.")
        raise SetupError("Kia returned full VINs but none match KIA_VIN.")
    if len(matches) > 1:
        raise SetupError("Kia returned duplicate matches for KIA_VIN.")
    for vehicle in manager.vehicles.values():
        if vehicle.id != matches[0].id:
            vehicle.enabled = False
    return manager, matches[0]


DETAILS = (
    "ev_charge_limits_dc", "ev_estimated_current_charge_duration",
    "ev_battery_precondition_enabled", "defrost_is_on", "steering_wheel_heater_is_on",
    "tire_pressure_all_warning_is_on", "brake_fluid_warning_is_on", "washer_fluid_warning_is_on",
    "hood_is_open", "trunk_is_open", "sunroof_is_open",
    "front_left_door_is_open", "front_right_door_is_open", "back_left_door_is_open",
    "back_right_door_is_open", "front_left_window_is_open", "front_right_window_is_open",
    "back_left_window_is_open", "back_right_window_is_open",
)


def trip_summary(vehicle):
    rows = getattr(vehicle, "daily_stats", None) or []
    trips = []
    for row in rows:
        date = getattr(row, "date", None)
        if not isinstance(date, datetime):
            continue
        trip = {"start": date.isoformat()}
        for key in ("distance", "total_consumed", "regenerated_energy", "engine_consumption",
                    "climate_consumption", "onboard_electronics_consumption", "battery_care_consumption"):
            try:
                trip[key] = float(getattr(row, key, None))
            except (TypeError, ValueError):
                continue
        if "distance" in trip and getattr(row, "distance_unit", "") in ("mi", "mile", "miles"):
            trip["distance"] *= 1.609344
        if "distance" in trip and getattr(row,"distance_unit",None) not in ("mi","mile","miles","km"):
            del trip["distance"]
        trips.append({k:v for k,v in trip.items() if not isinstance(v,float) or math.isfinite(v) and v>=0})
    return sorted(trips, key=lambda trip: trip["start"], reverse=True)[:100]


def boolean_reading(value):
    if type(value) is bool:
        return value
    if type(value) is int and value in (0, 1):
        return bool(value)
    return None


def sync(db, manager, vehicle, mode):
    manager.update_all_vehicles_with_cached_state()
    values = {key: getattr(vehicle, key, None) for key in FIELDS}
    if values["ev_target_range_charge_AC"] is None:
        values["ev_target_range_charge_AC"] = getattr(vehicle, "ev_charge_limits_ac", None)
    now = datetime.now(timezone.utc)
    for key in ("ev_battery_percentage", "ev_target_range_charge_AC", "car_battery_percentage",
                "ev_driving_range", "odometer"):
        value = values[key]
        if type(value) not in (int, float) or not math.isfinite(value) or value < 0:
            values[key] = None
        elif key in ("ev_driving_range", "odometer"):
            unit = getattr(vehicle, key + "_unit", None)
            if unit in ("mi", "mile", "miles"):
                values[key] = round(value * 1.609344, 1)
            elif unit != "km":
                values[key] = None
        elif value > 100:
            values[key] = None
    for key in ("is_locked","air_control_is_on","ev_battery_is_plugged_in","ev_battery_is_charging"):
        values[key] = boolean_reading(values[key])
    source_time = values["last_updated_at"]
    if not isinstance(source_time, datetime) or source_time.tzinfo is None or source_time > now + timedelta(minutes=1):
        values["last_updated_at"] = None
    if all(values[key] is None for key in ("ev_battery_percentage", "ev_driving_range", "odometer")):
        raise SetupError("Kia returned no usable cached telemetry.")
    for key in DETAILS:
        value = getattr(vehicle, key, None)
        if key in ("ev_charge_limits_dc", "ev_estimated_current_charge_duration"):
            if type(value) in (float, int) and math.isfinite(value) and value >= 0:
                if key != "ev_charge_limits_dc" or value <= 100:
                    values[key] = value
        else:
            if key == "tire_pressure_all_warning_is_on":
                # The Canadian adapter calls bool(None), losing missing-state information.
                raw = getattr(vehicle, "data", None) or {}
                lamps = (raw.get("status") or {}).get("tirePressureLamp") or {}
                value = lamps.get("tirePressureLampAll")
            values[key] = boolean_reading(value)
    values["trips"] = trip_summary(vehicle)
    values["full_vin"] = bool(normalize_vin(getattr(vehicle, "VIN", None)))
    values.update(stored_at=firestore.SERVER_TIMESTAMP, last_attempt_at=now, source="kia_connect_ca", polled_at=now, poll_mode=mode, last_error=None)
    batch = db.batch()
    latest = db.document("ev/latest")
    former = latest.get().to_dict() or {}
    previous_time = former.get("last_updated_at")
    if isinstance(previous_time, datetime) and values["last_updated_at"] and values["last_updated_at"] < previous_time:
        latest.set({"last_attempt_at": now, "last_error": "Kia returned an older vehicle report."}, merge=True)
        return
    snapshot = values.copy()
    retained = {}
    for key in ("ev_battery_percentage", "ev_driving_range", "ev_battery_is_charging",
                "ev_battery_is_plugged_in", "ev_target_range_charge_AC"):
        if values[key] is None and isinstance(former.get(key), (int, float, bool)):
            snapshot[key] = former[key]
            retained[key] = former.get("retained", {}).get(key) or former.get("last_updated_at") or former.get("polled_at")
    snapshot["retained"] = retained
    tracked = ("last_updated_at", "ev_battery_percentage", "ev_driving_range",
               "odometer", "car_battery_percentage", "ev_battery_is_charging")
    reading = {key: values[key] for key in tracked}
    previous = former.get("history_reading")
    snapshot["history_reading"] = reading
    old_km = former.get("odometer")
    new_km = values["odometer"]
    if isinstance(old_km, (int, float)) and isinstance(new_km, (int, float)) and new_km > old_km:
        snapshot["drive_delta"] = round(new_km - old_km, 2)
        snapshot["drive_at"] = values["last_updated_at"] or now
    else:
        for key in ("drive_delta", "drive_at"):
            if isinstance(former, dict) and key in former:
                snapshot[key] = former[key]
    batch.set(latest, snapshot)
    if reading != previous:
        identity = hashlib.sha256(json.dumps(reading, sort_keys=True, default=str).encode()).hexdigest()
        batch.set(db.collection("ev_history").document(identity),
                  reading | {"polled_at": now, "expires_at": now + timedelta(days=30)})
    batch.commit()


def act(manager, vehicle, mode, temp):
    if mode == "force":
        manager.force_refresh_vehicle_state(vehicle.id)
        return
    elif mode == "climate":
        if temp not in (20, 21, 22):
            raise SetupError("Climate temperature must be 20–22 °C.")
        receipt = manager.start_climate(vehicle.id, ClimateRequestOptions(set_temp=temp, climate=True, duration=10))
    else:
        method = {"lock": manager.lock, "unlock": manager.unlock, "charge_start": manager.start_charge,
                  "charge_stop": manager.stop_charge}[mode]
        receipt = method(vehicle.id)
    if not receipt or manager.check_action_status(vehicle.id, receipt, synchronous=True, timeout=60) != ORDER_STATUS.SUCCESS:
        raise SetupError("Kia did not confirm completion. Verify vehicle state before retrying.")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=("cached", "verify_email", "verify_sms", *ACTIONS), default="cached")
    parser.add_argument("--climate-temp", type=int, choices=(20, 21, 22), default=21)
    args = parser.parse_args()
    db = None
    stage = "Firebase initialization"
    try:
        db = database()
        stage = "Kia login and vehicle selection"
        channel = args.mode.removeprefix("verify_") if args.mode.startswith("verify_") else None
        manager, vehicle = connect(db, channel, cached_only=args.mode not in ACTIONS)
        if args.mode in ACTIONS:
            stage = "Vehicle request " + args.mode
            act(manager, vehicle, args.mode, args.climate_temp)
        stage = "Cached telemetry sync"
        sync(db, manager, vehicle, "force" if args.mode == "force" else "cached")
    except Exception as error:
        message = diagnostic(stage, error)
        print("::error::" + message, file=sys.stderr)
        if db:
            db.document("ev/latest").set({"last_error": message, "last_attempt_at": firestore.SERVER_TIMESTAMP}, merge=True)
        return 1
    output = os.getenv("GITHUB_OUTPUT")
    if output and args.mode == "cached":
        # No Node dependency installation on ordinary polls without subscribers.
        try:
            enabled = next(iter(db.collection("ev_devices").limit(1).stream()), None) is not None
            with open(output, "a", encoding="utf-8") as handle:
                print("notify=" + str(enabled).lower(), file=handle)
        except Exception as error:
            print("::error::" + diagnostic("Vehicle notification subscription check", error), file=sys.stderr)
            return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
