import { ARTEFACTS, getArtefact } from "@/artefacts/registry";
import { PALETTES } from "@/artefacts/palettes";
import type { Artefact, ArtefactStyle, ArtefactTypeId, PaletteId } from "@/data/types";
import { LIMITS } from "@/data/limits";

interface Props {
  artefact: Artefact | undefined;
  onChangeType: (type: ArtefactTypeId) => void;
  onChangeStyle: (patch: Partial<ArtefactStyle>, groupKey: string) => void;
  onChangeMapping: (patch: Partial<Artefact["mapping"]>) => void;
  categoryOptions: { id: string; name: string }[];
  measureOptions: { id: string; name: string }[];
}

export function Inspector({ artefact, onChangeType, onChangeStyle, onChangeMapping, categoryOptions, measureOptions }: Props) {
  if (!artefact) return <p className="status">Select a chart to edit its settings.</p>;
  const definition = getArtefact(artefact.type);
  const { style } = artefact;

  return (
    <div className="stack">
      <label className="field">
        Chart type
        <select aria-label="Change chart type" value={artefact.type} onChange={(e) => onChangeType(e.target.value as ArtefactTypeId)}>
          {ARTEFACTS.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </select>
      </label>
      <p className="status" style={{ margin: 0 }}>{definition.description}</p>

      <label className="field">
        Title
        <input
          value={style.title}
          maxLength={LIMITS.maxNameLength}
          onChange={(e) => onChangeStyle({ title: e.target.value }, "style:title")}
        />
      </label>

      <label className="field">
        Labels (category)
        <select value={artefact.mapping.category} onChange={(e) => onChangeMapping({ category: e.target.value })}>
          {categoryOptions.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        Values (number)
        <select value={artefact.mapping.measure} onChange={(e) => onChangeMapping({ measure: e.target.value })}>
          {measureOptions.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        Colour palette
        <select
          value={style.palette}
          onChange={(e) => onChangeStyle({ palette: e.target.value as PaletteId }, "style:palette")}
        >
          {(Object.keys(PALETTES) as PaletteId[]).map((id) => (
            <option key={id} value={id}>
              {PALETTES[id].label}
            </option>
          ))}
        </select>
      </label>

      <label className="checkbox">
        <input
          type="checkbox"
          checked={style.legend}
          onChange={(e) => onChangeStyle({ legend: e.target.checked }, "style:legend")}
        />
        Show legend
      </label>

      <label className="checkbox">
        <input
          type="checkbox"
          checked={style.showValues}
          onChange={(e) => onChangeStyle({ showValues: e.target.checked }, "style:values")}
        />
        Show values
      </label>
    </div>
  );
}
