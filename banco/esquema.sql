-- Recria o banco do zero. Os dados são fictícios, então pode apagar sem medo.
DROP VIEW IF EXISTS candidatos;
DROP TABLE IF EXISTS decisoes, fila, vagas, historico;
DROP TYPE IF EXISTS prioridade;

-- A ordem do ENUM é a ordem da regulação: Vermelho vem primeiro no ORDER BY.
CREATE TYPE prioridade AS ENUM ('Vermelho', 'Amarelo', 'Verde', 'Azul');

-- Consultas que já aconteceram. É com elas que o modelo aprende.
CREATE TABLE historico (
    id                   integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    data                 date NOT NULL,
    hora                 time NOT NULL,
    especialidade        text NOT NULL,
    unidade              text NOT NULL,
    idade                integer NOT NULL,
    dias_espera          integer NOT NULL,
    distancia_km         real NOT NULL,
    consultas_anteriores integer NOT NULL,
    faltas_anteriores    integer NOT NULL,
    confirmou            boolean NOT NULL,
    faltou               boolean NOT NULL
);

-- Consultas dos próximos dias. O risco é preenchido pelo modelo em Python.
CREATE TABLE vagas (
    id                   text PRIMARY KEY,
    paciente             text NOT NULL,
    data                 date NOT NULL,
    hora                 time NOT NULL,
    especialidade        text NOT NULL,
    unidade              text NOT NULL,
    idade                integer NOT NULL,
    dias_espera          integer NOT NULL,
    distancia_km         real NOT NULL,
    consultas_anteriores integer NOT NULL,
    faltas_anteriores    integer NOT NULL,
    confirmou            boolean NOT NULL,
    risco                real CHECK (risco BETWEEN 0 AND 1)
);

CREATE TABLE fila (
    id                 text PRIMARY KEY,
    especialidade      text NOT NULL,
    prioridade         prioridade NOT NULL,
    entrada_fila       date NOT NULL,
    turno              text NOT NULL CHECK (turno IN ('Manhã', 'Tarde', 'Qualquer')),
    aceita_encaixe     boolean NOT NULL,
    contato_atualizado boolean NOT NULL
);

-- O que a equipe decidiu para cada vaga.
-- O UNIQUE impede que a mesma pessoa da fila ocupe duas vagas.
CREATE TABLE decisoes (
    vaga_id     text PRIMARY KEY REFERENCES vagas,
    situacao    text NOT NULL CHECK (situacao IN ('confirmada', 'liberada', 'reocupada')),
    fila_id     text UNIQUE REFERENCES fila,
    decidido_em timestamptz NOT NULL DEFAULT now(),
    CHECK ((situacao = 'reocupada') = (fila_id IS NOT NULL))
);

-- Quem da fila pode ocupar cada vaga. Risco de falta não entra nessa conta.
CREATE VIEW candidatos AS
SELECT v.id AS vaga_id, f.id AS fila_id, f.prioridade, f.entrada_fila
FROM vagas v
JOIN fila f
  ON f.especialidade = v.especialidade
 AND f.turno IN ('Qualquer', CASE WHEN v.hora < '12:00' THEN 'Manhã' ELSE 'Tarde' END)
WHERE f.aceita_encaixe
  AND f.contato_atualizado
  AND NOT EXISTS (SELECT 1 FROM decisoes d WHERE d.fila_id = f.id);
