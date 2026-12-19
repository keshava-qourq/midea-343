import type { SlotTheme } from "./types";

export const slotTheme: SlotTheme = {
  AuthForm: {
    error: "text-[12px] text-red-600",
    field: "flex flex-col gap-1.5",
    form: "flex flex-col gap-4",
    input:
      "h-10 w-full px-3 text-[14px] bg-[var(--brand-bg)] text-[var(--brand-fg)] placeholder:text-[var(--brand-fg-muted)] border border-[var(--brand-border)] rounded-[1px] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none hover:border-[var(--brand-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)] focus-visible:border-[var(--brand-accent)]",
    label: "text-[12px] font-medium text-[var(--brand-fg-muted)]",
    link: "text-[12px] text-[var(--brand-accent)] underline underline-offset-2 transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none hover:text-[var(--brand-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)]",
    notice:
      "mt-4 p-3 text-[12px] text-[var(--brand-fg-muted)] bg-[var(--brand-bg)] border border-[var(--brand-border)] rounded-[1px]",
    root: "w-full max-w-[400px] mx-auto p-6 bg-[var(--brand-surface)] border border-[var(--brand-border)] rounded-[1px] font-[family-name:var(--brand-font-body)] text-[var(--brand-fg)]",
    sso: "flex flex-col gap-2 mt-4 pt-4 border-t border-[var(--brand-border)]",
    ssoButton:
      "h-10 w-full px-4 text-[14px] bg-[var(--brand-surface)] text-[var(--brand-fg)] border border-[var(--brand-border)] rounded-[1px] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none hover:bg-[var(--brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)]",
    submit:
      "h-10 w-full px-4 text-[14px] font-medium bg-[var(--brand-primary)] text-[var(--brand-bg)] border border-[var(--brand-primary)] rounded-[1px] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none hover:bg-[var(--brand-accent)] hover:border-[var(--brand-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)] focus-visible:ring-offset-2",
    title:
      "text-[20px] font-semibold mb-4 font-[family-name:var(--brand-font-heading)] text-[var(--brand-fg)]",
  },
  DataForm: {
    actions: "flex items-center justify-end gap-3 pt-4 border-t border-[var(--brand-border)]",
    checkbox:
      "h-4 w-4 accent-[var(--brand-accent)] bg-[var(--brand-bg)] border border-[var(--brand-border)] rounded-[1px] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none hover:border-[var(--brand-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)]",
    error: "text-[12px] text-red-600",
    field: "flex flex-col gap-1.5",
    input:
      "h-10 w-full px-3 text-[14px] bg-[var(--brand-bg)] text-[var(--brand-fg)] placeholder:text-[var(--brand-fg-muted)] border border-[var(--brand-border)] rounded-[1px] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none hover:border-[var(--brand-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)] focus-visible:border-[var(--brand-accent)]",
    label: "text-[12px] font-medium text-[var(--brand-fg-muted)]",
    notice:
      "p-3 text-[12px] text-[var(--brand-fg-muted)] bg-[var(--brand-bg)] border border-[var(--brand-border)] rounded-[1px]",
    root: "w-full max-w-[1280px] mx-auto p-6 bg-[var(--brand-surface)] border border-[var(--brand-border)] rounded-[1px] font-[family-name:var(--brand-font-body)] text-[var(--brand-fg)] flex flex-col gap-4",
    select:
      "h-10 w-full px-3 text-[14px] bg-[var(--brand-bg)] text-[var(--brand-fg)] border border-[var(--brand-border)] rounded-[1px] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none hover:bg-[var(--brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)] focus-visible:border-[var(--brand-accent)]",
    submit:
      "h-10 px-4 text-[14px] font-medium bg-[var(--brand-primary)] text-[var(--brand-bg)] border border-[var(--brand-primary)] rounded-[1px] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none hover:bg-[var(--brand-accent)] hover:border-[var(--brand-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)] focus-visible:ring-offset-2",
    textarea:
      "w-full min-h-24 p-3 text-[14px] bg-[var(--brand-bg)] text-[var(--brand-fg)] placeholder:text-[var(--brand-fg-muted)] border border-[var(--brand-border)] rounded-[1px] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none hover:border-[var(--brand-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)] focus-visible:border-[var(--brand-accent)]",
  },
  DataList: {
    action:
      "h-8 px-3 text-[12px] bg-[var(--brand-surface)] text-[var(--brand-fg)] border border-[var(--brand-border)] rounded-full transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none hover:bg-[var(--brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)]",
    badge:
      "inline-flex items-center px-3 py-1 text-[12px] rounded-full bg-[var(--brand-accent)] text-[var(--brand-bg)]",
    empty: "p-12 text-center text-[14px] text-[var(--brand-fg-muted)]",
    error: "p-4 text-[14px] text-red-600",
    image:
      "h-10 w-10 object-cover rounded-[1px] border border-[var(--brand-border)] bg-[var(--brand-bg)]",
    item: "flex items-center gap-3 p-4 transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none hover:bg-[var(--brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)]",
    itemMeta: "ml-auto text-[12px] text-[var(--brand-fg-muted)]",
    itemSubtitle: "text-[12px] text-[var(--brand-fg-muted)]",
    itemTitle:
      "text-[14px] font-medium text-[var(--brand-fg)] font-[family-name:var(--brand-font-heading)]",
    list: "flex flex-col divide-y divide-[var(--brand-border)] border-t border-[var(--brand-border)]",
    root: "w-full max-w-[1280px] mx-auto bg-[var(--brand-surface)] border border-[var(--brand-border)] rounded-[1px] font-[family-name:var(--brand-font-body)] text-[var(--brand-fg)]",
    search:
      "h-10 w-full px-3 text-[14px] bg-[var(--brand-bg)] text-[var(--brand-fg)] placeholder:text-[var(--brand-fg-muted)] border border-[var(--brand-border)] rounded-[1px] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none hover:border-[var(--brand-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)] focus-visible:border-[var(--brand-accent)]",
    skeleton:
      "h-10 w-full my-2 bg-[var(--brand-hover)] rounded-[1px] animate-pulse motion-reduce:animate-none",
  },
  DataTable: {
    cell: "px-4 py-3 text-[14px] text-[var(--brand-fg)] align-middle",
    empty: "px-4 py-12 text-center text-[14px] text-[var(--brand-fg-muted)]",
    error: "px-4 py-3 text-[14px] text-red-600",
    filter:
      "h-10 px-3 text-[14px] bg-[var(--brand-bg)] text-[var(--brand-fg)] border border-[var(--brand-border)] rounded-[1px] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none hover:bg-[var(--brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)]",
    head: "bg-[var(--brand-bg)] border-b border-[var(--brand-border)]",
    headCell:
      "px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-wide text-[var(--brand-fg-muted)] font-[family-name:var(--brand-font-heading)]",
    pageButton:
      "h-8 min-w-8 px-3 text-[12px] bg-[var(--brand-surface)] text-[var(--brand-fg)] border border-[var(--brand-border)] rounded-[1px] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none hover:bg-[var(--brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)]",
    pagination:
      "flex items-center justify-end gap-2 p-4 border-t border-[var(--brand-border)] text-[12px] text-[var(--brand-fg-muted)]",
    root: "w-full max-w-[1280px] mx-auto bg-[var(--brand-surface)] border border-[var(--brand-border)] rounded-[1px] text-[14px] font-[family-name:var(--brand-font-body)] text-[var(--brand-fg)]",
    row: "border-b border-[var(--brand-border)] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none hover:bg-[var(--brand-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)]",
    search:
      "h-10 w-64 px-3 text-[14px] bg-[var(--brand-bg)] text-[var(--brand-fg)] placeholder:text-[var(--brand-fg-muted)] border border-[var(--brand-border)] rounded-[1px] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none hover:border-[var(--brand-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)] focus-visible:border-[var(--brand-accent)]",
    skeleton:
      "h-4 w-full my-3 bg-[var(--brand-hover)] rounded-[1px] animate-pulse motion-reduce:animate-none",
    table: "w-full border-collapse text-[14px]",
    toolbar: "flex items-center justify-between gap-3 p-4 border-b border-[var(--brand-border)]",
  },
};
