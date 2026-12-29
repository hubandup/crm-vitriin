/** Jauge en creux : un remplissage d'accent, un curseur en relief, des graduations pour le reste du chemin. */
export function Gauge({ percent, label }: { percent: number; label: string }) {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div className={value === 0 ? "gauge zero" : "gauge"} role="img" aria-label={label}>
      <span className="gauge-fill" style={{ width: `${value}%` }} />
      <span className="gauge-knob" />
      <span className="gauge-ticks" />
    </div>
  );
}

/** Parcours en étapes : la jauge avance d'un cran par étape, les libellés sont dessous. */
export function StepGauge({ labels, current, completed }: { labels: readonly string[]; current: number; completed: boolean }) {
  const reached = completed ? labels.length : Math.max(0, Math.min(labels.length, current));
  return (
    <>
      <Gauge
        percent={(reached / labels.length) * 100}
        label={completed ? "Parcours terminé" : `Étape ${current} sur ${labels.length} : ${labels[current - 1] ?? ""}`}
      />
      <div className="steps">
        {labels.map((label, i) => {
          const n = i + 1;
          const state = completed || n < current ? "done" : n === current ? "now" : "";
          return (
            <div className={`step ${state}`} key={label}>
              {label}
            </div>
          );
        })}
      </div>
    </>
  );
}
