# Vaga Perdida

Quando um paciente falta à consulta com especialista, a vaga se perde e a fila continua do mesmo tamanho. Este protótipo tenta agir antes: mostra quais consultas têm mais risco de falta e, se a vaga for liberada, sugere quem da fila pode entrar no lugar.

> **Os dados são todos fictícios.** Um script inventa os pacientes, as unidades e a agenda.

![Painel com a lista de vagas em risco e as sugestões de encaixe](docs/painel.png)

## Por que fiz

Já trabalhei com indicadores de absenteísmo. A gente montava o painel, via quantas vagas tinham sido perdidas e parava aí. Era bom para enxergar o problema, mas não resolvia nada.

Fiquei com vontade de testar o contrário: olhar para a consulta que ainda vai acontecer, enquanto dá tempo de ligar para alguém.

E não é pouca vaga. Na rede estadual de São Paulo, a fila por consultas chegou a 1,65 milhão de pedidos em junho de 2026. No mesmo semestre, 21,6% dos pacientes agendados faltaram, em média, nas dez especialidades mais procuradas ([TCE-SP, 2026](https://www.tce.sp.gov.br/6524-fila-por-consultas-sus-estadual-sobe-28-sp-e-chega-165-milhao-pedidos-aponta-tce)).

## Como funciona

1. O modelo dá um risco de falta para cada consulta dos próximos dias.
2. A equipe diz quantas ligações consegue fazer, e o painel mostra por quem começar.
3. Alguém liga. Se o paciente confirmar, a vaga continua com ele.
4. Se ele não puder ir, aparecem até cinco pessoas da fila que podem ocupar o horário.
5. A equipe confere o protocolo, fala com a pessoa e confirma o encaixe.

## O que eu não quis que ele fizesse

**Cancelar consulta sozinho.** O risco só diz para quem ligar primeiro. Quem mora longe ou esperou meses pode ter um risco alto, e perder a vaga por causa disso seria injusto.

**Escolher paciente com IA.** Quem entra na vaga é definido por regra: primeiro a prioridade da regulação, depois o tempo de espera. E a palavra final é da equipe.

Também preferi uma regressão logística a um modelo mais complicado, porque dá para explicar o peso de cada informação no resultado.

## Funcionou?

Com dados fictícios, sim. Treinei com os primeiros 80% do histórico e testei no resto. Se a equipe ligasse só para os 20% com maior risco, chegaria a uns 35% das faltas. Ligando ao acaso, chegaria a 20%. A AUC ficou em 0,70.

Só que as faltas da base também saíram de regras inventadas, então esse número não diz como o modelo iria numa secretaria de verdade. Para isso, só testando com dado real.

## Como foi feito

| Parte | Ferramentas | O que faz |
|---|---|---|
| `vaga_perdida/` | Python, pandas, scikit-learn | gera os dados, treina o modelo e grava o risco de cada consulta |
| `banco/` | PostgreSQL | guarda tudo e define, em SQL, quem pode ocupar cada vaga |
| `api/` | Node.js, TypeScript, Express | entrega os dados para a tela e registra as decisões |
| `web/` | React, TypeScript, Vite | é a tela que a equipe usa |

A regra de encaixe fica no banco, numa view. Se duas pessoas da equipe tentarem encaixar o mesmo paciente em vagas diferentes ao mesmo tempo, o PostgreSQL deixa passar só uma.

## Como rodar

Testei no Windows com Python 3.14, Node.js 24 e PostgreSQL 18.

1. Crie um banco chamado `vagas_perdidas`.
2. Copie o `.env.example` para `.env` e preencha a senha.
3. No PowerShell, instale tudo e gere os dados:

```powershell
py -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
npm.cmd install
.\.venv\Scripts\python -m vaga_perdida.gerar_dados
.\.venv\Scripts\python -m vaga_perdida.modelo
```

4. Ligue a API e a tela, e abra http://localhost:5173:

```powershell
npm.cmd run dev
```

Os testes da API rodam com `npm.cmd test`, num schema separado, sem mexer nos dados do painel.

A agenda cobre os próximos cinco dias úteis. Quando ela vencer, rode de novo os dois comandos do Python. Isso apaga as decisões anteriores.

## O que falta

Para sair do protótipo, eu começaria por aqui:

- treinar com dados reais anonimizados, respeitando a LGPD;
- ver se o modelo erra mais com algum grupo de pacientes;
- conectar com o sistema de regulação e guardar quem tomou cada decisão.
