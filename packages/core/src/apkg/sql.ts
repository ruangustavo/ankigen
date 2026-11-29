import type { SqlJsStatic } from "sql.js";
import initSqlJs from "sql.js/dist/sql-wasm-inline.js";

export type WasmSource = WebAssembly.Module | ArrayBuffer;

let embeddedSql: Promise<SqlJsStatic> | null = null;

function instantiateFrom(wasmModule: WebAssembly.Module): Promise<SqlJsStatic> {
  return initSqlJs({
    instantiateWasm(imports, receiveInstance) {
      void WebAssembly.instantiate(wasmModule, imports).then((instance) => receiveInstance(instance));

      return {};
    },
  });
}

export function loadSql(wasm: WasmSource | null): Promise<SqlJsStatic> {
  if (wasm instanceof WebAssembly.Module) return instantiateFrom(wasm);

  if (wasm !== null) return initSqlJs({ wasmBinary: wasm });

  embeddedSql ??= initSqlJs();

  return embeddedSql;
}
