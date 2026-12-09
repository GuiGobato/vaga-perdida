import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, test } from "node:test";

// Os testes usam um schema separado, para não apagar os dados do painel.
process.env.PGOPTIONS = "-c search_path=teste";
const { banco } = await import("../src/banco.ts");
const { app } = await import("../src/app.ts");

const esquema = readFileSync(new URL("../../banco/esquema.sql", import.meta.url), "utf8");
let servidor: Server;
let url: string;

before(async () => {
  await banco.query("DROP SCHEMA IF EXISTS teste CASCADE; CREATE SCHEMA teste");
  await new Promise<void>((pronto) => {
    servidor = app.listen(0, "127.0.0.1", () => pronto());
  });
  url = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api/vagas`;
});

beforeEach(async () => {
  await banco.query(esquema);
  await banco.query(`
    INSERT INTO vagas VALUES
      ('V1', 'A1', current_date + 1, '09:00', 'Cardiologia', 'Centro', 40, 90, 5, 4, 2, false, 0.8),
      ('V2', 'A2', current_date + 1, '10:00', 'Cardiologia', 'Centro', 40, 90, 5, 4, 1, false, 0.5),
      ('V3', 'A3', current_date - 1, '10:00', 'Cardiologia', 'Centro', 40, 90, 5, 4, 1, false, 0.9);
    INSERT INTO fila VALUES
      ('antigo',  'Cardiologia', 'Verde',    '2025-01-01', 'Qualquer', true,  true),
      ('novo',    'Cardiologia', 'Verde',    '2026-02-01', 'Manhã',    true,  true),
      ('urgente', 'Cardiologia', 'Vermelho', '2026-03-01', 'Qualquer', true,  true),
      ('tarde',   'Cardiologia', 'Vermelho', '2024-01-01', 'Tarde',    true,  true),
      ('recusa',  'Cardiologia', 'Vermelho', '2024-01-01', 'Qualquer', false, true),
      ('sem-tel', 'Cardiologia', 'Vermelho', '2024-01-01', 'Qualquer', true,  false),
      ('outra',   'Ortopedia',   'Vermelho', '2024-01-01', 'Qualquer', true,  true)`);
});

after(async () => {
  servidor.close();
  await banco.query("DROP SCHEMA teste CASCADE");
  await banco.end();
});

async function ler(caminho: string): Promise<any[]> {
  return (await fetch(url + caminho)).json() as Promise<any[]>;
}

async function decidir(vaga: string, corpo: object) {
  const resposta = await fetch(`${url}/${vaga}/decisao`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
  });
  return resposta.status;
}

const candidatos = async (vaga: string) => (await ler(`/${vaga}/candidatos`)).map((c) => c.filaId);

test("lista por risco, respeita o limite e esconde consulta que já passou", async () => {
  assert.deepEqual((await ler("")).map((v) => v.id), ["V1", "V2"]);
  assert.deepEqual((await ler("?limite=1")).map((v) => v.id), ["V1"]);
});

test("vaga com decisão continua na lista quando o limite diminui", async () => {
  await decidir("V2", { situacao: "confirmada" });
  assert.deepEqual((await ler("?limite=1")).map((v) => v.id), ["V1", "V2"]);
});

test("sugere só quem é compatível, por prioridade e depois por espera", async () => {
  assert.deepEqual(await candidatos("V1"), ["urgente", "antigo", "novo"]);
});

test("só encaixa depois que a vaga foi liberada", async () => {
  assert.equal(await decidir("V1", { situacao: "reocupada", filaId: "urgente" }), 409);
  assert.equal(await decidir("V1", { situacao: "liberada" }), 204);
  assert.equal(await decidir("V1", { situacao: "reocupada", filaId: "urgente" }), 204);
});

test("não encaixa quem não é compatível", async () => {
  await decidir("V1", { situacao: "liberada" });
  assert.equal(await decidir("V1", { situacao: "reocupada", filaId: "outra" }), 409);
});

test("dois encaixes simultâneos da mesma pessoa: só um passa", async () => {
  await decidir("V1", { situacao: "liberada" });
  await decidir("V2", { situacao: "liberada" });
  const respostas = await Promise.all(
    ["V1", "V2"].map((v) => decidir(v, { situacao: "reocupada", filaId: "urgente" })),
  );
  assert.deepEqual(respostas.sort(), [204, 409]);
});

test("desfazer devolve a pessoa para a fila", async () => {
  await decidir("V1", { situacao: "liberada" });
  await decidir("V1", { situacao: "reocupada", filaId: "urgente" });
  assert.deepEqual(await candidatos("V2"), ["antigo", "novo"]);
  await fetch(`${url}/V1/decisao`, { method: "DELETE" });
  assert.deepEqual(await candidatos("V2"), ["urgente", "antigo", "novo"]);
});

test("recusa decisão e limite inválidos", async () => {
  assert.equal(await decidir("V1", { situacao: "cancelada" }), 400);
  assert.equal((await fetch(`${url}?limite=abc`)).status, 400);
});
