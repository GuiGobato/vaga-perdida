# Vaga Perdida

Quando um paciente falta à consulta com especialista, a vaga se perde e a fila continua do mesmo tamanho. Este protótipo tenta agir antes: mostra quais consultas têm mais risco de falta e, se a vaga for liberada, sugere quem da fila pode entrar no lugar.

> **Os dados são todos fictícios.** Um script inventa os pacientes, as unidades e a agenda.

## Por que fiz

Já trabalhei com indicadores de absenteísmo. A gente montava o painel, via quantas vagas tinham sido perdidas e parava aí. Era bom para enxergar o problema, mas não resolvia nada.

Fiquei com vontade de testar o contrário: olhar para a consulta que ainda vai acontecer, enquanto dá tempo de ligar para alguém.

E não é pouca vaga. Um estudo na Região Metropolitana do Espírito Santo encontrou 38,6% de faltas nas consultas especializadas entre 2014 e 2016 ([Beltrame et al., 2019](https://www.scielo.br/j/sdeb/a/BYJbCp6ZBz9NCynKt3h3X3J/)).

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

## Como rodar

Testei com Python 3.14 no Windows. No PowerShell:

```powershell
py -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python -m streamlit run app.py
```

Na primeira vez, o painel cria os dados sozinho. Depois disso, dá para ver os números do modelo e rodar os testes:

```powershell
.\.venv\Scripts\python -m vaga_perdida.modelo
.\.venv\Scripts\python -m pytest
```

## O que falta

Para sair do protótipo, eu começaria por aqui:

- treinar com dados reais anonimizados, respeitando a LGPD;
- ver se o modelo erra mais com algum grupo de pacientes;
- conectar com o sistema de regulação e guardar quem tomou cada decisão.
