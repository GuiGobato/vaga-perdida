import { useEffect, useState } from "react";
import { buscarCandidatos, desfazerDecisao, salvarDecisao, type Candidato, type Vaga } from "./api";
import { dataCompleta, diaMes } from "./formato";

type Props = {
  vaga: Vaga;
  executar: (acao: () => Promise<void>) => Promise<void>;
};

export function PainelDaVaga({ vaga, executar }: Props) {
  const [salvando, setSalvando] = useState(false);

  async function salvar(acao: () => Promise<void>) {
    setSalvando(true);
    await executar(acao);
    setSalvando(false);
  }

  return (
    <>
      <h2>{vaga.especialidade}, {diaMes(vaga.data)} às {vaga.hora}</h2>
      <p className="local">{vaga.unidade} · vaga {vaga.id}</p>

      <ul className="motivos">
        <li><strong>{vaga.paciente}</strong></li>
        <li>Esperou {vaga.diasEspera} dias pela consulta</li>
        <li>Mora a {Math.round(vaga.distanciaKm)} km da unidade</li>
        <li>{historico(vaga)}</li>
      </ul>

      {vaga.situacao === "pendente" && (
        <>
          <p>Ligue para o paciente. O risco sozinho não tira a vaga de ninguém.</p>
          <div className="botoes">
            <button disabled={salvando}
              onClick={() => salvar(() => salvarDecisao(vaga.id, { situacao: "confirmada" }))}>
              Paciente confirmou
            </button>
            <button disabled={salvando}
              onClick={() => salvar(() => salvarDecisao(vaga.id, { situacao: "liberada" }))}>
              Paciente não vai
            </button>
          </div>
        </>
      )}

      {vaga.situacao === "liberada" && (
        <Encaixe vagaId={vaga.id} salvando={salvando}
          aoConfirmar={(filaId) =>
            salvar(() => salvarDecisao(vaga.id, { situacao: "reocupada", filaId }))} />
      )}
      {vaga.situacao === "confirmada" && <p className="sucesso">Presença confirmada.</p>}
      {vaga.situacao === "reocupada" && (
        <p className="sucesso">Vaga reocupada por Paciente {vaga.filaId}.</p>
      )}

      {vaga.situacao !== "pendente" && (
        <button className="link" disabled={salvando} onClick={() => salvar(() => desfazerDecisao(vaga.id))}>
          Desfazer
        </button>
      )}
    </>
  );
}

function historico({ faltasAnteriores: faltas, consultasAnteriores: total }: Vaga) {
  if (total === 0) return "Primeira consulta na rede";
  if (faltas === 0) return "Nunca faltou";
  return `Faltou a ${faltas} de ${total} ${total === 1 ? "consulta" : "consultas"}`;
}

type EncaixeProps = {
  vagaId: string;
  salvando: boolean;
  aoConfirmar: (filaId: string) => void;
};

function Encaixe({ vagaId, salvando, aoConfirmar }: EncaixeProps) {
  const [candidatos, setCandidatos] = useState<Candidato[] | null>(null);
  const [escolhido, setEscolhido] = useState("");
  const [conferido, setConferido] = useState(false);
  const [erro, setErro] = useState("");

  // busca de novo depois de cada tentativa, porque a fila pode ter mudado
  useEffect(() => {
    if (salvando) return;
    let atual = true;
    buscarCandidatos(vagaId)
      .then((lista) => {
        if (!atual) return;
        setCandidatos(lista);
        setEscolhido(lista[0]?.filaId ?? "");
        setConferido(false);
      })
      .catch((e: Error) => atual && setErro(e.message));
    return () => {
      atual = false;
    };
  }, [vagaId, salvando]);

  if (erro) return <p className="erro" role="alert">{erro}</p>;
  if (!candidatos) return <p>Buscando na fila...</p>;
  if (candidatos.length === 0) return <p>Ninguém da fila é compatível com esta vaga.</p>;

  return (
    <>
      <fieldset>
        <legend>Quem pode entrar, por prioridade e tempo de espera</legend>
        {candidatos.map((c) => (
          <label key={c.filaId} className="candidato">
            <input type="radio" name="candidato" checked={escolhido === c.filaId}
              onChange={() => {
                setEscolhido(c.filaId);
                setConferido(false);
              }} />
            <span>Paciente {c.filaId}<small>Na fila desde {dataCompleta(c.entradaFila)}</small></span>
            <span className={`prioridade ${c.prioridade.toLowerCase()}`}>{c.prioridade}</span>
          </label>
        ))}
      </fieldset>
      <label className="conferencia">
        <input type="checkbox" checked={conferido} onChange={(e) => setConferido(e.target.checked)} />
        Conferi o protocolo e o paciente aceitou
      </label>
      <button className="principal" disabled={!conferido || salvando} onClick={() => aoConfirmar(escolhido)}>
        Confirmar encaixe
      </button>
    </>
  );
}
