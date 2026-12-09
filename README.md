# Vaga Perdida

Protótipo que aponta quais consultas especializadas têm mais risco de falta e, quando uma vaga é liberada, sugere quem da fila pode ocupá-la.

> **Todos os dados são fictícios**, gerados por script. Não há paciente, unidade ou agenda real aqui, e os números servem só para demonstração.

## Por que fiz

Já trabalhei com indicadores de absenteísmo. O painel mostrava quantas vagas tinham sido perdidas, mas não ajudava ninguém a recuperar a próxima. Quis testar o passo seguinte: olhar para a agenda que ainda não aconteceu e dar à equipe algo para fazer.

O problema é grande. Na Região Metropolitana do Espírito Santo, entre 2014 e 2016, 38,6% das consultas especializadas agendadas terminaram em falta ([Beltrame et al., 2019](https://www.scielo.br/j/sdeb/a/BYJbCp6ZBz9NCynKt3h3X3J/)).

## Como funciona

1. O modelo calcula o risco de falta de cada consulta dos próximos dias.
2. A equipe informa quantas ligações consegue fazer, e o painel lista as consultas de maior risco.
3. Alguém liga. Se o paciente confirma, a vaga continua dele.
4. Se ele não vai, o painel sugere até cinco pessoas da fila.
5. A equipe confere o protocolo, fala com o paciente e confirma o encaixe.

## Decisões do projeto

- **Risco alto não cancela consulta.** Ele só define para quem ligar primeiro. Muitas vezes quem falta mora longe ou esperou demais, e tirar a vaga dessa pessoa pioraria o problema.
- **O modelo não escolhe quem entra.** A sugestão segue a prioridade da regulação e, dentro dela, o tempo de espera.
- **Regressão logística.** É simples e dá para explicar o peso de cada variável.

## Resultado

Treinei com os primeiros 80% do histórico e testei no restante. Ligando só para os 20% de maior risco, a equipe alcançaria cerca de 35% das faltas (AUC 0,70). Com ligações ao acaso, seriam 20%.

Como a base é sintética, isso mostra que o fluxo funciona, não que o modelo acertaria em uma secretaria de verdade.

## Como rodar

Precisa de Python 3.12 ou mais novo. No PowerShell:

```powershell
py -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python -m streamlit run app.py
```

Os dados são criados na primeira execução. Para ver a avaliação do modelo e rodar os testes:

```powershell
.\.venv\Scripts\python -m vaga_perdida.modelo
.\.venv\Scripts\python -m pytest
```

## O que falta para uso real

- Treinar e avaliar com dados reais anonimizados, seguindo a LGPD.
- Verificar se o modelo erra mais com algum grupo de pacientes.
- Integrar com o sistema de regulação e registrar quem tomou cada decisão.
