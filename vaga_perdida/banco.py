"""Conexão com o PostgreSQL. Os dados de acesso ficam no arquivo .env."""
from pathlib import Path

import pandas as pd
import psycopg
from dotenv import load_dotenv

RAIZ = Path(__file__).resolve().parent.parent
load_dotenv(RAIZ / ".env")


def conectar():
    # o psycopg lê sozinho as variáveis PGHOST, PGUSER, PGPASSWORD...
    return psycopg.connect()


def consultar(conexao, sql):
    cursor = conexao.execute(sql)
    return pd.DataFrame(cursor.fetchall(), columns=[c.name for c in cursor.description])


def inserir(conexao, tabela, df):
    """Copia a tabela inteira de uma vez, bem mais rápido que um INSERT por linha."""
    colunas = ", ".join(df.columns)
    with conexao.cursor().copy(f"COPY {tabela} ({colunas}) FROM STDIN") as copia:
        for linha in df.astype(object).itertuples(index=False):
            copia.write_row(linha)
