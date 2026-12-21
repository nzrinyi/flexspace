import * as Y from "yjs";
import { fromUint8Array, toUint8Array } from "js-base64";

// Merge inside each Firestore transaction attempt so a concurrent save cannot
// replace a partner's typing. Re-encoding also lets Yjs collect deleted text.
export function mergeBoard(remote: string | undefined, local: string) {
  if (!remote) return local;
  const merged = new Y.Doc();
  try {
    merged.getText("board");
    Y.applyUpdate(merged, toUint8Array(remote));
    Y.applyUpdate(merged, toUint8Array(local));
    return fromUint8Array(Y.encodeStateAsUpdate(merged));
  } finally {
    merged.destroy();
  }
}
