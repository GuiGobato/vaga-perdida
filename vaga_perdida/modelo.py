"""Treina o modelo de risco de falta e grava o risco de cada vaga no banco.

Uso: python -m vaga_perdida.modelo
"""
from datetime import time

from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from vaga_perdida.banco import conectar, consultar

VARIAVEIS = ["dias_espera", "distancia_km", "taxa_faltas", "confirmou", "idade", "primeira_hora"]


def preparar(df):
    x = df.copy()
    # quem nunca teve consulta fica com taxa zero
    x["taxa_faltas"] = x["faltas_anteriores"] / x["consultas_anteriores"].clip(lower=1)
    x["primeira_hora"] = x["hora"] == time(8)
    return x[VARIAVEIS].astype(float)


def treinar(historico):
    modelo = make_pipeline(StandardScaler(), LogisticRegression())
    return modelo.fit(preparar(historico), historico["faltou"])


def calcular_risco(modelo, consultas):
    return modelo.predict_proba(preparar(consultas))[:, 1]


def avaliar(historico, fatia=0.2):
    """Treina no começo do ano e testa no fim, como seria na vida real."""
    historico = historico.sort_values("data")
    corte = historico["data"].iloc[int(len(historico) * 0.8)]
    treino = historico[historico["data"] < corte]
    teste = historico[historico["data"] >= corte].copy()
    teste["risco"] = calcular_risco(treinar(treino), teste)

    # se a equipe só consegue ligar para 20% da agenda, quantas faltas alcança?
    ligacoes = teste.nlargest(int(len(teste) * fatia), "risco")
    return {
        "auc": roc_auc_score(teste["faltou"], teste["risco"]),
        "taxa_geral": teste["faltou"].mean(),
        "taxa_no_topo": ligacoes["faltou"].mean(),
        "faltas_alcancadas": ligacoes["faltou"].sum() / teste["faltou"].sum(),
    }


def pontuar_agenda(conexao, historico):
    vagas = consultar(conexao, "SELECT * FROM vagas")
    riscos = calcular_risco(treinar(historico), vagas)
    conexao.cursor().executemany(
        "UPDATE vagas SET risco = %s WHERE id = %s",
        [(float(risco), vaga) for risco, vaga in zip(riscos, vagas["id"])],
    )
    return len(vagas)


if __name__ == "__main__":
    with conectar() as conexao:
        historico = consultar(conexao, "SELECT * FROM historico ORDER BY data, id")
        r = avaliar(historico)
        total = pontuar_agenda(conexao, historico)

    print(f"AUC: {r['auc']:.2f}")
    print(f"Faltas na agenda toda: {r['taxa_geral']:.1%}")
    print(f"Faltas entre os 20% de maior risco: {r['taxa_no_topo']:.1%}")
    print(f"Ligando só para esses 20%, a equipe alcança {r['faltas_alcancadas']:.1%} das faltas")
    print(f"Risco gravado em {total} vagas")
