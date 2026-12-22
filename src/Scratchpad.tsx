import { useEffect, useRef, useState } from "react";
import {
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";
import { fromUint8Array, toUint8Array } from "js-base64";
import { NotebookPen, Undo2, Redo2, X } from "lucide-react";
import Quill from "quill";
import { QuillBinding } from "y-quill";
import * as Y from "yjs";
import { db } from "./firebase";
import { mergeBoard } from "./scratchSync";
import "quill/dist/quill.snow.css";
import "./scratchpad.css";

export default function Scratchpad({
  sessionId,
  uid,
  profile,
  close,
}: {
  sessionId: string;
  uid: string;
  profile: string;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<Quill | null>(null);
  const [status, report] = useState("Opening board…");
  const [retry, attempt] = useState(0);
  const [failed, fail] = useState(false);
  const [ready, enable] = useState(false);
  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    // Mobile keyboards can shrink and pan the visual viewport without
    // changing the layout viewport or the CSS viewport units.
    const viewport = window.visualViewport;
    let frame = 0;
    function fit() {
      const height = viewport?.height ?? window.innerHeight;
      modal.style.setProperty("--pad-height", height + "px");
      modal.style.setProperty("--pad-top", (viewport?.offsetTop ?? 0) + "px");
      modal.classList.toggle("cm-pad-compact", height < 460);
      if (editor.current?.hasFocus()) editor.current.scrollSelectionIntoView();
    }
    function scheduleFit() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    }
    fit();
    viewport?.addEventListener("resize", scheduleFit);
    viewport?.addEventListener("scroll", scheduleFit);
    window.addEventListener("resize", scheduleFit);
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize", scheduleFit);
      viewport?.removeEventListener("scroll", scheduleFit);
      window.removeEventListener("resize", scheduleFit);
      modal.close();
    };
  }, []);
  useEffect(() => {
    const container = host.current!;
    const surface = document.createElement("div");
    container.append(surface);
    const quill = new Quill(surface, {
      theme: "snow",
      readOnly: true,
      placeholder: "Add a question, a shortlist or a reminder…",
      formats: [
        "header",
        "bold",
        "italic",
        "underline",
        "strike",
        "list",
        "indent",
        "background",
        "link",
        "blockquote",
      ],
      modules: {
        history: { userOnly: true },
        toolbar: [
          [
            { header: 2 },
            "bold",
            "italic",
            "underline",
            "strike",
            { background: "#ffed98" },
          ],
          [
            { list: "bullet" },
            { list: "ordered" },
            { list: "check" },
            { indent: "-1" },
            { indent: "+1" },
          ],
          ["blockquote", "link", "clean"],
        ],
      },
    });
    editor.current = quill;
    quill.root.setAttribute("aria-label", "Shared notes");
    quill.root.setAttribute("role", "textbox");
    quill.root.setAttribute("aria-multiline", "true");
    const names = [
      "Heading",
      "Bold",
      "Italic",
      "Underline",
      "Strikethrough",
      "Highlight",
      "Bulleted list",
      "Numbered list",
      "Checklist",
      "Outdent",
      "Indent",
      "Quote",
      "Link",
      "Clear formatting",
    ];
    container.querySelectorAll(".ql-toolbar button").forEach((button, i) => {
      button.setAttribute("aria-label", names[i]);
      button.setAttribute("title", names[i]);
    });
    const ref = doc(db, "sessions", sessionId, "scratchpads", "shared");
    const key = "carmatch.pendingBoard." + uid + "." + sessionId;
    const board = new Y.Doc();
    const text = board.getText("board");
    let pending = "",
      saving = false,
      disposed = false,
      loaded = false;
    let timer: number | undefined;
    let batchStart = 0;
    fail(false);
    enable(false);
    report("Opening board…");
    // Retain only unsent work, scoped to this signed-in partner.
    try {
      pending = localStorage.getItem(key) ?? "";
      if (pending) Y.applyUpdate(board, toUint8Array(pending), "cache");
    } catch {
      pending = "";
    }
    const binding = new QuillBinding(text, quill);
    async function flush() {
      if (!pending || saving || !loaded) return;
      batchStart = 0;
      const version = pending;
      saving = true;
      try {
        await runTransaction(db, async (tx) => {
          const current = await tx.get(ref);
          const state = mergeBoard(current.data()?.state, version);
          if (state.length > 850000) throw new RangeError("Board full");
          tx.set(ref, { state, updatedAt: serverTimestamp(), profile });
        });
        if (version === pending) {
          pending = "";
          try {
            if (localStorage.getItem(key) === version)
              localStorage.removeItem(key);
          } catch {}
          if (!disposed) {
            report("Saved · " + profile);
            fail(false);
          }
        }
      } catch (e) {
        if (!disposed) {
          fail(true);
          report(
            e instanceof RangeError
              ? "Board full. Shorten your note."
              : "Not synced. Check your connection.",
          );
        }
      } finally {
        saving = false;
        if (pending && pending !== version) void flush();
      }
    }
    board.on("update", (_update: Uint8Array, origin: unknown) => {
      if (origin !== binding) return;
      pending = fromUint8Array(Y.encodeStateAsUpdate(board));
      try {
        localStorage.setItem(key, pending);
      } catch {}
      report("Saving…");
      clearTimeout(timer);
      // Keep the other device up to date even during continuous typing.
      batchStart ||= Date.now();
      timer = window.setTimeout(
        flush,
        Math.min(450, batchStart + 2000 - Date.now()),
      );
    });
    const stop = onSnapshot(
      ref,
      (snap) => {
        const remote = snap.data();
        try {
          if (remote)
            Y.applyUpdate(board, toUint8Array(remote.state), "remote");
          if (!loaded) {
            loaded = true;
            quill.enable();
            enable(true);
            if (pending) {
              report("Saving…");
              void flush();
            }
          }
          if (!pending)
            report(remote ? "Saved · " + remote.profile : "Ready to share");
        } catch {
          fail(true);
          report("Could not read this board.");
          quill.disable();
        }
      },
      () => {
        fail(true);
        report("Could not connect to this session.");
      },
    );
    window.addEventListener("online", flush);
    window.addEventListener("pagehide", flush);
    return () => {
      disposed = true;
      clearTimeout(timer);
      stop();
      void flush();
      window.removeEventListener("online", flush);
      window.removeEventListener("pagehide", flush);
      binding.destroy();
      board.destroy();
      container.replaceChildren();
      editor.current = null;
    };
  }, [sessionId, uid, profile, retry]);
  return (
    <dialog
      className="cm-pad"
      ref={dialog}
      aria-labelledby="pad-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="cm-pad-panel">
        <div className="cm-pad-heading">
          <NotebookPen aria-hidden size={24} />
          <div>
            <h2 id="pad-title">Scratchpad</h2>
            <small>Shared by Nick &amp; Emily</small>
          </div>
          <button type="button" aria-label="Close scratchpad" onClick={close}>
            <X />
          </button>
        </div>
        <div ref={host} className="cm-writing" />
        <div className="cm-pad-foot">
          <button
            type="button"
            aria-label="Undo"
            disabled={!ready}
            onClick={() => editor.current?.history.undo()}
          >
            <Undo2 size={18} />
          </button>
          <button
            type="button"
            aria-label="Redo"
            disabled={!ready}
            onClick={() => editor.current?.history.redo()}
          >
            <Redo2 size={18} />
          </button>
          <small role="status">{status}</small>
          {failed && (
            <button type="button" onClick={() => attempt((n) => n + 1)}>
              Retry
            </button>
          )}
          <button type="button" className="cm-done" onClick={close}>
            Done
          </button>
        </div>
      </div>
    </dialog>
  );
}
