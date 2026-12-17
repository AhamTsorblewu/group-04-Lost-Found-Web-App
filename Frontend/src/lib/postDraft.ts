// The listing being written, kept in memory between the form and its preview.
// Never written to storage: it can hold the expected answer, and a reload simply clears it.
import type { Category, ItemType } from "../types/api";

export type PostDraft = {
  type: ItemType;
  title: string;
  category: Category | "";
  date: string;
  location: string;
  description: string;
  question: string;
  answer: string;
  files: File[];
};

let draft: PostDraft | null = null;

export const getDraft = () => draft;
export const setDraft = (next: PostDraft) => {
  draft = next;
};
export const clearDraft = () => {
  draft = null;
};
