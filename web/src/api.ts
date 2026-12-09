export type Situacao = "pendente" | "confirmada" | "liberada" | "reocupada";

export type Vaga = {
  id: string;
  paciente: string;
  data: string;
  hora: string;
  especialidade: string;
  unidade: string;
  risco: number;
  diasEspera: number;
  distanciaKm: number;
  faltasAnteriores: number;
  consultasAnteriores: number;
  situacao: Situacao;
  filaId: string | null;
};

export type Candidato = { filaId: string; prioridade: string; entradaFila: string };
export type FaltasEsperadas = { especialidade: string; faltas: number };
export type Decisao =
  | { situacao: "confirmada" | "liberada" }
  | { situacao: "reocupada"; filaId: string };

const esperar = (ms: number) => new Promise((pronto) => setTimeout(pronto, ms));

async function chamar<T>(caminho: string, opcoes?: RequestInit, tentativas = opcoes ? 1 : 8): Promise<T> {
  const resposta = await fetch(`/api${caminho}`, opcoes);
  if (resposta.status === 204) return undefined as T;

  const corpo = await resposta.json().catch(() => null);
  if (resposta.ok) return corpo;
  if (corpo?.erro) throw new Error(corpo.erro);

  // Sem mensagem nossa, a API ainda está ligando. Leitura pode tentar de novo.
  if (tentativas > 1) {
    await esperar(1000);
    return chamar<T>(caminho, opcoes, tentativas - 1);
  }
  throw new Error("A API não respondeu. Ela está rodando?");
}

export function buscarVagas(especialidade: string, limite: number) {
  const filtros = new URLSearchParams({ limite: String(limite) });
  if (especialidade) filtros.set("especialidade", especialidade);
  return chamar<Vaga[]>(`/vagas?${filtros}`);
}

export const buscarFaltasEsperadas = () => chamar<FaltasEsperadas[]>("/faltas-esperadas");

export const buscarCandidatos = (vagaId: string) =>
  chamar<Candidato[]>(`/vagas/${vagaId}/candidatos`);

export const salvarDecisao = (vagaId: string, decisao: Decisao) =>
  chamar<void>(`/vagas/${vagaId}/decisao`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(decisao),
  });

export const desfazerDecisao = (vagaId: string) =>
  chamar<void>(`/vagas/${vagaId}/decisao`, { method: "DELETE" });
