import { Suspense } from "react";
import Results from "./results";

export default function Page({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 text-zinc-900 dark:text-zinc-100">
      <header className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">Course Correction</h1>
        <p className="mt-2 text-zinc-600 dark:text-zinc-400">
          Check your VATSIM controlling hours per quarter against{" "}
          <a
            className="underline underline-offset-2"
            href="https://vatsim.net/docs/policy/transfer-and-visiting-controller-policy"
            target="_blank"
            rel="noreferrer"
          >
            VATSIM TVCP §6.4
          </a>
          : <em>“All controllers must perform at least half of their controlling in their Home Allocation in any given quarter.”</em>
        </p>
      </header>

      <form method="get" className="mb-10 flex gap-2">
        <label htmlFor="cid" className="sr-only">VATSIM CID</label>
        <input
          id="cid"
          name="cid"
          inputMode="numeric"
          pattern="\d{6,8}"
          required
          placeholder="VATSIM CID"
          className="w-48 rounded-md border border-zinc-300 bg-white px-3 py-2 font-mono dark:border-zinc-700 dark:bg-zinc-900"
        />
        <button className="rounded-md bg-zinc-900 px-4 py-2 font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300">
          Check
        </button>
      </form>

      <Suspense fallback={<p className="text-zinc-500">Loading controller history…</p>}>
        <Results searchParams={searchParams} />
      </Suspense>

      <footer className="mt-16 border-t border-zinc-200 pt-4 text-xs text-zinc-500 dark:border-zinc-800">
        Unofficial tool. Callsigns are mapped to subdivisions using VATSpy data and a hand-maintained table, so some
        sessions may be misclassified. Your subdivision’s staff have the final say on compliance.
      </footer>
    </main>
  );
}
