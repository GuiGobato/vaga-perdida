import { useCallback, useEffect, useState } from "react";
import { buscarFaltasEsperadas, buscarVagas, type FaltasEsperadas, type Vaga } from "./api";
import { FaltasPorEspecialidade } from "./FaltasPorEspecialidade";
import { PainelDaVaga } from "./PainelDaVaga";
import { TabelaDeVagas } from "./TabelaDeVagas";

export function App() {
  const [especialidade, setEspecialidade] = useState("");
  const [limite, setLimite] = useState(40);
  const [vagas, setVagas] = useState<Vaga[] | null>(null);
  const [faltas, setFaltas] = useState<FaltasEsperadas[]>([]);
  const [selecionada, setSelecionada] = useState<string | null>(null);
  const [erro, setErro] = useState("");

  const carregar = useCallback(
    () => buscarVagas(especialidade, limite),
    [especialidade, limite],
  );

  useEffect(() => {
    // se o filtro mudar antes da resposta chegar, a resposta antiga é ignorada
    let atual = true;
    carregar()
      .then((lista) => {
        if (!atual) return;
        setVagas(lista);
        setErro("");
      })
      .catch((e: Error) => atual && setErro(e.message));
    return () => {
      atual = false;
    };
  }, [carregar]);

  useEffect(() => {
    buscarFaltasEsperadas().then(setFaltas).catch((e: Error) => setErro(e.message));
  }, []);

  async function executar(acao: () => Promise<void>) {
    let problema = "";
    try {
      await acao();
    } catch (e) {
      problema = (e as Error).message;
    }
    try {
      setVagas(await carregar());
    } catch (e) {
      problema ||= (e as Error).message;
    }
    setErro(problema);
  }

  const lista = vagas ?? [];
  const contar = (situacao: Vaga["situacao"]) => lista.filter((v) => v.situacao === situacao).length;
  const reocupadas = contar("reocupada");
  const liberadas = contar("liberada") + reocupadas;
  const vaga = lista.find((v) => v.id === selecionada);

  return (
    <main>
      <header>
        <div>
          <h1>Vaga Perdida</h1>
          <p>O sistema sugere, a equipe de regulação decide.</p>
        </div>
        <span className="aviso-dados">Dados fictícios</span>
      </header>

      {erro && <p className="erro" role="alert">{erro}</p>}

      <section className="filtros" aria-label="Filtros">
        <label>
          Especialidade
          <select value={especialidade} onChange={(e) => setEspecialidade(e.target.value)}>
            <option value="">Todas</option>
            {faltas.map((f) => f.especialidade).sort().map((nome) => (
              <option key={nome}>{nome}</option>
            ))}
          </select>
        </label>
        <label>
          <span>A equipe consegue fazer <strong>{limite} ligações</strong></span>
          <input type="range" min={10} max={100} step={5} value={limite}
            onChange={(e) => setLimite(Number(e.target.value))} />
        </label>
      </section>

      <dl className="indicadores">
        <div><dt>Para contatar</dt><dd>{contar("pendente")}</dd></div>
        <div><dt>Presenças confirmadas</dt><dd>{contar("confirmada")}</dd></div>
        <div><dt>Vagas liberadas</dt><dd>{liberadas}</dd></div>
        <div className="destaque"><dt>Vagas reocupadas</dt><dd>{reocupadas} <small>de {liberadas}</small></dd></div>
      </dl>

      {vagas?.length === 0 ? (
        <p className="vazio">
          Nenhuma consulta nos próximos dias. Gere uma agenda nova com{" "}
          <code>python -m vaga_perdida.gerar_dados</code> e <code>python -m vaga_perdida.modelo</code>.
        </p>
      ) : (
        <div className="trabalho">
          <TabelaDeVagas vagas={lista} selecionada={selecionada} aoSelecionar={setSelecionada} />
          <aside>
            {vaga ? (
              <PainelDaVaga key={`${vaga.id}-${vaga.situacao}`} vaga={vaga} executar={executar} />
            ) : (
              <p className="dica">Escolha uma vaga na lista para ver o contato e as opções de encaixe.</p>
            )}
          </aside>
        </div>
      )}

      {faltas.length > 0 && <FaltasPorEspecialidade faltas={faltas} />}
    </main>
  );
}
