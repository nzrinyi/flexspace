import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Info,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Minus,
  Plus,
  Pencil,
  Check,
} from "lucide-react";

export function Help({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const id = useId(),
    button = useRef<HTMLButtonElement>(null),
    tip = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    if (!open) return;
    function position() {
      if (!button.current || !tip.current) return;
      const anchor = button.current.getBoundingClientRect(),
        box = tip.current,
        viewport = window.visualViewport;
      const x = viewport?.offsetLeft ?? 0,
        y = viewport?.offsetTop ?? 0,
        w = viewport?.width ?? innerWidth,
        h = viewport?.height ?? innerHeight;
      box.style.maxWidth = Math.max(1, w - 24) + "px";
      box.style.maxHeight = Math.max(1, h - 24) + "px";
      box.style.left =
        Math.max(x + 12, Math.min(x + w - box.offsetWidth - 12, anchor.left)) +
        "px";
      const top =
        anchor.bottom + 6 + box.offsetHeight <= y + h - 12
          ? anchor.bottom + 6
          : anchor.top - box.offsetHeight - 6;
      box.style.top =
        Math.max(y + 12, Math.min(y + h - 12 - box.offsetHeight, top)) + "px";
    }
    position();
    function outside(e: PointerEvent) {
      if (
        !tip.current?.contains(e.target as Node) &&
        !button.current?.contains(e.target as Node)
      )
        setOpen(false);
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    const viewport = window.visualViewport;
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    viewport?.addEventListener("resize", position);
    viewport?.addEventListener("scroll", position);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", key);
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      viewport?.removeEventListener("resize", position);
      viewport?.removeEventListener("scroll", position);
    };
  }, [open]);
  return (
    <>
      <button
        ref={button}
        type="button"
        className="niro-info"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onClick={() => setOpen(!open)}
      >
        <Info size={17} />
      </button>
      {open && (
        <span ref={tip} id={id} role="tooltip" className="niro-tooltip">
          {children}
        </span>
      )}
    </>
  );
}

type Tile = { name: string; content: ReactNode; wide?: boolean };
export function TileLayout({ tiles, user }: { tiles: Tile[]; user: string }) {
  const key = "niro-layout-v1-" + user;
  const [order, setOrder] = useState<string[]>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(key) ?? "null");
      if (Array.isArray(stored))
        return [
          ...new Set<string>(
            stored.filter((name) => tiles.some((t) => t.name === name)),
          ),
        ];
    } catch {}
    return tiles.map((t) => t.name);
  });
  const [edit, setEdit] = useState(false),
    [drag, setDrag] = useState(""),
    [over, setOver] = useState("");
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(order));
    } catch {}
  }, [key, order]);
  function move(from: string, to: string) {
    if (!order.includes(from) || !order.includes(to)) return;
    const list = order.filter((n) => n !== from);
    list.splice(order.indexOf(to), 0, from);
    setOrder(list);
  }
  function target(x: number, y: number) {
    return (
      document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-edit-tile]")
        ?.dataset.editTile ?? ""
    );
  }
  return (
    <>
      <div className="niro-editbar">
        <button aria-pressed={edit} onClick={() => setEdit(!edit)}>
          {edit ? <Check /> : <Pencil />}
          {edit ? "Done" : "Edit tiles"}
        </button>
      </div>
      {edit ? (
        <div className="niro-editor">
          {order.map((name, i) => (
            <div
              data-edit-tile={name}
              data-over={drag !== name && over === name}
              key={name}
            >
              <button
                className="niro-grip"
                aria-label={"Drag " + name}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDrag(name);
                }}
                onPointerMove={(e) => {
                  if (drag === name) setOver(target(e.clientX, e.clientY));
                }}
                onPointerUp={(e) => {
                  move(name, target(e.clientX, e.clientY));
                  setDrag("");
                  setOver("");
                }}
                onPointerCancel={() => {
                  setDrag("");
                  setOver("");
                }}
              >
                <GripVertical />
              </button>
              <b>{name}</b>
              <button
                aria-label={"Move " + name + " earlier"}
                disabled={!i}
                onClick={() => move(name, order[i - 1])}
              >
                <ArrowUp />
              </button>
              <button
                aria-label={"Move " + name + " later"}
                disabled={i === order.length - 1}
                onClick={() => move(name, order[i + 1])}
              >
                <ArrowDown />
              </button>
              <button
                aria-label={"Remove " + name}
                onClick={() => setOrder(order.filter((n) => n !== name))}
              >
                <Minus />
              </button>
            </div>
          ))}
          {tiles
            .filter((t) => !order.includes(t.name))
            .map((t) => (
              <button key={t.name} onClick={() => setOrder([...order, t.name])}>
                <Plus /> Add {t.name}
              </button>
            ))}
        </div>
      ) : (
        <div className="niro-tile-grid">
          {order.map((name) => {
            const t = tiles.find((t) => t.name === name)!;
            return (
              <div key={name} className={t.wide ? "wide" : ""}>
                {t.content}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
