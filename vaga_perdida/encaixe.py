"""Regra que sugere quem da fila pode ocupar uma vaga liberada.

Não usa modelo nenhum: a ordem é prioridade da regulação e, dentro dela,
quem espera há mais tempo. Risco de falta não entra nessa conta.
"""
ORDEM_PRIORIDADE = {"Vermelho": 0, "Amarelo": 1, "Verde": 2, "Azul": 3}


def turno_da(hora):
    return "Manhã" if hora < "12:00" else "Tarde"


def sugerir(vaga, fila, ja_encaixados=(), limite=5):
    candidatos = fila[
        (fila["especialidade"] == vaga["especialidade"])
        & fila["turno"].isin([turno_da(vaga["hora"]), "Qualquer"])
        & fila["aceita_encaixe"]
        & fila["contato_atualizado"]
        & ~fila["paciente"].isin(list(ja_encaixados))
    ]
    return (
        candidatos.assign(ordem=candidatos["prioridade"].map(ORDEM_PRIORIDADE))
        .sort_values(["ordem", "entrada_fila"])
        .drop(columns="ordem")
        .head(limite)
    )
