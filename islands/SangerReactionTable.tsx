import { useState } from "preact/hooks";

type ReactionRow = {
  sampleName: string;
  templateType: string;
  resistance: string;
  vectorName: string;
  insertLengthBp: string;
  sampleNotes: string;
  sequencingRequirement: string;
  primerType: string;
  primerName: string;
  primerSequence: string;
};

const templateTypes = ["菌样", "质粒", "PCR未纯化", "PCR已纯化", "其他"];
const sequencingRequirements = ["单向", "双向", "测通"];
const primerTypes = ["通用", "自带", "合成", "暂存"];
const sampleNamePattern = "[A-Za-z0-9._-]{1,64}";
const sampleNameTitle =
  "样本名称只能包含字母、数字、点、下划线和中划线，最长 64 个字符";
const sampleNameRegex = /^[A-Za-z0-9._-]{1,64}$/;

function blankRow(): ReactionRow {
  return {
    sampleName: "",
    templateType: "菌样",
    resistance: "",
    vectorName: "",
    insertLengthBp: "",
    sampleNotes: "",
    sequencingRequirement: "单向",
    primerType: "通用",
    primerName: "",
    primerSequence: "",
  };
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
    .filter((row) => row.sampleName || row.primerName);
}

export default function SangerReactionTable() {
  const [rows, setRows] = useState<ReactionRow[]>(
    Array.from({ length: 8 }, blankRow),
  );
  const [uploadError, setUploadError] = useState("");

  function updateRow(index: number, key: keyof ReactionRow, value: string) {
    setRows((current) =>
      current.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [key]: value } : row
      )
    );
  }

  function updateSampleName(index: number, input: HTMLInputElement) {
    input.setCustomValidity(
      !input.value || sampleNameRegex.test(input.value) ? "" : sampleNameTitle,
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
    <div class="sams-reaction-editor">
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
          href="/orderdetail.xlsx"
          class="sams-btn sams-btn-ghost"
          download="orderdetail.xlsx"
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
                    required={index === 0}
                    pattern={sampleNamePattern}
                    title={sampleNameTitle}
                    onInput={(event) =>
                      updateSampleName(index, event.currentTarget)}
                  />
                </td>
                <td>
                  <select
                    name={`reaction_template_type_${index}`}
                    class="sams-select"
                    value={row.templateType}
                    required={index === 0}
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
                    required={index === 0}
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
                    required={index === 0}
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
                    required={index === 0}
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
                    disabled={rows.length === 1}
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
