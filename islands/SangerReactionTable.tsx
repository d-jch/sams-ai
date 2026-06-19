import { useEffect, useRef, useState } from "preact/hooks";
import {
  blankSangerReaction,
  filterActiveSangerReactions,
  isSangerReactionActive,
  SANGER_SAMPLE_NAME_PATTERN,
  SANGER_SAMPLE_NAME_REGEX,
  SANGER_SAMPLE_NAME_TITLE,
  type SangerReactionInput,
} from "../lib/sanger_reactions.ts";

type ReactionRow = SangerReactionInput<string>;

const templateTypes = ["菌样", "质粒", "PCR未纯化", "PCR已纯化", "其他"];
const sequencingRequirements = ["单向", "双向", "测通"];
const primerTypes = ["通用", "自带", "合成", "暂存"];

/**
 * Validate a single active row.
 * - strict=true  (提交): all required fields must be present
 * - strict=false (草稿): only validate format of fields that are filled
 */
function validateRow(
  row: ReactionRow,
  index: number,
  strict: boolean,
): string | null {
  if (!isSangerReactionActive(row)) return null;
  const num = index + 1;

  // Format checks always apply when a value is present
  if (
    row.sampleName.trim() &&
    !SANGER_SAMPLE_NAME_REGEX.test(row.sampleName.trim())
  ) {
    return `第 ${num} 行：样品名称格式不正确，只能包含字母、数字、点、下划线和中划线`;
  }

  // Required-field checks only in strict (submit) mode
  if (strict) {
    if (!row.sampleName.trim()) return `第 ${num} 行：样品名称不能为空`;
    if (!row.templateType) return `第 ${num} 行：请选择样品类型`;
    if (!row.sequencingRequirement) return `第 ${num} 行：请选择测序要求`;
    if (!row.primerType) return `第 ${num} 行：请选择引物类型`;
    if (!row.primerName.trim()) return `第 ${num} 行：引物名称不能为空`;
  }
  return null;
}

function blankRow(): ReactionRow {
  return blankSangerReaction();
}

const textDecoder = new TextDecoder();

function selectedFile(event: Event) {
  return (event.currentTarget as HTMLInputElement).files?.[0] ?? null;
}

function u16(view: DataView, offset: number) {
  return view.getUint16(offset, true);
}

function u32(view: DataView, offset: number) {
  return view.getUint32(offset, true);
}

async function readZipEntries(file: File): Promise<Record<string, string>> {
  const buffer = await file.arrayBuffer();
  const view = new DataView(buffer);
  let eocd = -1;
  for (let i = buffer.byteLength - 22; i >= 0; i--) {
    if (u32(view, i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("无法读取 Excel 文件");

  const entryCount = u16(view, eocd + 10);
  let ptr = u32(view, eocd + 16);
  const entries: Record<string, string> = {};

  for (let i = 0; i < entryCount; i++) {
    if (u32(view, ptr) !== 0x02014b50) break;
    const method = u16(view, ptr + 10);
    const compressedSize = u32(view, ptr + 20);
    const nameLength = u16(view, ptr + 28);
    const extraLength = u16(view, ptr + 30);
    const commentLength = u16(view, ptr + 32);
    const localOffset = u32(view, ptr + 42);
    const name = textDecoder.decode(
      new Uint8Array(buffer, ptr + 46, nameLength),
    );

    const localNameLength = u16(view, localOffset + 26);
    const localExtraLength = u16(view, localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = new Uint8Array(buffer, dataStart, compressedSize);
    let data: ArrayBuffer;

    if (method === 0) {
      data = compressed.slice().buffer;
    } else if (method === 8) {
      const stream = new Blob([compressed]).stream().pipeThrough(
        new DecompressionStream("deflate-raw"),
      );
      data = await new Response(stream).arrayBuffer();
    } else {
      ptr += 46 + nameLength + extraLength + commentLength;
      continue;
    }

    entries[name] = textDecoder.decode(data);
    ptr += 46 + nameLength + extraLength + commentLength;
  }

  return entries;
}

function parseSharedStrings(xml: string): string[] {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  return Array.from(doc.getElementsByTagName("si")).map((node) =>
    node.textContent ?? ""
  );
}

function columnName(ref: string) {
  return ref.replace(/[0-9]/g, "");
}

function cellValue(cell: Element, sharedStrings: string[]) {
  if (cell.getAttribute("t") === "inlineStr") {
    return cell.getElementsByTagName("is")[0]?.textContent ?? "";
  }

  const value = cell.getElementsByTagName("v")[0]?.textContent ?? "";
  if (cell.getAttribute("t") === "s") {
    return sharedStrings[Number(value)] ?? "";
  }
  return value;
}

export async function parseOrderXlsx(file: File): Promise<ReactionRow[]> {
  const entries = await readZipEntries(file);
  const sharedStrings = entries["xl/sharedStrings.xml"]
    ? parseSharedStrings(entries["xl/sharedStrings.xml"])
    : [];
  const sheet = entries["xl/worksheets/sheet1.xml"];
  if (!sheet) throw new Error("Excel 中未找到上传列表工作表");

  const doc = new DOMParser().parseFromString(sheet, "application/xml");
  return Array.from(doc.getElementsByTagName("row"))
    .filter((row) => Number(row.getAttribute("r") ?? "0") > 2)
    .map((row) => {
      const values: Record<string, string> = {};
      Array.from(row.getElementsByTagName("c")).forEach((cell) => {
        values[columnName(cell.getAttribute("r") ?? "")] = cellValue(
          cell,
          sharedStrings,
        ).trim();
      });
      return {
        sampleName: values.A ?? "",
        templateType: values.B || "菌样",
        resistance: values.C ?? "",
        vectorName: values.D ?? "",
        insertLengthBp: values.E ?? "",
        sampleNotes: values.F ?? "",
        sequencingRequirement: values.G || "单向",
        primerType: values.H || "通用",
        primerName: values.I ?? "",
        primerSequence: values.J ?? "",
      };
    })
    .filter((row) => filterActiveSangerReactions([row]).length > 0);
}

function toEditableRow(
  row: SangerReactionInput<number | string | undefined>,
): ReactionRow {
  return {
    sampleName: row.sampleName ?? "",
    templateType: row.templateType ?? "菌样",
    resistance: row.resistance ?? "",
    vectorName: row.vectorName ?? "",
    insertLengthBp:
      row.insertLengthBp === undefined || row.insertLengthBp === null
        ? ""
        : String(row.insertLengthBp),
    sampleNotes: row.sampleNotes ?? "",
    sequencingRequirement: row.sequencingRequirement ?? "单向",
    primerType: row.primerType ?? "通用",
    primerName: row.primerName ?? "",
    primerSequence: row.primerSequence ?? "",
  };
}

type SangerReactionTableProps = {
  initialRows?: SangerReactionInput<number | string | undefined>[];
};

export default function SangerReactionTable(
  { initialRows }: SangerReactionTableProps,
) {
  const [rows, setRows] = useState<ReactionRow[]>(
    initialRows?.length
      ? initialRows.map(toEditableRow)
      : Array.from({ length: 8 }, blankRow),
  );
  const [uploadError, setUploadError] = useState("");
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [draftStatus, setDraftStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  // Intercept parent form submission to validate all active rows
  useEffect(() => {
    const form = containerRef.current?.closest("form");
    if (!form) return;

    function handleSubmit(event: SubmitEvent) {
      const intent = (event.submitter as HTMLButtonElement | null)?.value;
      const strict = intent === "submit";
      const currentRows = rowsRef.current;
      const errors: string[] = [];
      for (let i = 0; i < currentRows.length; i++) {
        const err = validateRow(currentRows[i], i, strict);
        if (err) errors.push(err);
      }
      if (errors.length > 0) {
        event.preventDefault();
        event.stopPropagation();
        setValidationErrors(errors);
        containerRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      } else {
        setValidationErrors([]);
      }
    }

    form.addEventListener("submit", handleSubmit);
    return () => form.removeEventListener("submit", handleSubmit);
  }, []);

  // Attach click handler to the draft save button
  useEffect(() => {
    const form = containerRef.current?.closest("form");
    if (!form) return;
    const btn = form.querySelector<HTMLButtonElement>("#save-draft-btn");
    if (!btn) return;

    async function handleDraftSave() {
      setValidationErrors([]);
      setDraftStatus("");
      setSaving(true);

      try {
        const formData = new FormData(form!);
        // Set intent to draft explicitly
        formData.set("intent", "draft");
        // Update reaction count to current rows
        formData.set("reaction_count", String(rowsRef.current.length));

        const res = await fetch(form!.action || globalThis.location.href, {
          method: "POST",
          headers: { Accept: "application/json" },
          body: formData,
        });

        const data = await res.json();
        if (!res.ok) {
          setDraftStatus("");
          setValidationErrors([data.error || "保存失败"]);
        } else {
          // Store the draft order ID for subsequent saves
          const idInput = form!.querySelector<HTMLInputElement>(
            "#draft_order_id",
          );
          if (idInput) idInput.value = data.orderId;
          setDraftStatus("草稿已保存");
          setValidationErrors([]);
          // Auto-clear status after 3 seconds
          setTimeout(() => setDraftStatus(""), 3000);
        }
      } catch {
        setDraftStatus("");
        setValidationErrors(["网络错误，请重试"]);
      } finally {
        setSaving(false);
      }
    }

    btn.addEventListener("click", handleDraftSave);
    return () => btn.removeEventListener("click", handleDraftSave);
  }, []);

  function updateRow(index: number, key: keyof ReactionRow, value: string) {
    setRows((current) =>
      current.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [key]: value } : row
      )
    );
    setValidationErrors([]);
  }

  function updateSampleName(index: number, input: HTMLInputElement) {
    input.setCustomValidity(
      !input.value || SANGER_SAMPLE_NAME_REGEX.test(input.value)
        ? ""
        : SANGER_SAMPLE_NAME_TITLE,
    );
    updateRow(index, "sampleName", input.value);
  }

  function deleteRow(index: number) {
    setRows((current) => {
      const nextRows = current.filter((_, rowIndex) => rowIndex !== index);
      return nextRows.length ? nextRows : [blankRow()];
    });
  }

  async function handleUpload(file: File | null) {
    if (!file) return;
    try {
      setUploadError("");
      const parsed = await parseOrderXlsx(file);
      setRows(parsed.length ? parsed : [blankRow()]);
    } catch (err) {
      setUploadError((err as Error).message);
    }
  }

  return (
    <div class="sams-reaction-editor" ref={containerRef}>
      <div class="sams-reaction-toolbar">
        <label class="sams-btn sams-btn-secondary">
          批量上传
          <input
            type="file"
            accept=".xlsx"
            style="display: none;"
            onInput={(event) => handleUpload(selectedFile(event))}
            onChange={(event) => handleUpload(selectedFile(event))}
          />
        </label>
        <a
          href="/portal/my-orders/sanger-template.xlsx"
          f-client-nav={false}
          class="sams-btn sams-btn-ghost"
        >
          下载模板
        </a>
        <button
          type="button"
          class="sams-btn sams-btn-ghost"
          onClick={() => setRows((current) => [...current, blankRow()])}
        >
          添加反应
        </button>
        <input type="hidden" name="reaction_count" value={rows.length} />
      </div>
      {uploadError && (
        <div class="sams-alert sams-alert-error">{uploadError}</div>
      )}
      {validationErrors.length > 0 && (
        <div class="sams-alert sams-alert-error">
          <ul style="margin: 0; padding-left: 1.25rem;">
            {validationErrors.map((err) => <li key={err}>{err}</li>)}
          </ul>
        </div>
      )}
      {draftStatus && (
        <div class="sams-alert sams-alert-success">✓ {draftStatus}</div>
      )}
      {saving && <div class="sams-alert">正在保存…</div>}
      <div style="overflow-x: auto;">
        <table class="sams-table sams-reaction-table">
          <thead>
            <tr>
              <th>#</th>
              <th>样品名称 *</th>
              <th>样品类型 *</th>
              <th>抗性</th>
              <th>载体名称</th>
              <th>片段长度</th>
              <th>样品备注</th>
              <th>测序要求 *</th>
              <th>引物类型 *</th>
              <th>引物名称 *</th>
              <th>引物序列</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                <td class="sams-mono">{index + 1}</td>
                <td>
                  <input
                    name={`reaction_sample_name_${index}`}
                    class="sams-input"
                    value={row.sampleName}
                    pattern={SANGER_SAMPLE_NAME_PATTERN}
                    title={SANGER_SAMPLE_NAME_TITLE}
                    onInput={(event) =>
                      updateSampleName(index, event.currentTarget)}
                  />
                </td>
                <td>
                  <select
                    name={`reaction_template_type_${index}`}
                    class="sams-select"
                    value={row.templateType}
                    onInput={(event) =>
                      updateRow(
                        index,
                        "templateType",
                        event.currentTarget.value,
                      )}
                  >
                    {templateTypes.map((type) => (
                      <option value={type} key={type}>{type}</option>
                    ))}
                  </select>
                </td>
                <td>
                  <input
                    name={`reaction_resistance_${index}`}
                    class="sams-input"
                    value={row.resistance}
                    onInput={(event) =>
                      updateRow(index, "resistance", event.currentTarget.value)}
                  />
                </td>
                <td>
                  <input
                    name={`reaction_vector_name_${index}`}
                    class="sams-input"
                    value={row.vectorName}
                    onInput={(event) =>
                      updateRow(index, "vectorName", event.currentTarget.value)}
                  />
                </td>
                <td>
                  <input
                    name={`reaction_insert_length_bp_${index}`}
                    type="number"
                    min="0"
                    class="sams-input"
                    value={row.insertLengthBp}
                    onInput={(event) =>
                      updateRow(
                        index,
                        "insertLengthBp",
                        event.currentTarget.value,
                      )}
                  />
                </td>
                <td>
                  <input
                    name={`reaction_sample_notes_${index}`}
                    class="sams-input"
                    value={row.sampleNotes}
                    onInput={(event) =>
                      updateRow(
                        index,
                        "sampleNotes",
                        event.currentTarget.value,
                      )}
                  />
                </td>
                <td>
                  <select
                    name={`reaction_sequencing_requirement_${index}`}
                    class="sams-select"
                    value={row.sequencingRequirement}
                    onInput={(event) =>
                      updateRow(
                        index,
                        "sequencingRequirement",
                        event.currentTarget.value,
                      )}
                  >
                    {sequencingRequirements.map((type) => (
                      <option value={type} key={type}>{type}</option>
                    ))}
                  </select>
                </td>
                <td>
                  <select
                    name={`reaction_primer_type_${index}`}
                    class="sams-select"
                    value={row.primerType}
                    onInput={(event) =>
                      updateRow(index, "primerType", event.currentTarget.value)}
                  >
                    {primerTypes.map((type) => (
                      <option value={type} key={type}>{type}</option>
                    ))}
                  </select>
                </td>
                <td>
                  <input
                    name={`reaction_primer_name_${index}`}
                    class="sams-input"
                    value={row.primerName}
                    onInput={(event) =>
                      updateRow(index, "primerName", event.currentTarget.value)}
                  />
                </td>
                <td>
                  <input
                    name={`reaction_primer_sequence_${index}`}
                    class="sams-input"
                    value={row.primerSequence}
                    onInput={(event) =>
                      updateRow(
                        index,
                        "primerSequence",
                        event.currentTarget.value,
                      )}
                  />
                </td>
                <td>
                  <button
                    type="button"
                    class="sams-btn sams-btn-danger"
                    aria-label={`删除反应 ${index + 1}`}
                    onClick={() => deleteRow(index)}
                    disabled={rows.length === 1 && !isSangerReactionActive(row)}
                  >
                    删除
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
