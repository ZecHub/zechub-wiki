export interface OmgInitInput {
  module_or_path?: BufferSource | RequestInfo | URL | Response | WebAssembly.Module;
}

export default function init(
  module_or_path?: OmgInitInput | Promise<OmgInitInput>,
): Promise<unknown>;

export function labels(): string;
export function content_free_state(): string;
export function plan(
  request: string,
  layout: string,
  orders: number,
  label_cap: number,
): string;
export function plan_second(
  request: string,
  layout: string,
  orders: number,
  label_cap: number,
  rows: string,
  temperature: number,
  baseline_rows?: string | null,
): string;
export function answer(
  request: string,
  layout: string,
  orders: number,
  label_cap: number,
  rows: string,
  rows2: string | null | undefined,
  temperature: number,
  model: string,
  input_tokens: number,
  baseline_rows?: string | null,
  baseline_rows2?: string | null,
): string;
export function render(request: string, layout: string): string;
