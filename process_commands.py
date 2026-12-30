"""Claim commands before sending. Never replay a command with unknown outcome."""
from datetime import datetime, timedelta, timezone
import sys
from firebase_admin import firestore
from google.cloud.firestore_v1.base_query import FieldFilter
from poll_niro import ACTIONS, SetupError, act, connect, database, diagnostic, sync


@firestore.transactional
def claim(transaction, ref, db):
    data = ref.get(transaction=transaction).to_dict()
    if not data or data.get("status") != "pending":
        return
    owners = db.document("ev_config/access").get(transaction=transaction).to_dict() or {}
    now = datetime.now(timezone.utc)
    valid = (data.get("requested_by") in owners.get("emails", []) and data.get("action") in ACTIONS
             and data.get("temperature") in (20, 21, 22) and isinstance(data.get("created_at"), datetime)
             and isinstance(data.get("expires_at"), datetime) and now <= data["expires_at"]
             and timedelta(0) <= now - data["created_at"] <= timedelta(minutes=15))
    if not valid:
        transaction.update(ref, {"status": "failed", "completed_at": firestore.SERVER_TIMESTAMP,
                                 "message": "Expired or unauthorized request."})
        return
    transaction.update(ref, {"status": "processing", "started_at": firestore.SERVER_TIMESTAMP})
    return data


def process(db):
    session = None
    failed = False
    pending = db.collection("ev_commands").where(filter=FieldFilter("status", "==", "pending")).stream()
    for doc in sorted(pending, key=lambda d: d.create_time):
        data = claim(db.transaction(), doc.reference, db)
        if not data:
            continue
        try:
            if session is None:
                session = connect(db)
            act(*session, data["action"], data["temperature"])
            status, message = "completed", "Request submitted to Kia. Verify the resulting vehicle state."
        except Exception as error:
            failed = True
            status, message = "failed", diagnostic("Check vehicle state before retrying", error)
        doc.reference.update({"status": status, "message": message, "completed_at": firestore.SERVER_TIMESTAMP})
    if session:
        sync(db, *session, "cached")
    if failed:
        raise SetupError("One or more vehicle requests failed. Check command status.")


if __name__ == "__main__":
    try:
        db = database()
        process(db)
    except Exception as error:
        message = diagnostic("Queue processing", error)
        print(message, file=sys.stderr)
        if "db" in globals():
            db.document("ev/latest").set({"last_error": message}, merge=True)
        sys.exit(1)
