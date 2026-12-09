"""Gera a base fictícia do projeto. Nenhum paciente aqui existe.

Uso: python -m vaga_perdida.gerar_dados
"""
from datetime import date, timedelta
from pathlib import Path

import numpy as np
import pandas as pd

PASTA = Path(__file__).resolve().parent.parent / "dados"

ESPECIALIDADES = ["Cardiologia", "Oftalmologia", "Ortopedia", "Dermatologia", "Neurologia"]
UNIDADES = ["Ambulatório Centro", "Ambulatório Norte", "Policlínica Sul"]
HORARIOS = ["08:00", "09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00"]


def _consultas(n, dias, rng):
    """Sorteia n consultas, distribuídas entre os dias informados."""
    historico = rng.poisson(4, n)
    return pd.DataFrame({
        "data": rng.choice(dias, n),
        "hora": rng.choice(HORARIOS, n),
        "especialidade": rng.choice(ESPECIALIDADES, n),
        "unidade": rng.choice(UNIDADES, n),
        "idade": rng.integers(18, 90, n),
        "dias_espera": rng.gamma(2.2, 45, n).astype(int) + 5,
        "distancia_km": rng.gamma(2, 4, n).round(1),
        "consultas_anteriores": historico,
        "faltas_anteriores": rng.binomial(historico, rng.beta(1.5, 4.5, n)),
        "confirmou": rng.binomial(1, 0.55, n),
    })


def _sortear_faltas(df, rng):
    """Decide quem faltou.

    Os pesos são hipóteses do projeto, não vieram de dado real: espera longa,
    distância, histórico de faltas e falta de confirmação aumentam a chance.
    """
    taxa_faltas = df["faltas_anteriores"] / df["consultas_anteriores"].clip(lower=1)
    z = (
        -2.1
        + 0.006 * df["dias_espera"]
        + 0.04 * df["distancia_km"]
        + 2.0 * taxa_faltas
        - 1.1 * df["confirmou"]
        + 0.4 * (df["idade"] < 35)
        + 0.25 * (df["hora"] == "08:00")
        + rng.normal(0, 0.5, len(df))  # o que nenhum cadastro explica
    )
    return rng.binomial(1, 1 / (1 + np.exp(-z)))


def _dias_uteis(inicio, quantidade):
    return [d.date().isoformat() for d in pd.bdate_range(inicio, periods=quantidade)]


def gerar(hoje=None, semente=42):
    hoje = hoje or date.today()
    rng = np.random.default_rng(semente)

    # um ano de consultas que já aconteceram
    passado = [d.date().isoformat()
               for d in pd.bdate_range(hoje - timedelta(days=365), hoje - timedelta(days=1))]
    historico = _consultas(12_000, passado, rng).sort_values("data", ignore_index=True)
    historico["faltou"] = _sortear_faltas(historico, rng)

    # próximos 5 dias úteis, ainda sem desfecho
    agenda = _consultas(200, _dias_uteis(hoje + timedelta(days=1), 5), rng)
    agenda = agenda.sort_values(["data", "hora"], ignore_index=True)
    agenda.insert(0, "vaga_id", [f"V{i:03d}" for i in range(1, len(agenda) + 1)])
    agenda.insert(1, "paciente", [f"Paciente A{i:03d}" for i in range(1, len(agenda) + 1)])

    n = 400
    espera = rng.gamma(2.2, 45, n).astype(int) + 5
    fila = pd.DataFrame({
        "paciente": [f"Paciente F{i:03d}" for i in range(1, n + 1)],
        "especialidade": rng.choice(ESPECIALIDADES, n),
        "prioridade": rng.choice(["Vermelho", "Amarelo", "Verde", "Azul"], n, p=[0.05, 0.2, 0.45, 0.3]),
        "entrada_fila": [(hoje - timedelta(days=int(d))).isoformat() for d in espera],
        "turno": rng.choice(["Manhã", "Tarde", "Qualquer"], n, p=[0.25, 0.25, 0.5]),
        "aceita_encaixe": rng.binomial(1, 0.6, n).astype(bool),
        "contato_atualizado": rng.binomial(1, 0.75, n).astype(bool),
    })

    PASTA.mkdir(exist_ok=True)
    historico.to_csv(PASTA / "historico.csv", index=False)
    agenda.to_csv(PASTA / "agenda.csv", index=False)
    fila.to_csv(PASTA / "fila.csv", index=False)
    # agenda nova, decisões antigas não valem mais
    (PASTA / "decisoes.csv").unlink(missing_ok=True)
    return historico, agenda, fila


if __name__ == "__main__":
    historico, agenda, fila = gerar()
    print(f"Histórico: {len(historico)} consultas, {historico['faltou'].mean():.1%} de faltas")
    print(f"Agenda: {len(agenda)} consultas | Fila: {len(fila)} pacientes")
