import { EXPLAIN } from "../../data/explain";
import { ExplainSection } from "./ExplainSection";

/** All explanations: a list of anchor links on top, then every section. */
export function ExplainIndex() {
  return (
    <div className="gap">
      <nav aria-label="Explanations">
        <ul className="chips plain" style={{ margin: 0 }}>
          {EXPLAIN.map((s) => (
            <li key={s.id} style={{ display: "contents" }}><a href={`#${s.id}`}>{s.title}</a></li>
          ))}
        </ul>
      </nav>
      {EXPLAIN.map((s) => <ExplainSection key={s.id} section={s} />)}
    </div>
  );
}
