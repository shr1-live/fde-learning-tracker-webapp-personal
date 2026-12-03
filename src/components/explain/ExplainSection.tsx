import { Link } from "react-router-dom";
import { Chip } from "../Chip";
import type { ExplainSectionData } from "../../data/explain";

/** Address of a Practice lab tab. The first tab has no ?tab, as in Tabs. */
const tabHref = (tab: string) => (tab === "lab" ? "/lab" : `/lab?tab=${tab}`);

/** One explanation: heading (id for #links), what it is, how it works, the diagram, honest chips and a Try it link. */
export function ExplainSection({ section }: { section: ExplainSectionData }) {
  const { id, title, programmeDay, whatItIs, howItWorks, tryIt, status, Diagram } = section;
  return (
    <section aria-labelledby={id} style={{ scrollMarginTop: "var(--s-8)" }}>
      <div className="card gap">
        <div>
          <p className="meta" style={{ margin: 0 }}>{programmeDay}</p>
          <h2 id={id}>{title}</h2>
        </div>
        <div>
          <h3>What it is</h3>
          <p>{whatItIs.join(" ")}</p>
        </div>
        <Diagram />
        <div>
          <h3>How it works</h3>
          <ol className="plain">
            {howItWorks.map((s, i) => <li key={i}>{i + 1}. {s}</li>)}
          </ol>
        </div>
        <ul className="chips plain" aria-label={`Status of ${title}`} style={{ display: "flex", flexDirection: "column", gap: 6, margin: 0, alignItems: "flex-start" }}>
          {status.map((s) => (
            <li key={s.label}><Chip tone={s.state === "Built" ? "ok" : "info"}>{s.state}</Chip> <span className="small">{s.label}</span></li>
          ))}
        </ul>
        <div className="row">
          <Link className="btn secondary" to={tabHref(tryIt.tab)} style={{ whiteSpace: "normal", height: "auto", minHeight: "var(--control-h)", maxWidth: "100%", textAlign: "left", paddingBlock: "var(--s-2)" }}>Try it: {tryIt.label}</Link>
        </div>
      </div>
    </section>
  );
}
