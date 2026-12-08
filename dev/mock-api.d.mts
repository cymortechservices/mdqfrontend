// Type surface for the dev-only mock (dev/mock-api.mjs) so the tests can import it
// without allowJs. The mock is never bundled into the app.
export interface MockApiOptions {
  generateMs?: number;
}

/** Returns a Node http-style handler; `false` means the request was not handled. */
export function createMockApi(options?: MockApiOptions): (req: unknown, res: unknown) => Promise<boolean>;
