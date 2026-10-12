# Calculadora de Capacidade Produtiva

**Estimativa de produção por área, produto e Estado.**

Aplicação web estática (HTML, CSS e JavaScript puro). Ela não tem backend, banco de dados nem framework, e não chama nenhuma API externa para calcular: tudo roda no navegador.

---

## Como usar

1. Abra o `index.html` direto no navegador, com duplo clique. Não precisa de servidor.
2. Informe a **área produtiva (ha)**, o **produto** e a **UF**.
3. O texto pronto (justificativa) e os cards de **Área (ha)**, **Capacidade em toneladas**, **Capacidade em kg** e **Capacidade em sacas** são atualizados automaticamente a cada alteração. Os cards mostram só o número (a unidade está no título) e cada um tem um botão para copiar o valor.

A página tem só três blocos: dados de preenchimento → texto pronto (com os botões Copiar e Limpar) → cards (com botão copiar). Enquanto o cálculo não é possível, o próprio card do texto mostra o que falta preencher ou o aviso de fator não cadastrado.

> **Estado atual:** fatores de Soja e Milho cadastrados para as 27 UFs (CONAB, safra 2025/26). Uma combinação sem fator mostra o aviso
> *"Não existe fator de rendimento cadastrado para esta combinação de produto e UF."*

---

## Cálculo

```text
Capacidade (kg) = Área produtiva (ha) × Rendimento médio (kg/ha)
Toneladas       = Capacidade (kg) ÷ 1.000
Sacas           = Capacidade (kg) ÷ peso da saca (kg)   ← vem da tabela
```

O rendimento e o peso da saca vêm da combinação **UF + Produto** na tabela de parâmetros. Nenhum desses valores fica fixo na função de cálculo.

### Justificativa gerada

> A área indicada possui aproximadamente **X hectares** de área produtiva. Considerando o fator médio de rendimento estabelecido pela CONAB para o Estado **UF**, de **N kg/ha**, a capacidade estimada de produção da área é de aproximadamente **K kg**, o que corresponde a **T toneladas** e **S sacas** de 60 kg.

O botão **Copiar justificativa** copia só esse texto, sem HTML. O nome do órgão vem de `fonteParametros.orgao`.

---

## Cadastrando os fatores (`js/parametros.js`)

Este é o único arquivo que precisa ser editado. A estrutura é **UF → Produto → parâmetros**:

```javascript
const parametrosProdutivos = {
    MT: {
        SOJA:  { rendimentoKgHa: 3600, pesoSacaKg: 60 },   // ← troque null pelo fator oficial
        MILHO: { rendimentoKgHa: null, pesoSacaKg: 60 },   // null = ainda não cadastrado
    },
};
```

| Campo            | Significado                                                            |
|------------------|------------------------------------------------------------------------|
| `rendimentoKgHa` | Fator médio de rendimento (kg/ha). `null` ou `0` = sem fator → não calcula |
| `pesoSacaKg`     | Peso da saca usado na conversão kg → sacas                              |

O mesmo arquivo também traz:

- `fonteParametros`: órgão (usado na justificativa), safra de referência e data de atualização.
- `catalogoProdutos`: código → nome exibido na interface.
- `listaUFs`: as 27 UFs exibidas no campo "Estado / UF".

**Para incluir um produto novo:** adicione-o em `catalogoProdutos` e dentro das UFs desejadas. O campo "Produto" é montado automaticamente a partir da tabela, sem editar o HTML.

Depois de editar, abra `paginas/teste_calculos.html`. O grupo **"Integridade da tabela oficial"** aponta qualquer valor digitado de forma inválida.

---

## Estrutura

```text
calculadora-capacidade-produtiva/
├── index.html                 Página principal
├── css/
│   ├── style.css              Design system (tokens, navbar, cards, formulários, botões, FAQ, footer)
│   ├── index.css              Estilos da página principal (indicadores, justificativa, fórmula)
│   └── paginas.css            Estilos do guia e da página de testes
├── js/
│   ├── parametros.js          SOMENTE parâmetros: produtos, UFs, rendimento, peso da saca, fonte
│   ├── mascaras.js            Máscara decimal BR e conversão texto → número
│   ├── capacidade.js          Leitura, busca de parâmetro, validação, cálculo, formatação e atualização da tela
│   └── visual.js              Menu mobile, link ativo, destaque dos indicadores e avisos (toast)
├── paginas/
│   ├── guia_rapido.html       Guia de uso e de manutenção dos parâmetros
│   └── teste_calculos.html    Testes automatizados (unidade + integração com a interface)
├── img/
│   ├── adm-logo.png           Logo ADM (fundo transparente)
│   └── faixa-adm.jpg          Faixa institucional (mesma dos slides ADM)
└── README.md
```

Os scripts são carregados nesta ordem: `parametros.js` → `mascaras.js` → `capacidade.js` → `visual.js`.

### Funções principais (`capacidade.js`)

| Função | Papel |
|---|---|
| `buscarParametro(uf, produto)` | Retorna os parâmetros da combinação, ou `null` |
| `validarEntrada(entrada)` | Retorna `{ valido, codigo, mensagem }` |
| `calcularCapacidade(areaHa, parametro)` | Função pura que devolve kg, toneladas e sacas |
| `processarCalculo(entrada)` | Valida e calcula |
| `montarJustificativaTexto(resultado)` | Monta o texto puro da justificativa |
| `formatarNumero / formatarArea / formatarRendimento / formatarPeso / formatarToneladas / formatarSacas` | Formatação no padrão brasileiro |
| `atualizarCalculo()` | Lê a tela, calcula e atualiza tudo |
| `limparCalculo()` | Botão "Novo cálculo / Limpar" |

As funções de cálculo, validação e formatação não acessam o DOM, por isso podem ser testadas isoladamente.

---

## Identidade visual

Segue o padrão ADM da apresentação de Sustentabilidade:

| Uso | Cor |
|---|---|
| Azul ADM: títulos, textos de destaque, ícones, rodapé | `#012169` |
| Verde ADM: barras de acento, bordas, sublinhado dos valores | `#8BC400` |
| Fundo e cabeçalho dos cards (cinza-azulado) | `#F2F5F9` |

As cores ficam como variáveis no topo de `css/style.css` (`--navy` e `--verde`). Para texto verde usei uma versão mais escura (`--verde-texto: #4F7A00`), porque o `#8BC400` puro fica pouco legível sobre fundo branco.

## Validações

| Situação | Comportamento |
|---|---|
| Área vazia | Não calcula: "Informe a área produtiva em hectares." |
| Área igual a zero | Não calcula: aviso no campo e no resultado |
| Produto não selecionado | Não calcula |
| UF não selecionada | Não calcula |
| Produto + UF sem fator | Não calcula: **"Não existe fator de rendimento cadastrado para esta combinação de produto e UF."** |
| Peso da saca ausente | Não calcula: aviso específico |

O aviso de fator ausente aparece assim que produto e UF são escolhidos, mesmo antes de a área ser digitada.

## Formatação

| Valor | Exemplo |
|---|---|
| Área | `1.250,50 ha` |
| Rendimento | `3.600 kg/ha` |
| Capacidade | `4.500.000 kg` |
| Toneladas | `4.500,00 toneladas` |
| Sacas | `75.000 sacas` |

O campo de área aceita decimais com vírgula, insere os pontos de milhar sozinho e trata um ponto digitado (sem vírgula) como separador decimal. Valores colados em formato BR ou US são convertidos.

---

## Testes

Abra `paginas/teste_calculos.html`. Os testes usam as funções reais do sistema com uma **tabela fictícia, só para teste**, e cobrem:

- área inteira e decimal;
- produto e UF válidos;
- produto sem parâmetro e UF sem parâmetro;
- área zero e campos vazios;
- conversões kg → toneladas e kg → sacas;
- alteração de produto, de UF e de área;
- atualização da justificativa e o botão Limpar;
- integridade da tabela oficial.

---

## Evolução futura (preparada, não implementada)

Cada combinação UF/produto é um objeto, então novos campos entram sem quebrar o cálculo atual. Entre eles: produtividade mínima, média e máxima; cenários conservador, base e otimista; safra; produção mensal ou anual; percentual de aproveitamento; outros tipos de saca e unidades; comparação entre áreas; histórico de cálculos.

Nada disso foi implementado, para não introduzir valores fictícios.

---

## Aba "Múltiplas Áreas"

Análise conjunta de várias áreas com o mesmo produto e a mesma UF. Fica em uma aba própria, ao lado da **Calculadora**, e não altera a calculadora individual.

1. Clique em **Múltiplas Áreas** no topo do painel (ou abra `index.html#multiplas-areas`).
2. Escolha **Produto** e **Estado / UF**. O fator CONAB é lido de `js/parametros.js`, a mesma tabela da calculadora.
3. Cadastre as áreas: nome (opcional) e hectares. Use **+ Adicionar Área** ou Enter no campo de hectares. Edite direto nos campos e remova pela lixeira.
4. Os totais, a tabela por área e o texto consolidado são recalculados a cada alteração. **Copiar** copia o texto.
5. Botões de cópia: nos cards (copia só o número) e **Copiar tabela** no Detalhamento por Área, que copia a tabela já formatada para colar no parecer (Word/Outlook mantêm bordas e negrito; no Excel cai em células). **Copiar em linhas** copia uma área por linha no formato `Área:… Hectares:… Rendimento (kg/ha):… Capacidade (kg):… Capacidade (t):…`, e o ícone ao fim de cada linha da tabela copia só aquela área.

**Tipo de análise** (seletor no card Áreas da Análise; começa em "Uma área"):

- **Uma área (soma de polígonos)**: só os hectares de cada polígono, sem campo de nome. Usa exatamente o texto da calculadora individual: *"A área indicada possui aproximadamente X hectares…"*.
- **Várias áreas (áreas distintas)**: cada área tem nome. Texto: *"As áreas indicadas, em conjunto, possuem aproximadamente X hectares de área produtiva. … a capacidade estimada de produção das áreas é de aproximadamente K kg, o que corresponde a T toneladas e S sacas de 60 kg."*
- Os nomes digitados em "Várias áreas" são guardados ao trocar para "Uma área" (ficam ocultos e não entram no cálculo). "Limpar análise" volta para "Uma área". O modo muda só o texto e os rótulos (Área/Polígono), nunca os números.

Regras: capacidade de cada área = hectares × rendimento (kg/ha); total = soma das áreas válidas. Áreas vazias, zeradas ou inválidas não entram na soma e são sinalizadas.

| Arquivo | Papel |
|---|---|
| `js/multiplas.js` | Estado, cálculo consolidado, interface e troca de abas (reaproveita funções de `capacidade.js` e `mascaras.js` sem alterá-las) |
| `css/multiplas.css` | Estilos isolados (prefixos `.abas-`, `.aba-`, `.ma-`) |
| `paginas/teste_multiplas.html` | Testes automatizados da aba, com os fatores oficiais |
