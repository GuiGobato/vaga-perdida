import pandas as pd

from vaga_perdida.encaixe import sugerir

VAGA = {"especialidade": "Cardiologia", "hora": "09:00"}


def paciente(nome, **mudancas):
    base = {
        "paciente": nome,
        "especialidade": "Cardiologia",
        "prioridade": "Verde",
        "entrada_fila": "2026-01-10",
        "turno": "Qualquer",
        "aceita_encaixe": True,
        "contato_atualizado": True,
    }
    return base | mudancas


def nomes(*pacientes, **opcoes):
    return sugerir(VAGA, pd.DataFrame(pacientes), **opcoes)["paciente"].tolist()


def test_prioridade_vem_antes_do_tempo_de_espera():
    antigo = paciente("antigo", entrada_fila="2025-01-01")
    urgente = paciente("urgente", prioridade="Vermelho", entrada_fila="2026-03-01")
    assert nomes(antigo, urgente) == ["urgente", "antigo"]


def test_na_mesma_prioridade_quem_espera_mais_vem_primeiro():
    assert nomes(paciente("novo", entrada_fila="2026-02-01"), paciente("antigo")) == ["antigo", "novo"]


def test_tira_quem_nao_pode_ocupar_a_vaga():
    assert nomes(
        paciente("ok"),
        paciente("outra especialidade", especialidade="Ortopedia"),
        paciente("só à tarde", turno="Tarde"),
        paciente("não aceita", aceita_encaixe=False),
        paciente("sem contato", contato_atualizado=False),
    ) == ["ok"]


def test_nao_sugere_quem_ja_foi_encaixado():
    assert nomes(paciente("a"), paciente("b"), ja_encaixados=["a"]) == ["b"]


def test_fila_sem_ninguem_compativel():
    assert nomes(paciente("x", especialidade="Ortopedia")) == []
