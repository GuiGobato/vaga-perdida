import { banco } from "./banco.ts";

// As de maior risco, até o limite de ligações da equipe. Vaga que já teve
// decisão continua na lista mesmo se o limite diminuir.
export async function listarVagas(especialidade: string | null, limite: number) {
  const { rows } = await banco.query(
    `WITH ordenadas AS (
       SELECT v.*, row_number() OVER (ORDER BY v.risco DESC, v.id) AS posicao
       FROM vagas v
       WHERE v.data >= current_date
         AND v.risco IS NOT NULL
         AND ($1::text IS NULL OR v.especialidade = $1)
     )
     SELECT o.id, o.paciente, o.data::text AS data, to_char(o.hora, 'HH24:MI') AS hora,
            o.especialidade, o.unidade, o.risco,
            o.dias_espera AS "diasEspera",
            o.distancia_km AS "distanciaKm",
            o.faltas_anteriores AS "faltasAnteriores",
            o.consultas_anteriores AS "consultasAnteriores",
            coalesce(d.situacao, 'pendente') AS situacao,
            d.fila_id AS "filaId"
     FROM ordenadas o
     LEFT JOIN decisoes d ON d.vaga_id = o.id
     WHERE o.posicao <= $2 OR d.vaga_id IS NOT NULL
     ORDER BY o.posicao`,
    [especialidade, limite],
  );
  return rows;
}

export async function faltasEsperadas() {
  const { rows } = await banco.query(
    `SELECT especialidade, sum(risco)::float AS faltas
     FROM vagas
     WHERE data >= current_date AND risco IS NOT NULL
     GROUP BY especialidade
     ORDER BY faltas DESC`,
  );
  return rows;
}

export async function sugerirCandidatos(vagaId: string) {
  const { rows } = await banco.query(
    `SELECT fila_id AS "filaId", prioridade, entrada_fila::text AS "entradaFila"
     FROM candidatos
     WHERE vaga_id = $1
     ORDER BY prioridade, entrada_fila, fila_id
     LIMIT 5`,
    [vagaId],
  );
  return rows;
}

// As três funções abaixo devolvem false quando a decisão não vale mais,
// por exemplo se outra pessoa da equipe já mexeu na mesma vaga.

export async function registrarContato(vagaId: string, situacao: "confirmada" | "liberada") {
  const { rowCount } = await banco.query(
    `INSERT INTO decisoes (vaga_id, situacao)
     SELECT id, $2 FROM vagas WHERE id = $1
     ON CONFLICT (vaga_id) DO NOTHING`,
    [vagaId, situacao],
  );
  return rowCount === 1;
}

export async function encaixar(vagaId: string, filaId: string) {
  try {
    const { rowCount } = await banco.query(
      `UPDATE decisoes d
       SET situacao = 'reocupada', fila_id = c.fila_id, decidido_em = now()
       FROM candidatos c
       WHERE d.vaga_id = $1 AND d.situacao = 'liberada'
         AND c.vaga_id = d.vaga_id AND c.fila_id = $2`,
      [vagaId, filaId],
    );
    return rowCount === 1;
  } catch (erro) {
    // 23505: o UNIQUE barrou a mesma pessoa em duas vagas ao mesmo tempo
    if ((erro as { code?: string }).code === "23505") return false;
    throw erro;
  }
}

export async function desfazer(vagaId: string) {
  const { rowCount } = await banco.query("DELETE FROM decisoes WHERE vaga_id = $1", [vagaId]);
  return rowCount === 1;
}
