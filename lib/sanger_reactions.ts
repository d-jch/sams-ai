export type SangerReactionInput<TInsertLength = number | string | undefined> = {
  sampleName: string;
  templateType: string;
  resistance?: string;
  vectorName?: string;
  insertLengthBp?: TInsertLength;
  sampleNotes?: string;
  sequencingRequirement: string;
  primerType: string;
  primerName: string;
  primerSequence?: string;
};

export const SANGER_SAMPLE_NAME_PATTERN = "[A-Za-z0-9._-]{1,64}";
export const SANGER_SAMPLE_NAME_TITLE =
  "样本名称只能包含字母、数字、点、下划线和中划线，最长 64 个字符";
export const SANGER_SAMPLE_NAME_REGEX = /^[A-Za-z0-9._-]{1,64}$/;

const DEFAULT_TEMPLATE_TYPE = "菌样";
const DEFAULT_SEQUENCING_REQUIREMENT = "单向";
const DEFAULT_PRIMER_TYPE = "通用";

function normalizeText(value: string | undefined): string {
  return value?.trim() ?? "";
}

function normalizeInsertLength(value: number | string | undefined): string {
  if (value === undefined || value === null || value === "") return "";
  return String(value).trim();
}

export function blankSangerReaction(): SangerReactionInput<string> {
  return {
    sampleName: "",
    templateType: DEFAULT_TEMPLATE_TYPE,
    resistance: "",
    vectorName: "",
    insertLengthBp: "",
    sampleNotes: "",
    sequencingRequirement: DEFAULT_SEQUENCING_REQUIREMENT,
    primerType: DEFAULT_PRIMER_TYPE,
    primerName: "",
    primerSequence: "",
  };
}

export function isSangerReactionActive(
  reaction: SangerReactionInput<number | string | undefined>,
): boolean {
  return normalizeText(reaction.sampleName) !== "" ||
    normalizeText(reaction.resistance) !== "" ||
    normalizeText(reaction.vectorName) !== "" ||
    normalizeInsertLength(reaction.insertLengthBp) !== "" ||
    normalizeText(reaction.sampleNotes) !== "" ||
    normalizeText(reaction.primerName) !== "" ||
    normalizeText(reaction.primerSequence) !== "" ||
    normalizeText(reaction.templateType) !== DEFAULT_TEMPLATE_TYPE ||
    normalizeText(reaction.sequencingRequirement) !==
      DEFAULT_SEQUENCING_REQUIREMENT ||
    normalizeText(reaction.primerType) !== DEFAULT_PRIMER_TYPE;
}

export function filterActiveSangerReactions<
  T extends SangerReactionInput<number | string | undefined>,
>(reactions: T[]): T[] {
  return reactions.filter(isSangerReactionActive);
}
