"""Painel do Vaga Perdida. Uso: streamlit run app.py"""
from datetime import date

import altair as alt
import pandas as pd
import streamlit as st

from vaga_perdida.encaixe import sugerir
from vaga_perdida.gerar_dados import PASTA, gerar
from vaga_perdida.modelo import calcular_risco, treinar

DECISOES = PASTA / "decisoes.csv"

st.set_page_config(page_title="Vaga Perdida", layout="wide")


def agenda_vencida():
    arquivo = PASTA / "agenda.csv"
    return not arquivo.exists() or pd.read_csv(arquivo)["data"].max() < date.today().isoformat()


@st.cache_resource
def carregar_modelo(versao):
    return treinar(pd.read_csv(PASTA / "historico.csv"))


def ler_decisoes():
    if DECISOES.exists():
        return pd.read_csv(DECISOES, dtype=str, keep_default_na=False)
    return pd.DataFrame(columns=["vaga_id", "situacao", "encaixado"])


def salvar_decisao(vaga_id, situacao, encaixado=""):
    """Guarda a última decisão da equipe para a vaga. Situação None desfaz."""
    decisoes = ler_decisoes()
    decisoes = decisoes[decisoes["vaga_id"] != vaga_id]
    if situacao:
        nova = pd.DataFrame([{"vaga_id": vaga_id, "situacao": situacao, "encaixado": encaixado}])
        decisoes = pd.concat([decisoes, nova])
    decisoes.to_csv(DECISOES, index=False)


if agenda_vencida():
    gerar()

agenda = pd.read_csv(PASTA / "agenda.csv")
agenda = agenda[agenda["data"] >= date.today().isoformat()]
fila = pd.read_csv(PASTA / "fila.csv")
modelo = carregar_modelo((PASTA / "historico.csv").stat().st_mtime)
agenda["risco"] = calcular_risco(modelo, agenda)

decisoes = ler_decisoes()
agenda = agenda.merge(decisoes, on="vaga_id", how="left")
agenda["situacao"] = agenda["situacao"].fillna("A contatar")

st.title("Vaga Perdida")
st.caption("Protótipo com dados fictícios. O sistema sugere, a equipe de regulação decide.")

col1, col2 = st.columns(2)
especialidade = col1.selectbox("Especialidade", ["Todas"] + sorted(agenda["especialidade"].unique()))
capacidade = col2.slider("Quantas ligações a equipe consegue fazer?", 10, 100, 40, step=5)

if especialidade != "Todas":
    agenda = agenda[agenda["especialidade"] == especialidade]

# vaga já trabalhada continua na lista mesmo se a capacidade diminuir
topo = agenda.nlargest(capacidade, "risco")
tratadas = agenda[agenda["situacao"] != "A contatar"]
lista = agenda.loc[topo.index.union(tratadas.index)].sort_values("risco", ascending=False)

confirmadas = (lista["situacao"] == "Presença confirmada").sum()
abertas = (lista["situacao"] == "Vaga liberada").sum()
reocupadas = (lista["situacao"] == "Vaga reocupada").sum()
liberadas = abertas + reocupadas

k1, k2, k3, k4 = st.columns(4)
k1.metric("Vagas para contatar", int((lista["situacao"] == "A contatar").sum()))
k2.metric("Presenças confirmadas", int(confirmadas))
k3.metric("Vagas liberadas", int(liberadas))
k4.metric("Vagas reocupadas", f"{reocupadas} de {liberadas}")

esquerda, direita = st.columns([3, 2], gap="large")

with esquerda:
    st.subheader("Vagas com maior risco de falta")
    st.caption("Clique no começo de uma linha para trabalhar a vaga.")
    tabela = lista[["vaga_id", "data", "hora", "especialidade", "unidade", "risco", "situacao"]]
    selecao = st.dataframe(
        tabela.assign(data=pd.to_datetime(tabela["data"]), risco=tabela["risco"] * 100),
        hide_index=True,
        height=460,
        on_select="rerun",
        selection_mode="single-row",
        key=f"tabela-{especialidade}-{capacidade}",
        column_config={
            "vaga_id": "Vaga",
            "data": st.column_config.DateColumn("Data", format="DD/MM"),
            "hora": "Hora",
            "especialidade": "Especialidade",
            "unidade": "Unidade",
            "risco": st.column_config.ProgressColumn("Risco", format="%.0f%%", min_value=0, max_value=100),
            "situacao": "Situação",
        },
    )

with direita:
    linhas = selecao.selection.rows
    if not linhas or linhas[0] >= len(lista):
        st.subheader("Próximo passo")
        st.info("Escolha uma vaga na tabela para ver o contato e as opções de encaixe.")
    else:
        vaga = lista.iloc[linhas[0]]
        st.subheader(f"{vaga['vaga_id']} · {vaga['especialidade']}")
        st.write(f"{pd.to_datetime(vaga['data']):%d/%m} às {vaga['hora']}, {vaga['unidade']}")
        st.write(
            f"**{vaga['paciente']}**: esperou {vaga['dias_espera']} dias, mora a "
            f"{vaga['distancia_km']:.0f} km e faltou a {vaga['faltas_anteriores']} "
            f"de {vaga['consultas_anteriores']} consultas."
        )

        if vaga["situacao"] == "A contatar":
            st.write("Ligue para o paciente. O risco sozinho não tira a vaga de ninguém.")
            b1, b2 = st.columns(2)
            if b1.button("Paciente confirmou", width="stretch"):
                salvar_decisao(vaga["vaga_id"], "Presença confirmada")
                st.rerun()
            if b2.button("Paciente não vai", width="stretch"):
                salvar_decisao(vaga["vaga_id"], "Vaga liberada")
                st.rerun()

        elif vaga["situacao"] == "Vaga liberada":
            candidatos = sugerir(vaga, fila, ja_encaixados=decisoes["encaixado"])
            if candidatos.empty:
                st.warning("Ninguém da fila é compatível com esta vaga.")
            else:
                st.write("Sugestões, por prioridade e tempo de espera:")
                textos = {
                    c.paciente: f"{c.paciente} · {c.prioridade} · na fila desde "
                                f"{pd.to_datetime(c.entrada_fila):%d/%m/%Y}"
                    for c in candidatos.itertuples()
                }
                escolhido = st.radio("Candidatos", list(textos), format_func=textos.get,
                                     label_visibility="collapsed")
                conferido = st.checkbox("Conferi o protocolo e o paciente aceitou",
                                        key=f"ok-{vaga['vaga_id']}-{escolhido}")
                if st.button("Confirmar encaixe", type="primary", disabled=not conferido):
                    salvar_decisao(vaga["vaga_id"], "Vaga reocupada", escolhido)
                    st.rerun()

        elif vaga["situacao"] == "Vaga reocupada":
            st.success(f"Vaga reocupada por {vaga['encaixado']}.")
        else:
            st.success("Presença confirmada.")

        if vaga["situacao"] != "A contatar" and st.button("Desfazer"):
            salvar_decisao(vaga["vaga_id"], None)
            st.rerun()

st.subheader("Faltas esperadas por especialidade")
st.caption("Soma dos riscos de toda a agenda da semana, antes de qualquer contato.")
esperadas = agenda.groupby("especialidade", as_index=False)["risco"].sum()
base = alt.Chart(esperadas).encode(
    x=alt.X("risco:Q", title="Faltas esperadas", axis=alt.Axis(tickMinStep=1)),
    y=alt.Y("especialidade:N", title=None, sort="-x"),
    tooltip=[alt.Tooltip("especialidade:N", title="Especialidade"),
             alt.Tooltip("risco:Q", title="Faltas esperadas", format=".1f")],
)
st.altair_chart(base.mark_bar(color="#257de0", size=18, cornerRadiusEnd=4).properties(height=alt.Step(34)))
