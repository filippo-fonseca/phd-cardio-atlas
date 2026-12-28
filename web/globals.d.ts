declare const FIREBASE_WEB_KEY: string;
declare function panel(title: string, body: string, back?: string): void;
declare function lab(id: string, path: string, tab: number): void;
declare function mount(
  data: import("../lib/model.js").Data,
  states: unknown,
): void;
declare function esc(text: unknown): string;
declare function toast(text: string): void;
declare function download(name: string, data: string, type: string): void;
declare function op(values: Record<string, string>, selected?: unknown): string;
declare function icon(k: string, n?: number): string;
declare function logos(
  s: import("../lib/model.js").Data["schools"][string] & { id: string },
): string;
declare function match(search: string, ...fields: string[]): boolean;
