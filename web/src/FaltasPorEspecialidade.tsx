import type { FaltasEsperadas } from "./api";

export function FaltasPorEspecialidade({ faltas }: { faltas: FaltasEsperadas[] }) {
  const maior = Math.max(...faltas.map((f) => f.faltas));
  return (
    <section className="faltas">
      <h2>Faltas esperadas na semana</h2>
      <p>Soma dos riscos de toda a agenda, antes de qualquer contato.</p>
      <ul>
        {faltas.map((f) => (
          <li key={f.especialidade}>
            <span>{f.especialidade}</span>
            <span className="barra"><span style={{ width: `${(f.faltas / maior) * 100}%` }} /></span>
            <span>{Math.round(f.faltas)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
