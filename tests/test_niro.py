"""Exercise the cached-only path without connecting to Firebase or a car."""
import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

import poll_niro as poll


class NiroTests(unittest.TestCase):
    def test_cached_run_selects_only_configured_vehicle_and_never_wakes_it(self):
        vehicle = SimpleNamespace(id="niro", VIN="TEST1234567890123", enabled=True,
                                  ev_battery_percentage=0, ev_driving_range=100,
                                  ev_driving_range_unit="mi", ev_charge_limits_ac=80)
        other = SimpleNamespace(id="other", VIN="OTHER", enabled=True)
        manager = Mock(vehicles={"niro": vehicle, "other": other})
        db = Mock()
        with patch.dict("os.environ", GITHUB_OUTPUT="", KIA_USERNAME="test", KIA_PASSWORD="test", KIA_PIN="0000", KIA_VIN="TEST1234567890123"), \
                patch.object(poll, "VehicleManager", return_value=manager), \
                patch.object(poll, "database", return_value=db), patch("sys.argv", ["poll_niro.py"]):
            self.assertEqual(poll.main(), 0)
        manager.check_and_refresh_token.assert_called_once()
        manager.update_all_vehicles_with_cached_state.assert_called_once()
        manager.force_refresh_vehicle_state.assert_not_called()
        self.assertFalse(other.enabled)
        snapshot = db.batch.return_value.set.call_args_list[0].args[1]
        self.assertEqual(snapshot["ev_driving_range"], 160.9)
        self.assertEqual(snapshot["ev_battery_percentage"], 0)
        self.assertEqual(snapshot["ev_target_range_charge_AC"], 80)
        self.assertIsNone(snapshot["is_locked"])
        db.batch.return_value.commit.assert_called_once()

    def test_unconfirmed_action_is_not_reported_as_success(self):
        manager = Mock()
        manager.check_action_status.return_value = poll.ORDER_STATUS.FAILED
        with self.assertRaises(poll.SetupError):
            poll.act(manager, SimpleNamespace(id="niro"), "lock", 21)
        manager.lock.assert_called_once_with("niro")

    def test_empty_response_preserves_previous_snapshot(self):
        db = Mock()
        with self.assertRaises(poll.SetupError):
            poll.sync(db, Mock(), SimpleNamespace(), "cached")
        db.batch.assert_not_called()

    def test_otp_is_manual_and_consumed_before_sync(self):
        db, manager = Mock(), Mock()
        manager.check_and_refresh_token.side_effect = poll.AuthenticationOTPRequired("challenge")
        manager.token.device_id = "device"
        inbox = db.document.return_value
        inbox.get.return_value.to_dict.return_value = {"code": "012345"}
        with self.assertRaises(poll.SetupError):
            poll.authenticate(manager, db)
        manager.send_otp.assert_not_called()
        with patch("builtins.print"):
            poll.authenticate(manager, db, "email")
        manager.send_otp.assert_called_once_with(poll.OTP_NOTIFY_TYPE.EMAIL)
        manager.verify_otp_and_complete_login.assert_called_once_with("012345")
        inbox.delete.assert_called_once()
        inbox.set.assert_called_with({"device_id": "device"})

    def test_vin_formatting(self):
        self.assertEqual(poll.normalize_vin("test-123 4567890123"), "TEST1234567890123")
        self.assertIsNone(poll.normalize_vin("TEST****567890123"))
        self.assertIsNone(poll.normalize_vin(None))

    def test_truncated_canadian_vin_requires_matching_niro_ev(self):
        v = SimpleNamespace(VIN="0123", year=2026, model="Niro", engine_type=poll.ENGINE_TYPES.EV)
        self.assertTrue(poll.matches_cached_niro(v, "TEST1234567890123"))
        self.assertFalse(poll.matches_cached_niro(v, "TEST1234567890124"))
        v.year = 2025
        self.assertFalse(poll.matches_cached_niro(v, "TEST1234567890123"))

    def test_invalid_values_and_deduplication(self):
        from datetime import datetime, timezone
        db = Mock()
        latest = db.document.return_value
        latest.get.return_value.to_dict.return_value = {}
        v = SimpleNamespace(odometer=5, odometer_unit="km", last_updated_at=datetime.now(timezone.utc),
                            ev_battery_percentage=120, ev_driving_range=25, ev_driving_range_unit="yards")
        poll.sync(db, Mock(), v, "cached")
        first = db.batch.return_value.set.call_args_list[0].args[1]
        self.assertIsNone(first["ev_battery_percentage"])
        self.assertIsNone(first["ev_driving_range"])
        self.assertEqual(first["odometer"], 5)
        latest.get.return_value.to_dict.return_value = first
        db.batch.return_value.reset_mock()
        poll.sync(db, Mock(), v, "cached")
        self.assertEqual(db.batch.return_value.set.call_count, 1)

    def test_partial_reading_preserves_source_age(self):
        from datetime import datetime, timezone
        db = Mock()
        at = datetime.now(timezone.utc)
        db.document.return_value.get.return_value.to_dict.return_value = {"last_updated_at":at,"ev_battery_percentage":75}
        poll.sync(db, Mock(), SimpleNamespace(odometer=2, odometer_unit="km"), "cached")
        value=db.batch.return_value.set.call_args_list[0].args[1]
        self.assertEqual(value["retained"]["ev_battery_percentage"],at)
        self.assertEqual(value["ev_battery_percentage"],75)
        self.assertIsNone(value["history_reading"]["ev_battery_percentage"])
