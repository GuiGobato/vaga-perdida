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

async function chamar<T>(caminho: string, opcoes?: RequestInit): Promise<T> {
  const resposta = await fetch(`/api${caminho}`, opcoes);
  if (!resposta.ok) {
    const corpo = await resposta.json().catch(() => null);
    throw new Error(corpo?.erro ?? "A API não respondeu. Ela está rodando?");
  }
  return resposta.status === 204 ? (undefined as T) : resposta.json();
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
