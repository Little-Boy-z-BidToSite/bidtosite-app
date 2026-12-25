import { createRoot } from "react-dom/client";
import { useState, useEffect, useMemo, useRef, type ReactNode } from "react";
import { get, set } from "idb-keyval";
import {
  LayoutDashboard,
  FolderKanban,
  Building2,
  BookOpen,
  PanelLeft,
  ShieldCheck,
  CircleHelp,
  ChevronRight,
  ArrowRight,
  Plus,
  Folder,
  CalendarDays,
  MapPin,
  TriangleAlert,
  FileCheck2,
  Search,
  SlidersHorizontal,
  ClipboardCheck,
  BriefcaseBusiness,
  X,
  Upload,
  Download,
  FileText,
  Check,
  Trash2,
  Pencil,
  Construction,
  Factory,
  School,
  Hospital,
  Waypoints,
  CheckCircle2,
  ChevronLeft,
  Eye,
  Settings2,
  ScanText,
  HardHat,
  ArrowUpRight,
  History,
  FileSearch,
  Layers,
} from "lucide-react";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "./style.css";
import {
  seed,
  blank,
  labels,
  type DB,
  type Profile,
  type Kind,
  type Bid,
  type Ref,
  type Doc,
  type Std,
} from "./model";
import { assess, audit, metadata, norm, status, number } from "./engine";
import { readDoc, cite, report, save } from "./io";
import { Assistant } from "./smart";
import { PlanningPanel } from "./PlanningPanel";
import { change as changeSite } from "./site";
import { SitePanel } from "./SitePanel";
import { PreparationPanel } from "./PreparationPanel";

const nav = ["Tổng quan", "Gói thầu", "Kho năng lực", "Tiêu chuẩn"];
const icons = [LayoutDashboard, FolderKanban, Building2, BookOpen];
const tabs = ["Tài liệu", "Sàng lọc năng lực", "Rà soát BPTC", "Khảo sát"];
const kinds = Object.keys(labels) as Kind[];
const format = (s: string) =>
  s ? s.split("-").reverse().join("/") : "Chưa đặt hạn";
const fresh = (): Bid => ({
  id: crypto.randomUUID(),
  code: "",
  name: "",
  location: "",
  grade: "",
  date: "",
  docs: {},
  reviews: {},
});
const empty = () => (
  <div className="empty">
    <FileSearch />
    Chưa có dữ liệu phù hợp
  </div>
);
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="row modalhead">
        <h2>{title}</h2>
        <button aria-label="Đóng" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Input({
  title,
  value,
  change,
  required = false,
  type = "text",
  hint = "",
}: {
  title: string;
  value: string;
  change: (v: string) => void;
  required?: boolean;
  type?: string;
  hint?: string;
}) {
  return (
    <label>
      {title}
      {required ? " *" : ""}
      <input
        value={value}
        placeholder={hint}
        type={type}
        required={required}
        pattern={required ? ".*\\S.*" : undefined}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );
}
function UploadBox({ kind, done }: { kind: Kind; done: (d: Doc) => void }) {
  const [busy, setBusy] = useState(""),
    [error, fail] = useState(""),
    [paste, show] = useState(false),
    [txt, edit] = useState("");
  async function read(f?: File) {
    if (!f || busy) return;
    setBusy("Đang đọc…");
    fail("");
    try {
      done(await readDoc(f, setBusy));
      show(false);
      edit("");
    } catch (e) {
      fail(e instanceof Error ? e.message : "Không đọc được tệp.");
    } finally {
      setBusy("");
    }
  }
  return (
    <>
      <div className="actions">
        <label
          className="btn"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            read(e.dataTransfer.files[0]);
          }}
        >
          <Upload />
          {busy || "Chọn tệp"}
          <input
            hidden
            type="file"
            disabled={!!busy}
            aria-label={labels[kind]}
            accept=".txt,.csv,.docx,.pdf"
            onChange={(e) => {
              read(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        <button onClick={() => show(!paste)}>
          {paste ? "Hủy" : "Dán văn bản"}
        </button>
      </div>
      {paste && (
        <>
          <textarea
            rows={6}
            placeholder="Dán văn bản tại đây"
            value={txt}
            onChange={(e) => edit(e.target.value)}
          />
          <button
            className="btn"
            disabled={!txt.trim()}
            onClick={() => read(new File([txt], kind + ".txt"))}
          >
            Áp dụng
          </button>
        </>
      )}
      {error && <p className="red">{error}</p>}
    </>
  );
}
function ProjectForm({
  initial,
  submit,
}: {
  initial?: Bid;
  submit: (b: Bid) => void;
}) {
  const [b, edit] = useState(initial || fresh);
  const field = (
    k: "name" | "date" | "grade" | "location" | "code",
    label: string,
    req = false,
    hint = "",
  ) => (
    <Input
      title={label}
      required={req}
      hint={hint}
      type={k === "date" ? "date" : "text"}
      value={b[k]}
      change={(v) => edit({ ...b, [k]: v })}
    />
  );
  return (
    <div className="stack">
      {!initial && (
        <div className="block">
          <strong>Nạp hồ sơ mời thầu (tùy chọn)</strong>
          <p>{b.docs.hsmt?.name || "PDF, DOCX, TXT hoặc CSV · Tối đa 50 MB"}</p>
          <UploadBox
            kind="hsmt"
            done={(d) => {
              const v = { ...b, docs: { hsmt: d } };
              edit({ ...v, ...metadata(v) });
            }}
          />
        </div>
      )}
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          submit({
            ...b,
            name: b.name.trim(),
            code: b.code.trim(),
            reviews:
              initial &&
              ["name", "location", "grade"].some(
                (k) => initial[k as "name"] !== b[k as "name"],
              )
                ? {}
                : b.reviews,
          });
        }}
      >
        {field("name", "Tên dự án", true, "VD: Xây dựng cầu An Phú")}
        <div className="grid2">
          {field("code", "Mã gói thầu", true, "XL-01")}
          {field("date", "Hạn nộp")}
        </div>
        <div className="grid2">
          {field("location", "Địa điểm", false, "TP. Hồ Chí Minh")}
          {field("grade", "Cấp công trình", false, "II")}
        </div>
        <small>
          Đối chiếu thông tin chuẩn với HSMT trước khi lưu. Bỏ trống địa điểm
          hoặc cấp công trình sẽ bỏ qua kiểm tra tương ứng.
        </small>
        <button className="primary">
          {initial ? "Lưu thay đổi" : "Tạo gói thầu"}
          <ArrowRight />
        </button>
      </form>
    </div>
  );
}
function ProfileForm({
  profile,
  submit,
}: {
  profile: Profile;
  submit: (p: Profile) => void;
}) {
  const [p, edit] = useState(profile);
  const valid = [...p.revenue, ...p.contracts.split("\n"), p.years].every(
    (n) => !n.trim() || number(n) != null,
  );
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) submit(p);
      }}
    >
      <Input
        title="Tên doanh nghiệp"
        value={p.company}
        change={(company) => edit({ ...p, company })}
      />
      <div className="grid3">
        {p.revenue.map((v, i) => (
          <Input
            key={i}
            value={v}
            title={"Doanh thu N−" + (3 - i) + " (tỷ)"}
            change={(value) =>
              edit({
                ...p,
                revenue: p.revenue.map((x, j) => (i === j ? value : x)),
              })
            }
          />
        ))}
      </div>
      <Input
        title="Số năm kinh nghiệm thi công"
        value={p.years}
        change={(years) => edit({ ...p, years })}
      />
      <label>
        Hợp đồng tương tự đã xác minh (tỷ đồng, mỗi dòng một giá trị)
        <textarea
          rows={3}
          value={p.contracts}
          onChange={(e) => edit({ ...p, contracts: e.target.value })}
        />
      </label>
      <label>
        Chứng chỉ nhân sự (mỗi dòng một tên kèm hạng)
        <textarea
          rows={3}
          value={p.certs}
          onChange={(e) => edit({ ...p, certs: e.target.value })}
        />
      </label>
      <small>
        Nhập số theo đơn vị tỷ, ví dụ 12,5. Chỉ kê hợp đồng đã xác nhận tương tự
        cho nhóm công trình đang xét. Khi lưu, các gói dùng hồ sơ này sẽ được
        tính lại.
      </small>
      {!valid && <span className="red">Kiểm tra các giá trị số không âm.</span>}
      <button className="primary" disabled={!valid}>
        <Check />
        Lưu năng lực
      </button>
    </form>
  );
}
function StandardForm({ done }: { done: (s: Std) => void }) {
  const [code, c] = useState(""),
    [replacement, r] = useState(""),
    [source, s] = useState("");
  const pattern = /^TCVN \d+(-\d+)?:\d{4}$/;
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        done({ code, replacement, source });
      }}
    >
      <Input
        title="Số hiệu TCVN"
        value={code}
        change={(v) => c(v.toUpperCase())}
        hint="TCVN 2737:1995"
        required
      />
      <Input
        title="Thay thế bằng (bỏ trống nếu còn hiệu lực)"
        value={replacement}
        change={(v) => r(v.toUpperCase())}
        hint="TCVN 2737:2023"
      />
      <Input
        title="Nguồn xác minh HTTPS"
        value={source}
        type="url"
        change={s}
        required
      />
      <button
        className="primary"
        disabled={
          !pattern.test(code) ||
          (!!replacement && !pattern.test(replacement)) ||
          replacement === code ||
          !source.startsWith("https://")
        }
      >
        Lưu tiêu chuẩn
      </button>
    </form>
  );
}

function App({ initial }: { initial: DB }) {
  const [db, setDB] = useState(initial),
    [view, setView] = useState(0),
    [id, select] = useState(""),
    [tab, choose] = useState(0);
  const [menu, toggle] = useState(false),
    [modal, pop] = useState(""),
    [ref, focus] = useState<Ref>(),
    [search, query] = useState(""),
    [filter, apply] = useState(""),
    [toast, msg] = useState(""),
    [showAll, all] = useState(false),
    [err, error] = useState(false);
  const rows = useMemo(
    () =>
      db.bids.map((b) => {
        const a = audit(b, db.standards),
          p = b.sample ? db.sampleProfile : db.profile;
        return { b, p, a, c: assess(b, p), status: status(b, a) };
      }),
    [db],
  );
  const chosen = rows.find((x) => x.b.id === id),
    recent = rows[0];
  const visible = rows.filter(
    (x) =>
      norm(x.b.name + " " + x.b.code + " " + x.b.location).includes(
        norm(search),
      ) &&
      (!filter || filter === x.status),
  );
  const go = (v: number, selected = "", t = 0) => {
    setView(v);
    select(selected);
    choose(t);
    toggle(window.matchMedia("(min-width:1001px)").matches && menu);
    pop("");
    all(false);
    query("");
    apply("");
    window.scrollTo(0, 0);
  };
  const open = (b: Bid) => go(1, b.id, b.docs.bptc ? 2 : b.docs.hsmt ? 1 : 0);
  const close = () => pop("");
  const commit = (data: DB, note = "Đã lưu trên máy") => {
    setDB(data);
    set("workspace-v1", data)
      .then(() => {
        error(false);
        msg(note);
      })
      .catch(() => error(true));
    close();
  };
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => msg(""), 2600);
      return () => clearTimeout(timer);
    }
  }, [toast]);
  const update = (b: Bid, note?: string) =>
    commit({ ...db, bids: [b, ...db.bids.filter((x) => x.id !== b.id)] }, note);
  const show = (r: Ref) => {
    focus(r);
    pop("source");
  };
  const link = (b: Bid, r: Ref) => (
    <button className="link" onClick={() => show(r)}>
      <FileText />
      {cite(b, r)}
      <ArrowUpRight />
    </button>
  );
  const newButton = (
    <button className="primary" onClick={() => pop("new")}>
      <Plus />
      Tạo gói thầu
    </button>
  );
  const title = (name: string, action?: ReactNode, desc?: string) => (
    <div className="row heading">
      <div>
        <h1>{name}</h1>
        {desc && <p>{desc}</p>}
      </div>
      {action}
    </div>
  );
  const projects = (
    <section className="card list">
      <div className="row tools">
        <h2>{view === 0 ? "Gói thầu gần đây" : "Danh sách gói thầu"}</h2>
        <div className="actions">
          <div className="search">
            <Search />
            <input
              aria-label="Tìm gói thầu"
              placeholder="Tìm gói thầu..."
              value={search}
              onChange={(e) => query(e.target.value)}
            />
          </div>
          <label className="filter">
            <SlidersHorizontal />
            <select
              aria-label="Lọc trạng thái"
              value={filter}
              onChange={(e) => apply(e.target.value)}
            >
              <option value="">Trạng thái</option>
              {["Sàng lọc", "Đang rà soát", "Đã rà soát", "Thiếu dữ liệu"].map(
                (t) => (
                  <option key={t}>{t}</option>
                ),
              )}
            </select>
          </label>
        </div>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {[
                "Tên gói thầu",
                "Hạn nộp",
                "Mức phù hợp",
                "Cảnh báo",
                "Trạng thái",
                "",
              ].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible
              .slice(0, view === 0 ? 5 : undefined)
              .map(({ b, c, a, status: s }) => {
                const Icon =
                  [Construction, School, Waypoints, Factory, Hospital][
                    Number(b.id.replace("sample", ""))
                  ] || HardHat;
                return (
                  <tr key={b.id} onClick={() => open(b)}>
                    <td>
                      <button className="project">
                        <span className="tile">
                          <Icon />
                        </span>
                        <span>
                          {b.name}
                          <small>
                            {b.code}
                            {b.sample ? "  ·  Mẫu" : ""}
                          </small>
                        </span>
                      </button>
                    </td>
                    <td>{format(b.date)}</td>
                    <td>
                      {c.score === null ? (
                        "—"
                      ) : (
                        <div className={"meter " + (c.score < 70 ? "low" : "")}>
                          <b>{c.score}%</b>
                          <span>
                            <i style={{ width: c.score + "%" }} />
                          </span>
                        </div>
                      )}
                    </td>
                    <td>
                      {!b.docs.bptc ? (
                        "—"
                      ) : a.pending.length ? (
                        <b className="inline orange">
                          <TriangleAlert />
                          {a.pending.length}
                        </b>
                      ) : (
                        <span className="inline green">
                          <CheckCircle2 />0
                        </span>
                      )}
                    </td>
                    <td>
                      <span
                        className={
                          "chip " +
                          (s === "Sàng lọc"
                            ? "blue"
                            : a.incomplete
                              ? "pink"
                              : a.pending.length
                                ? "gold"
                                : "mint")
                        }
                      >
                        {s}
                      </span>
                    </td>
                    <td>
                      <ChevronRight />
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
      {!visible.length && empty()}
      {view === 0 && (
        <button className="more" onClick={() => go(1)}>
          Xem tất cả gói thầu <ArrowRight />
        </button>
      )}
    </section>
  );
  const pendingBids = rows
    .filter(({ a }) => a.pending.length > 0)
    .sort((left, right) => right.a.pending.length - left.a.pending.length);
  const dashboard = (
    <>
      {title("Tổng quan đấu thầu", newButton)}
      {recent && (
        <div className="overview">
          <div className="hero">
            <div>
              <div className="eyebrow">
                <History />
                GÓI THẦU GẦN NHẤT
              </div>
              <h2>{recent.b.name}</h2>
              <div className="facts">
                <span>
                  <BriefcaseBusiness />
                  {recent.b.code}
                </span>
                {recent.b.location && (
                  <span>
                    <MapPin />
                    {recent.b.location}
                  </span>
                )}
                <span>
                  <CalendarDays />
                  Hạn nộp {format(recent.b.date)}
                </span>
              </div>
              <button className="resume" onClick={() => open(recent.b)}>
                {recent.b.docs.bptc ? "Tiếp tục rà soát" : "Mở gói thầu"}
                <ArrowRight />
              </button>
            </div>
          </div>
          {pendingBids.length > 0 && (
            <section className="card priority">
              <h2>Cần xử lý</h2>
              <p>Số cảnh báo mở theo gói thầu</p>
              <div className="priority-list">
                {pendingBids.map(({ b, a }) => (
                  <button key={b.id} onClick={() => go(1, b.id, 2)}>
                    <span>{b.name}</span>
                    <strong>{a.pending.length}</strong>
                    <ChevronRight />
                    <meter
                      aria-label="Số cảnh báo mở"
                      min={0}
                      max={pendingBids[0].a.pending.length}
                      value={a.pending.length}
                    />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
      <div className="metrics">
        {["Tổng gói thầu", "Đạt năng lực", "Cảnh báo mở", "Đã rà soát"].map(
          (s, i) => {
            const Icon = [Layers, ClipboardCheck, TriangleAlert, FileCheck2][i];
            return (
              <div className="card metric" key={s}>
                <span
                  className={"tile " + ["blue", "mint", "gold", "purple"][i]}
                >
                  <Icon />
                </span>
                <div>
                  <p>{s}</p>
                  <strong>
                    {
                      [
                        rows.length,
                        rows.filter((x) => x.c.result === "Đạt").length,
                        rows.reduce((n, x) => n + x.a.pending.length, 0),
                        rows.filter((x) => x.status === "Đã rà soát").length,
                      ][i]
                    }
                  </strong>
                </div>
              </div>
            );
          },
        )}
      </div>
      {projects}
    </>
  );
  function detail({ b, a, c, p }: typeof recent) {
    const scope = b.sample ? "sample" : "real";
    const capacity = db.reviewCapacity?.[scope];
    const replace = (k: Kind, d?: Doc) => {
      if (
        (b.docs[k] || Object.keys(b.reviews).length) &&
        !confirm(
          "Cập nhật tài liệu sẽ xóa kết quả duyệt và quyết định cũ. Tiếp tục?",
        )
      )
        return;
      const docs = { ...b.docs };
      if (d) docs[k] = d;
      else delete docs[k];
      update(
        {
          ...b,
          docs,
          reviews: {},
          decision: undefined,
          site:
            k === "hsmt" && b.site
              ? changeSite(b.site, {
                  source: "",
                  page: "",
                  clause: "",
                  verified: false,
                  checked: false,
                })
              : b.site,
        },
        "Đã cập nhật và đối chiếu tài liệu",
      );
    };
    return (
      <>
        <button className="back" onClick={() => go(1)}>
          <ChevronLeft />
          Danh sách gói thầu
        </button>
        {title(
          b.name,
          <div className="actions">
            <button
              title="Chỉnh sửa gói thầu"
              className="btn"
              onClick={() => pop("edit")}
            >
              <Pencil />
            </button>
            <button
              className="btn red"
              title="Xóa gói thầu"
              onClick={() => {
                if (
                  confirm("Xóa gói thầu và toàn bộ dữ liệu liên quan trên máy?")
                ) {
                  commit(
                    { ...db, bids: db.bids.filter((x) => x.id !== id) },
                    "Đã xóa gói thầu",
                  );
                  go(1);
                }
              }}
            >
              <Trash2 />
            </button>
            <button
              className="btn"
              onClick={() => {
                if (
                  confirm(
                    "Báo cáo nội bộ có thể chứa mã gói khác, lịch máy, giá và quỹ giờ. Chỉ xuất khi bạn và người nhận được phép xem toàn bộ các gói. Tiếp tục?",
                  )
                )
                  report(b, c, a, p.company, db.bids, capacity);
              }}
            >
              Xuất liên gói
            </button>
            <button
              className="primary"
              onClick={() => report(b, c, a, p.company)}
            >
              <Download />
              Xuất báo cáo
            </button>
          </div>,
          [
            b.code,
            b.location,
            b.grade ? "Cấp " + b.grade : "",
            "Hạn nộp " + format(b.date),
            b.sample ? "Dữ liệu mẫu" : "",
          ]
            .filter(Boolean)
            .join("   ·   "),
        )}
        <div className="tabs">
          {[0, 1, 3, 2].map((i, step) => (
            <button
              className={tab === i ? "active" : ""}
              key={i}
              onClick={() => choose(i)}
            >
              {step > 0 && <b>{step}</b>}
              {tabs[i]}
            </button>
          ))}
        </div>
        {Object.values(b.docs).some((d) => d.pages.some((p) => !p.trim())) && (
          <p className="notice">
            Có trang không đọc được hoặc trống. Hãy kiểm tra bản gốc và bổ sung
            OCR.
          </p>
        )}
        {tab === 3 ? (
          <SitePanel key={b.id} bid={b} update={update} />
        ) : tab === 0 ? (
          <>
            <div className="grid3">
              {kinds.map((k) => {
                const d = b.docs[k];
                return (
                  <section className="card pad stack" key={k}>
                    <span className="tile mint">
                      <FileText />
                    </span>
                    <h3>{labels[k]}</h3>
                    {d ? (
                      <>
                        <strong>{d.name}</strong>
                        <small>
                          {d.pages.length} {d.unit.toLowerCase()} ·{" "}
                          {k.toUpperCase()}
                        </small>
                        <div className="actions">
                          <button
                            className="link"
                            onClick={() =>
                              show({ kind: k, page: 1, text: "", section: "" })
                            }
                          >
                            <Eye />
                            Xem
                          </button>
                          <button
                            title="Tải văn bản"
                            onClick={() => save(k + ".txt", d.pages.join("\f"))}
                          >
                            <Download />
                          </button>
                          <button
                            className="red"
                            title="Gỡ tệp"
                            onClick={() => replace(k)}
                          >
                            <Trash2 />
                          </button>
                        </div>
                      </>
                    ) : (
                      <p>Chưa có tài liệu</p>
                    )}
                    <UploadBox kind={k} done={(d) => replace(k, d)} />
                  </section>
                );
              })}
            </div>
            <div className="row pad">
              <small>
                PDF có văn bản, DOCX, TXT, CSV · Tối đa 50 MB mỗi tệp. Chỉ lưu
                nội dung đã trích xuất.
              </small>
              <button className="primary" onClick={() => choose(1)}>
                Sàng lọc năng lực
                <ArrowRight />
              </button>
            </div>
          </>
        ) : tab === 1 ? (
          <div className="stack">
            <div className="card pad row">
              <div>
                <small>MỨC PHÙ HỢP</small>
                <h2 className="score">
                  {c.score === null ? "—" : c.score + "%"} · {c.result}
                </h2>
                <p>
                  {c.passed}/{c.checks.length} tiêu chí nhận diện đạt yêu cầu
                </p>
              </div>
              <button className="btn" onClick={() => pop("profile")}>
                <Building2 />
                {p.company || "Nhập năng lực doanh nghiệp"}
                <Pencil />
              </button>
            </div>
            {c.checks.length ? (
              <div className="card scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        "Tiêu chí",
                        "Yêu cầu",
                        "Năng lực",
                        "Đánh giá",
                        "Nguồn",
                      ].map((s) => (
                        <th key={s}>{s}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {c.checks.map((x, i) => (
                      <tr key={i}>
                        <td>{x.label}</td>
                        <td>{x.required}</td>
                        <td>{x.actual}</td>
                        <td>
                          <span
                            className={"chip " + (x.pass ? "mint" : "gold")}
                          >
                            {x.pass === null
                              ? "Cần kiểm tra"
                              : x.pass
                                ? "Đạt"
                                : x.joint
                                  ? "Cần liên danh"
                                  : "Không đạt"}
                          </span>
                        </td>
                        <td>{link(b, x.ref)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <button className="btn" onClick={() => choose(0)}>
                Chưa nhận diện được tiêu chí · Kiểm tra HSMT
              </button>
            )}
            <small>
              Điểm theo tỷ lệ tiêu chí đạt. Xác minh các điều kiện chưa trích
              xuất và khả năng liên danh với HSMT gốc. Người phụ trách quyết
              định dự thầu.
            </small>
            <PlanningPanel bid={b} all={db.bids} update={update} />
            <PreparationPanel
              bid={b}
              all={db.bids}
              update={update}
              capacity={capacity}
              setCapacity={(value) =>
                commit(
                  {
                    ...db,
                    reviewCapacity: { ...db.reviewCapacity, [scope]: value },
                  },
                  "Đã lưu quỹ giờ",
                )
              }
            />
            <div className="row">
              <select
                aria-label="Quyết định"
                className="btn"
                value={b.decision || ""}
                onChange={(e) => update({ ...b, decision: e.target.value })}
              >
                <option value="">Ghi nhận quyết định</option>
                <option>Go · Tham gia</option>
                <option>No-Go · Không tham gia</option>
                <option>Xem xét liên danh</option>
              </select>
              <button className="primary" onClick={() => choose(2)}>
                Rà soát BPTC
                <ArrowRight />
              </button>
            </div>
          </div>
        ) : !b.docs.bptc ? (
          <button className="primary" onClick={() => choose(0)}>
            <Upload />
            Nạp biện pháp thi công
          </button>
        ) : (
          <div className="review">
            <div className="stack">
              <div className="row">
                <h2>{a.pending.length} cảnh báo cần xử lý</h2>
                <button className="link" onClick={() => all(!showAll)}>
                  {showAll
                    ? "Chỉ xem cảnh báo mở"
                    : "Tất cả (" + a.issues.length + ")"}
                </button>
              </div>
              {a.issues.length > 0 && (
                <div className="review-progress">
                  <span>
                    Đã xử lý {a.issues.length - a.pending.length}/
                    {a.issues.length}
                  </span>
                  <progress
                    aria-label="Tiến độ xử lý"
                    max={a.issues.length}
                    value={a.issues.length - a.pending.length}
                  />
                </div>
              )}
              {(!b.location.trim() ||
                !b.grade.trim() ||
                !a.coverage.length) && (
                <p className="notice">
                  Thiếu{" "}
                  {[
                    !b.location.trim() && "địa điểm",
                    !b.grade.trim() && "cấp công trình",
                    !a.coverage.length && "hạng mục BOQ",
                  ]
                    .filter(Boolean)
                    .join(", ")}
                  . Kiểm tra chưa đầy đủ.
                </p>
              )}
              {(showAll ? a.issues : a.pending).map((x) => (
                <article key={x.id} className="card pad stack">
                  <div className="row">
                    <span
                      className={
                        "chip " + (x.level === "Cao" ? "pink" : "gold")
                      }
                    >
                      Mức {x.level.toLowerCase()}
                    </span>
                    {link(b, x.ref)}
                  </div>
                  <h3>{x.title}</h3>
                  <p>{x.detail}</p>
                  <blockquote>{x.ref.text}</blockquote>
                  {x.related && (
                    <div className="actions">
                      Đối chiếu {link(b, x.related)}
                    </div>
                  )}
                  <form
                    className="actions"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const data = new FormData(e.currentTarget);
                      update({
                        ...b,
                        reviews: {
                          ...b.reviews,
                          [x.id]: {
                            state: String(data.get("state")),
                            note: String(data.get("note")),
                            at: new Date().toLocaleString("vi-VN"),
                          },
                        },
                      });
                    }}
                  >
                    <input
                      name="note"
                      aria-label="Ghi chú"
                      placeholder="Ghi chú kỹ sư..."
                      defaultValue={b.reviews[x.id]?.note}
                    />
                    <select
                      name="state"
                      aria-label="Trạng thái cảnh báo"
                      className="btn"
                      defaultValue={b.reviews[x.id]?.state || "Cần sửa"}
                    >
                      <option>Cần sửa</option>
                      <option>Đã xử lý</option>
                      <option>Bỏ qua</option>
                    </select>
                    <button className="btn">
                      <Check />
                      Lưu
                    </button>
                  </form>
                  {b.reviews[x.id] && (
                    <small>
                      {b.reviews[x.id].state} · {b.reviews[x.id].at}
                    </small>
                  )}
                </article>
              ))}
              {!(showAll ? a.issues : a.pending).length && (
                <div className="card pad">
                  Không có cảnh báo mở trong phần đã kiểm tra. Vẫn cần đối chiếu
                  hồ sơ gốc.
                </div>
              )}
            </div>
            <div className="stack">
              <section className="card pad stack">
                <h3>Đối chiếu BOQ</h3>
                <p>
                  Tìm thấy mô tả cho {a.coverage.filter((x) => x.match).length}/
                  {a.coverage.length} hạng mục
                </p>
                {a.coverage.map((x) => (
                  <div key={x.name} className="stack item">
                    <b className="inline">
                      {x.match ? (
                        <CheckCircle2 className="green" />
                      ) : (
                        <TriangleAlert className="orange" />
                      )}
                      {x.name}
                    </b>
                    <div className="actions">
                      {link(b, x.ref)}
                      {x.match && link(b, x.match)}
                    </div>
                  </div>
                ))}
                <button className="btn" onClick={() => choose(0)}>
                  <Folder />
                  Quản lý tài liệu
                </button>
              </section>
              <Assistant bid={b} items={a.coverage} show={show} />
            </div>
          </div>
        )}
      </>
    );
  }
  const source = ref && chosen?.b.docs[ref.kind];
  return (
    <div className={menu ? "shell toggle" : "shell"}>
      <div className="shade" onClick={() => toggle(false)} />
      <aside>
        <button className="brand" onClick={() => go(0)}>
          <img src="/logo.svg" />
          BidToSite
        </button>
        <div className="navtitle">KHÔNG GIAN LÀM VIỆC</div>
        {nav.map((n, i) => {
          const Icon = icons[i];
          return (
            <button
              className={"nav " + (view === i ? "selected" : "")}
              key={n}
              onClick={() => go(i)}
            >
              <Icon />
              {n}
              {i === 1 && <span>{rows.length}</span>}
            </button>
          );
        })}
        <div className="line" />
        <div className="navtitle">TRUY CẬP NHANH</div>
        {rows.slice(0, 3).map(({ b }) => (
          <button key={b.id} className="nav quick" onClick={() => open(b)}>
            <Folder />
            <span>{b.name}</span>
          </button>
        ))}
        <div className="grow" />
        <button className="nav" onClick={() => pop("settings")}>
          <Settings2 />
          Cài đặt dữ liệu
        </button>
        <div className="line" />
        <button className="profile" onClick={() => go(2)}>
          <span className="avatar">
            <HardHat />
          </span>
          <span>
            {db.profile.company || "Kỹ sư đấu thầu"}
            <small>
              {db.profile.company ? "Kho năng lực" : "Hồ sơ cá nhân"}
            </small>
          </span>
          <ChevronRight />
        </button>
      </aside>
      <main>
        <header className="row">
          <div className="crumb">
            <button title="Thanh điều hướng" onClick={() => toggle(!menu)}>
              <PanelLeft />
            </button>
            <span>Không gian làm việc</span>
            <ChevronRight />
            <b>{nav[view]}</b>
          </div>
          <div className="actions">
            <button className="local" onClick={() => pop("settings")}>
              <ShieldCheck />
              Dữ liệu cục bộ
            </button>
            <button title="Hướng dẫn" onClick={() => pop("help")}>
              <CircleHelp />
            </button>
          </div>
        </header>
        <div className="content">
          {err && (
            <p className="notice">
              Không lưu được dữ liệu. Kiểm tra dung lượng trình duyệt trước khi
              thoát.
            </p>
          )}
          {chosen ? (
            detail(chosen)
          ) : view === 0 ? (
            dashboard
          ) : view === 1 ? (
            <>
              {title(nav[1], newButton)}
              {projects}
            </>
          ) : view === 2 ? (
            <>
              {title(
                nav[2],
                undefined,
                "Hồ sơ thật được tách riêng khỏi dữ liệu mẫu.",
              )}
              <section className="card pad form">
                <ProfileForm
                  profile={db.profile}
                  submit={(profile) => commit({ ...db, profile })}
                />
              </section>
            </>
          ) : (
            <>
              {title(
                "Danh mục tiêu chuẩn",
                <button className="primary" onClick={() => pop("std")}>
                  <Plus />
                  Thêm tiêu chuẩn
                </button>,
                "Danh mục cục bộ có phạm vi giới hạn. Thêm lại cùng số hiệu để cập nhật thông tin.",
              )}
              <div className="card scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Số hiệu</th>
                      <th>Trạng thái</th>
                      <th>Thay thế bằng</th>
                      <th>Nguồn</th>
                    </tr>
                  </thead>
                  <tbody>
                    {db.standards.map((s) => (
                      <tr key={s.code}>
                        <td>{s.code}</td>
                        <td>
                          {s.replacement ? "Đã thay thế" : "Còn hiệu lực"}
                        </td>
                        <td>{s.replacement || "—"}</td>
                        <td>
                          <a target="_blank" rel="noreferrer" href={s.source}>
                            Tra cứu ↗
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </main>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
      {modal && (
        <Modal
          close={close}
          title={
            (
              {
                new: "Tạo gói thầu",
                edit: "Thông tin gói thầu",
                profile: "Kho năng lực" + (chosen?.b.sample ? " mẫu" : ""),
                source: source?.name,
                settings: "Dữ liệu trên máy",
                help: "Hướng dẫn rà soát",
                std: "Cập nhật tiêu chuẩn",
              } as Record<string, string>
            )[modal]
          }
        >
          {(modal === "new" || modal === "edit") && (
            <ProjectForm
              initial={modal === "edit" ? chosen?.b : undefined}
              submit={(b) => {
                update(b);
                open(b);
              }}
            />
          )}
          {modal === "profile" && chosen && (
            <ProfileForm
              profile={chosen.p}
              submit={(p) =>
                commit({
                  ...db,
                  [chosen.b.sample ? "sampleProfile" : "profile"]: p,
                })
              }
            />
          )}
          {modal === "std" && (
            <StandardForm
              done={(s) =>
                commit({
                  ...db,
                  standards: [
                    s,
                    ...db.standards.filter((x) => x.code !== s.code),
                  ],
                })
              }
            />
          )}
          {modal === "source" && source && ref && (
            <div className="stack">
              <div className="row">
                <button
                  disabled={ref.page === 1}
                  onClick={() => focus({ ...ref, page: ref.page - 1 })}
                >
                  <ChevronLeft />
                </button>
                {source.unit} {ref.page} / {source.pages.length}
                <button
                  disabled={ref.page === source.pages.length}
                  onClick={() => focus({ ...ref, page: ref.page + 1 })}
                >
                  <ChevronRight />
                </button>
              </div>
              <div className="page" key={ref.page}>
                {source.pages[ref.page - 1].split("\n").map((s, i) => (
                  <div key={i}>
                    {s.trim() === ref.text && ref.text ? (
                      <mark
                        ref={(el) => {
                          el?.scrollIntoView({ block: "center" });
                        }}
                      >
                        {s}
                      </mark>
                    ) : (
                      s
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          {modal === "settings" && (
            <div className="stack">
              <p>
                Văn bản, năng lực và ghi chú được lưu trong IndexedDB của trình
                duyệt này, không mã hóa riêng. Xóa dữ liệu trang sẽ làm mất hồ
                sơ. Chỉ gửi trích đoạn đến dịch vụ AI khi bạn xác nhận và máy
                chủ đã cấu hình.
              </p>
              <button
                className="btn"
                onClick={() => {
                  if (
                    confirm(
                      "Thay các gói mẫu và ghi chú mẫu bằng dữ liệu ban đầu?",
                    )
                  ) {
                    commit(
                      {
                        ...db,
                        bids: [
                          ...db.bids.filter((x) => !x.sample),
                          ...seed().bids,
                        ],
                        sampleProfile: seed().sampleProfile,
                      },
                      "Đã khôi phục bộ mẫu",
                    );
                    go(0);
                  }
                }}
              >
                Khôi phục bộ mẫu ban đầu
              </button>
              <button
                className="btn"
                onClick={() => {
                  if (confirm("Xóa các gói mẫu và ghi chú của chúng?")) {
                    commit({
                      ...db,
                      bids: db.bids.filter((x) => !x.sample),
                      sampleProfile: seed().sampleProfile,
                    });
                    go(0);
                  }
                }}
              >
                Ẩn và xóa gói mẫu
              </button>
              <button
                className="btn red"
                onClick={() => {
                  if (
                    confirm(
                      "Xóa toàn bộ hồ sơ, quyết định, tiêu chuẩn tự nhập và ghi chú?",
                    )
                  ) {
                    commit({ ...seed(), profile: blank, bids: [] });
                    go(0);
                  }
                }}
              >
                Xóa toàn bộ dữ liệu
              </button>
            </div>
          )}
          {modal === "help" && (
            <div className="stack">
              <h3>1. Khai báo năng lực</h3>
              <p>
                Nhập doanh thu ba năm gần nhất, hợp đồng cùng loại, kinh nghiệm
                và chứng chỉ tại Kho năng lực.
              </p>
              <h3>2. Sàng lọc HSMT</h3>
              <p>
                Tạo gói thầu, chọn PDF có lớp chữ, DOCX, TXT hoặc CSV. Kiểm tra
                các dòng như “Doanh thu bình quân 3 năm tối thiểu 50 tỷ đồng” và
                “Chứng chỉ: Giám sát hạng II”.
              </p>
              <h3>3. Kiểm tra trước khi nộp</h3>
              <p>
                Trong Tài liệu, nạp BOQ và BPTC. Dùng “Hạng mục: Tên công tác”
                cho mỗi dòng BOQ. Bấm nguồn để xem văn bản, lưu quyết định rồi
                xuất báo cáo. Sửa trong tệp gốc và nạp lại để kiểm tra.
              </p>
              <small>
                Bản cục bộ dùng quy tắc và tìm kiếm văn bản. DOCX định vị theo
                phần ngắt trang, PDF theo trang. Bảng phức tạp và bản quét có
                thể thiếu dữ liệu.
              </small>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
const root = createRoot(document.getElementById("root")!);
get<DB>("workspace-v1")
  .then((data) => root.render(<App initial={data || seed()} />))
  .catch(() =>
    root.render(
      <p>
        Không mở được IndexedDB. Hãy cho phép lưu dữ liệu trang rồi tải lại.
      </p>,
    ),
  );
