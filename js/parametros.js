/* =====================================================================
   PARAMETROS.JS — Tabela de parâmetros produtivos
   Calculadora de Capacidade Produtiva

   ESTE É O ÚNICO ARQUIVO QUE PRECISA SER ALTERADO PARA CADASTRAR OU
   ATUALIZAR FATORES. Nenhum valor de produtividade fica no HTML ou na
   lógica de cálculo (capacidade.js).

   ─── COMO CADASTRAR UM FATOR ─────────────────────────────────────────
   Localize a UF e o produto e troque `null` pelo rendimento em kg/ha:

       MT: {
           SOJA: { rendimentoKgHa: 3600, pesoSacaKg: 60 },
       }

   • rendimentoKgHa → fator médio de rendimento (kg por hectare).
                      `null` (ou 0) = fator ainda NÃO cadastrado: o sistema
                      mostra o aviso de parâmetro ausente e não calcula.
   • pesoSacaKg     → peso da saca usado na conversão kg → sacas.

   ─── COMO INCLUIR UM PRODUTO NOVO ────────────────────────────────────
   1. Adicione o código e o nome em `catalogoProdutos` (nome exibido).
   2. Adicione o código dentro das UFs desejadas em `parametrosProdutivos`.
   A lista do campo "Produto" é montada automaticamente a partir da
   tabela — não é necessário editar o index.html.

   ─── EVOLUÇÃO FUTURA (não implementado) ──────────────────────────────
   Cada combinação UF/produto é um objeto, então novos campos podem ser
   acrescentados sem quebrar o cálculo atual, por exemplo:
   rendimentoMinKgHa, rendimentoMaxKgHa, safra, tipoSaca, etc.
   ===================================================================== */


/* ── FONTE DOS PARÂMETROS ──────────────────────────────────────────────
   `orgao` é usado no texto da justificativa ("...estabelecido pela CONAB...").
   Preencha safra e data quando os fatores oficiais forem cadastrados. */
const fonteParametros = {
    orgao: 'CONAB',
    safraReferencia: '2025/26',
    atualizadoEm: '2026-10-04'
};


/* ── CATÁLOGO DE PRODUTOS ──────────────────────────────────────────────
   Código (chave usada na tabela) → nome exibido na interface. */
const catalogoProdutos = {
    SOJA:   { nome: 'Soja' },
    MILHO:  { nome: 'Milho' }
};


/* ── UNIDADES DA FEDERAÇÃO ─────────────────────────────────────────────
   Lista exibida no campo "Estado / UF". */
const listaUFs = [
    { sigla: 'AC', nome: 'Acre' },
    { sigla: 'AL', nome: 'Alagoas' },
    { sigla: 'AP', nome: 'Amapá' },
    { sigla: 'AM', nome: 'Amazonas' },
    { sigla: 'BA', nome: 'Bahia' },
    { sigla: 'CE', nome: 'Ceará' },
    { sigla: 'DF', nome: 'Distrito Federal' },
    { sigla: 'ES', nome: 'Espírito Santo' },
    { sigla: 'GO', nome: 'Goiás' },
    { sigla: 'MA', nome: 'Maranhão' },
    { sigla: 'MT', nome: 'Mato Grosso' },
    { sigla: 'MS', nome: 'Mato Grosso do Sul' },
    { sigla: 'MG', nome: 'Minas Gerais' },
    { sigla: 'PA', nome: 'Pará' },
    { sigla: 'PB', nome: 'Paraíba' },
    { sigla: 'PR', nome: 'Paraná' },
    { sigla: 'PE', nome: 'Pernambuco' },
    { sigla: 'PI', nome: 'Piauí' },
    { sigla: 'RJ', nome: 'Rio de Janeiro' },
    { sigla: 'RN', nome: 'Rio Grande do Norte' },
    { sigla: 'RS', nome: 'Rio Grande do Sul' },
    { sigla: 'RO', nome: 'Rondônia' },
    { sigla: 'RR', nome: 'Roraima' },
    { sigla: 'SC', nome: 'Santa Catarina' },
    { sigla: 'SP', nome: 'São Paulo' },
    { sigla: 'SE', nome: 'Sergipe' },
    { sigla: 'TO', nome: 'Tocantins' },
];


/* ── TABELA DE PARÂMETROS PRODUTIVOS ───────────────────────────────────
   Estrutura: UF → Produto → parâmetros
   Fatores CONAB — safra 2025/26 (ver fonteParametros). Soja e Milho, 27 UFs. */
const parametrosProdutivos = {

    // Acre
    AC: {
        SOJA:   { rendimentoKgHa: 3896, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 4412, pesoSacaKg: 60 }
    },

    // Alagoas
    AL: {
        SOJA:   { rendimentoKgHa: 3600, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 5000, pesoSacaKg: 60 }
    },

    // Amapá
    AP: {
        SOJA:   { rendimentoKgHa: 2650, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 5000, pesoSacaKg: 60 }
    },

    // Amazonas
    AM: {
        SOJA:   { rendimentoKgHa: 3233, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 5000, pesoSacaKg: 60 }
    },

    // Bahia
    BA: {
        SOJA:   { rendimentoKgHa: 4260, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 2400, pesoSacaKg: 60 }
    },

    // Ceará
    CE: {
        SOJA:   { rendimentoKgHa: 3718, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 1254, pesoSacaKg: 60 }
    },

    // Distrito Federal
    DF: {
        SOJA:   { rendimentoKgHa: 4040, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 6250, pesoSacaKg: 60 }
    },

    // Espírito Santo
    ES: {
        SOJA:   { rendimentoKgHa: 4000, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 4532, pesoSacaKg: 60 }
    },

    // Goiás
    GO: {
        SOJA:   { rendimentoKgHa: 3910, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 5027, pesoSacaKg: 60 }
    },

    // Maranhão
    MA: {
        SOJA:   { rendimentoKgHa: 3552, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 5082, pesoSacaKg: 60 }
    },

    // Mato Grosso
    MT: {
        SOJA:   { rendimentoKgHa: 3969, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 7681, pesoSacaKg: 60 }
    },

    // Mato Grosso do Sul
    MS: {
        SOJA:   { rendimentoKgHa: 3603, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 6278, pesoSacaKg: 60 }
    },

    // Minas Gerais
    MG: {
        SOJA:   { rendimentoKgHa: 3910, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 5629, pesoSacaKg: 60 }
    },

    // Pará
    PA: {
        SOJA:   { rendimentoKgHa: 3785, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 5086, pesoSacaKg: 60 }
    },

    // Paraíba
    PB: {
        SOJA:   { rendimentoKgHa: 4000, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 543, pesoSacaKg: 60 }
    },

    // Paraná
    PR: {
        SOJA:   { rendimentoKgHa: 3777, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 5920, pesoSacaKg: 60 }
    },

    // Pernambuco
    PE: {
        SOJA:   { rendimentoKgHa: 3000, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 788, pesoSacaKg: 60 }
    },

    // Piauí
    PI: {
        SOJA:   { rendimentoKgHa: 3966, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 4549, pesoSacaKg: 60 }
    },

    // Rio de Janeiro
    RJ: {
        SOJA:   { rendimentoKgHa: 4000, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 5000, pesoSacaKg: 60 }
    },

    // Rio Grande do Norte
    RN: {
        SOJA:   { rendimentoKgHa: 4000, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 516, pesoSacaKg: 60 }
    },

    // Rio Grande do Sul
    RS: {
        SOJA:   { rendimentoKgHa: 2769, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 5000, pesoSacaKg: 60 }
    },

    // Rondônia
    RO: {
        SOJA:   { rendimentoKgHa: 3927, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 5176, pesoSacaKg: 60 }
    },

    // Roraima
    RR: {
        SOJA:   { rendimentoKgHa: 2958, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 5000, pesoSacaKg: 60 }
    },

    // Santa Catarina
    SC: {
        SOJA:   { rendimentoKgHa: 3850, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 5000, pesoSacaKg: 60 }
    },

    // São Paulo
    SP: {
        SOJA:   { rendimentoKgHa: 3845, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 5900, pesoSacaKg: 60 }
    },

    // Sergipe
    SE: {
        SOJA:   { rendimentoKgHa: 4000, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 5000, pesoSacaKg: 60 }
    },

    // Tocantins
    TO: {
        SOJA:   { rendimentoKgHa: 3642, pesoSacaKg: 60 },
        MILHO:  { rendimentoKgHa: 5114, pesoSacaKg: 60 }
    },
};