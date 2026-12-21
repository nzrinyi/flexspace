import test from "node:test";
import assert from "node:assert/strict";
import * as Y from "yjs";
import { fromUint8Array, toUint8Array } from "js-base64";
import { mergeBoard } from "../src/scratchSync";
test("simultaneous notes merge once and retain formatting", () => {
  const a = new Y.Doc(),
    b = new Y.Doc();
  const encode = (d: Y.Doc) => fromUint8Array(Y.encodeStateAsUpdate(d));
  a.getText("board").insert(0, "Cars");
  Y.applyUpdate(b, Y.encodeStateAsUpdate(a));
  b.getText("board").insert(4, " Nick");
  a.getText("board").insert(4, " Emily", { bold: true });
  const merged = mergeBoard(mergeBoard(encode(a), encode(b)), encode(a));
  const c = new Y.Doc();
  Y.applyUpdate(c, toUint8Array(merged));
  const text = c.getText("board");
  assert.match(text.toString(), /^Cars( Emily Nick| Nick Emily)$/);
  assert.ok(
    text
      .toDelta()
      .some(
        (d: { insert: string; attributes?: { bold?: boolean } }) =>
          d.insert === " Emily" && d.attributes?.bold,
      ),
  );
});
