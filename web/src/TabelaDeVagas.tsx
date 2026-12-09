import type { Situacao, Vaga } from "./api";
import { diaMes, porcento } from "./formato";

const ROTULOS: Record<Situacao, string> = {
  pendente: "A contatar",
  confirmada: "Confirmada",
  liberada: "Liberada",
  reocupada: "Reocupada",
};

type Props = {
  vagas: Vaga[];
  selecionada: string | null;
  aoSelecionar: (id: string) => void;
};

export function TabelaDeVagas({ vagas, selecionada, aoSelecionar }: Props) {
  return (
    <section>
      <h2>Por quem começar</h2>
      <div className="rolagem">
        <table>
          <thead>
            <tr>
              <th>Vaga</th><th>Quando</th><th>Especialidade</th><th>Unidade</th>
              <th>Risco de falta</th><th>Situação</th>
            </tr>
          </thead>
          <tbody>
            {vagas.map((v) => (
              <tr key={v.id} className={v.id === selecionada ? "selecionada" : ""}
                onClick={() => aoSelecionar(v.id)}>
                <td>
                  <button className="link" aria-pressed={v.id === selecionada}>{v.id}</button>
                </td>
                <td>{diaMes(v.data)} às {v.hora}</td>
                <td>{v.especialidade}</td>
                <td>{v.unidade}</td>
                <td>
                  <span className="risco">
                    <span className="trilho"><span style={{ width: porcento(v.risco) }} /></span>
                    {porcento(v.risco)}
                  </span>
                </td>
                <td><span className={`situacao ${v.situacao}`}>{ROTULOS[v.situacao]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
