// The only Node.js API the library uses, in the CLI's DNS destination check.
// Declared here so the package needs no @types/node.
declare module "node:dns/promises" {
  export function lookup(
    hostname: string,
    options: { all: true; verbatim?: boolean },
  ): Promise<Array<{ address: string; family: number }>>;
}
