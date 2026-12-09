import express, { type NextFunction, type Request, type Response } from "express";
import * as consultas from "./consultas.ts";

export const app = express();
app.use(express.json());

const CONFLITO = { erro: "Essa vaga ou esse paciente mudou. Confira a lista atualizada." };

app.get("/api/vagas", async (req, res) => {
  const especialidade = typeof req.query.especialidade === "string" ? req.query.especialidade : null;
  const limite = Number(req.query.limite ?? 40);
  if (!Number.isInteger(limite) || limite < 1 || limite > 200) {
    res.status(400).json({ erro: "O limite precisa ser um número de 1 a 200." });
    return;
  }
  res.json(await consultas.listarVagas(especialidade, limite));
});

app.get("/api/faltas-esperadas", async (_req, res) => {
  res.json(await consultas.faltasEsperadas());
});

app.get("/api/vagas/:id/candidatos", async (req, res) => {
  res.json(await consultas.sugerirCandidatos(req.params.id));
});

app.put("/api/vagas/:id/decisao", async (req, res) => {
  const { situacao, filaId } = req.body ?? {};
  let salvou: boolean;

  if (situacao === "confirmada" || situacao === "liberada") {
    salvou = await consultas.registrarContato(req.params.id, situacao);
  } else if (situacao === "reocupada" && typeof filaId === "string") {
    salvou = await consultas.encaixar(req.params.id, filaId);
  } else {
    res.status(400).json({ erro: "Decisão inválida." });
    return;
  }

  if (salvou) res.sendStatus(204);
  else res.status(409).json(CONFLITO);
});

app.delete("/api/vagas/:id/decisao", async (req, res) => {
  if (await consultas.desfazer(req.params.id)) res.sendStatus(204);
  else res.status(409).json(CONFLITO);
});

app.use((erro: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
  if (erro.status === 400) {
    res.status(400).json({ erro: "Requisição inválida." });
    return;
  }
  console.error(erro);
  res.status(500).json({ erro: "Não consegui falar com o banco. Veja o terminal da API." });
});
