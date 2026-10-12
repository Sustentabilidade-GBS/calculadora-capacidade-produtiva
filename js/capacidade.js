/* =====================================================================
   CAPACIDADE.JS — Lógica da Calculadora de Capacidade Produtiva

   Responsabilidades:
     • leitura dos campos;
     • busca dos parâmetros (tabela em parametros.js);
     • validações;
     • cálculos e formatação (padrão brasileiro);
     • atualização dos resultados e da justificativa.

   Dependências (carregar antes deste arquivo):
     • parametros.js → parametrosProdutivos, catalogoProdutos, listaUFs,
                       fonteParametros
     • mascaras.js   → converterNumeroBR, lerNumeroCampo

   Organização: as funções de cálculo/validação/formatação são PURAS
   (não acessam o DOM) e são reaproveitadas pela página de testes.
   A camada de interface fica no final do arquivo.
   ===================================================================== */


/* ── CONSTANTES ────────────────────────────────────────────────────────
   Conversão física de unidade (não é parâmetro produtivo). */
const KG_POR_TONELADA = 1000;

const MENSAGENS = {
    AREA_VAZIA:    'Informe a área produtiva em hectares.',
    AREA_ZERO:     'A área produtiva deve ser maior que zero.',
    AREA_INVALIDA: 'Informe uma área produtiva válida.',
    PRODUTO_VAZIO: 'Selecione o produto.',
    UF_VAZIA:      'Selecione o Estado / UF.',
    SEM_PARAMETRO: 'Não existe fator de rendimento cadastrado para esta combinação de produto e UF.',
    SEM_PESO_SACA: 'Não existe peso de saca cadastrado para esta combinação de produto e UF.'
};

/* IDs dos elementos da interface. Centralizados aqui para que o HTML e
   a página de testes usem exatamente os mesmos identificadores.
   Todos são opcionais: se um elemento não existir na página, ele é
   simplesmente ignorado (o layout atual usa só formulário, texto e
   os cards de área, toneladas e sacas). */
const IDS = {
    area:            'area-produtiva',
    areaAviso:       'area-aviso',
    produto:         'produto',
    uf:              'uf',
    status:          'status-calculo',
    statusTexto:     'status-texto',
    kpiArea:         'kpi-area',
    kpiRendimento:   'kpi-rendimento',
    kpiKg:           'kpi-capacidade-kg',
    kpiToneladas:    'kpi-toneladas',
    kpiSacas:        'kpi-sacas',
    detProduto:      'det-produto',
    detUF:           'det-uf',
    detRendimento:   'det-rendimento',
    detPesoSaca:     'det-peso-saca',
    detFonte:        'det-fonte',
    justificativa:   'justificativa-texto',
    btnCopiar:       'btn-copiar',
    btnLimpar:       'btn-limpar',
    resumoFatores:   'resumo-fatores',
    formulaArea:     'formula-area',
    formulaRend:     'formula-rendimento',
    formulaKg:       'formula-kg',
    formulaTon:      'formula-toneladas',
    formulaSacas:    'formula-sacas',
    formulaPesoSaca: 'formula-peso-saca'
};

const TRACO = '—';


/* ── TABELA ATIVA ──────────────────────────────────────────────────────
   Por padrão usa `parametrosProdutivos`. A página de testes troca a
   tabela por uma tabela fictícia via definirTabelaParametros(). */
let tabelaAtiva = (typeof parametrosProdutivos !== 'undefined') ? parametrosProdutivos : {};

function definirTabelaParametros(tabela) { tabelaAtiva = tabela || {}; }
function obterTabelaParametros()        { return tabelaAtiva; }


/* =====================================================================
   FORMATAÇÃO (padrão brasileiro)
   ===================================================================== */

function formatarNumero(valor, casasMin = 0, casasMax = casasMin) {
    if (typeof valor !== 'number' || !Number.isFinite(valor)) return TRACO;
    return valor.toLocaleString('pt-BR', {
        minimumFractionDigits: casasMin,
        maximumFractionDigits: casasMax
    });
}

/** 1250.5 → "1.250,50 ha" */
function formatarArea(hectares)        { return formatarNumero(hectares, 2) + ' ha'; }

/** 3600 → "3.600 kg/ha" (até 2 casas, se o fator tiver decimais) */
function formatarRendimento(kgPorHa)   { return formatarNumero(kgPorHa, 0, 2) + ' kg/ha'; }

/** 4500000 → "4.500.000 kg" */
function formatarPeso(kg)              { return formatarNumero(kg, 0) + ' kg'; }

/** 4500 → "4.500,00 toneladas" */
function formatarToneladas(toneladas)  { return formatarNumero(toneladas, 2) + ' toneladas'; }

/** 75000 → "75.000 sacas" */
function formatarSacas(sacas)          { return formatarNumero(sacas, 0) + ' sacas'; }


/* =====================================================================
   PARÂMETROS
   ===================================================================== */

function valorPositivo(v) {
    return typeof v === 'number' && Number.isFinite(v) && v > 0;
}

/** Retorna o objeto de parâmetros de UF + produto, ou null se não existir. */
function buscarParametro(uf, produto, tabela = tabelaAtiva) {
    if (!uf || !produto || !tabela) return null;
    const porUF = tabela[uf];
    if (!porUF || typeof porUF !== 'object') return null;
    return porUF[produto] || null;
}

/** true quando a combinação tem rendimento E peso de saca válidos. */
function parametroCompleto(parametro) {
    return !!parametro
        && valorPositivo(parametro.rendimentoKgHa)
        && valorPositivo(parametro.pesoSacaKg);
}

/** Nome de exibição do produto (catálogo → código como reserva). */
function nomeProduto(codigo) {
    const catalogo = (typeof catalogoProdutos !== 'undefined') ? catalogoProdutos : {};
    return (catalogo[codigo] && catalogo[codigo].nome) || codigo;
}

/** Produtos presentes na tabela (alimenta o select "Produto"). */
function listarProdutos(tabela = tabelaAtiva) {
    const codigos = new Set();
    Object.values(tabela || {}).forEach(function (porUF) {
        Object.keys(porUF || {}).forEach(function (c) { codigos.add(c); });
    });
    return Array.from(codigos)
        .map(function (c) { return { codigo: c, nome: nomeProduto(c) }; })
        .sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
}

/** Quantas combinações UF/produto têm fator completo cadastrado. */
function contarFatores(tabela = tabelaAtiva) {
    let total = 0, cadastrados = 0;
    Object.values(tabela || {}).forEach(function (porUF) {
        Object.values(porUF || {}).forEach(function (p) {
            total++;
            if (parametroCompleto(p)) cadastrados++;
        });
    });
    return { total, cadastrados };
}


/* =====================================================================
   VALIDAÇÃO E CÁLCULO (funções puras)
   ===================================================================== */

/**
 * Valida a entrada. `entrada.area` deve ser número (NaN = vazio).
 * Retorna { valido, codigo, mensagem, campo, parametro }.
 *
 * Ordem: a falta de parâmetro é informada assim que produto e UF estão
 * escolhidos (mesmo sem área), para o usuário saber logo que aquela
 * combinação não pode ser calculada.
 */
function validarEntrada(entrada, tabela = tabelaAtiva) {
    const area    = entrada ? entrada.area : NaN;
    const produto = entrada ? entrada.produto : '';
    const uf      = entrada ? entrada.uf : '';

    const parametro = buscarParametro(uf, produto, tabela);
    const erro = function (codigo, campo) {
        return { valido: false, codigo, mensagem: MENSAGENS[codigo], campo, parametro };
    };

    if (produto && uf) {
        if (!parametro || !valorPositivo(parametro.rendimentoKgHa)) return erro('SEM_PARAMETRO', 'parametro');
        if (!valorPositivo(parametro.pesoSacaKg))                   return erro('SEM_PESO_SACA', 'parametro');
    }

    if (area === null || area === undefined || (typeof area === 'number' && Number.isNaN(area))) {
        return erro('AREA_VAZIA', 'area');
    }
    if (typeof area !== 'number' || !Number.isFinite(area) || area < 0) return erro('AREA_INVALIDA', 'area');
    if (area === 0)  return erro('AREA_ZERO', 'area');
    if (!produto)    return erro('PRODUTO_VAZIO', 'produto');
    if (!uf)         return erro('UF_VAZIA', 'uf');

    return { valido: true, codigo: 'OK', mensagem: '', campo: null, parametro };
}

/**
 * Cálculo principal.
 *   Capacidade (kg) = Área (ha) × Rendimento (kg/ha)
 *   Toneladas       = kg ÷ 1.000
 *   Sacas           = kg ÷ peso da saca (da tabela)
 */
function calcularCapacidade(areaHa, parametro) {
    const capacidadeKg = areaHa * parametro.rendimentoKgHa;
    return {
        areaHa,
        rendimentoKgHa:      parametro.rendimentoKgHa,
        pesoSacaKg:          parametro.pesoSacaKg,
        capacidadeKg,
        capacidadeToneladas: capacidadeKg / KG_POR_TONELADA,
        capacidadeSacas:     capacidadeKg / parametro.pesoSacaKg
    };
}

/** Valida + calcula. Retorna { ok, resultado } ou { ok:false, erro }. */
function processarCalculo(entrada, tabela = tabelaAtiva) {
    const validacao = validarEntrada(entrada, tabela);
    if (!validacao.valido) return { ok: false, erro: validacao };

    const resultado = calcularCapacidade(entrada.area, validacao.parametro);
    resultado.produto     = entrada.produto;
    resultado.nomeProduto = nomeProduto(entrada.produto);
    resultado.uf          = entrada.uf;
    return { ok: true, resultado };
}


/* =====================================================================
   JUSTIFICATIVA
   Um único conjunto de segmentos gera tanto o HTML (com destaque) quanto
   o texto puro copiado — os dois nunca ficam diferentes.
   ===================================================================== */

function nomeFonte() {
    return (typeof fonteParametros !== 'undefined' && fonteParametros.orgao) || 'CONAB';
}

function montarSegmentosJustificativa(r) {
    return [
        { texto: 'A área indicada possui aproximadamente ' },
        { texto: formatarNumero(r.areaHa, 2) + ' hectares', destaque: true },
        { texto: ' de área produtiva. Considerando o fator médio de rendimento estabelecido pela ' + nomeFonte() + ' para o Estado ' },
        { texto: r.uf, destaque: true },
        { texto: ', de ' },
        { texto: formatarRendimento(r.rendimentoKgHa), destaque: true },
        { texto: ', a capacidade estimada de produção da área é de aproximadamente ' },
        { texto: formatarPeso(r.capacidadeKg), destaque: true },
        { texto: ', o que corresponde a ' },
        { texto: formatarToneladas(r.capacidadeToneladas), destaque: true },
        { texto: ' e ' },
        { texto: formatarSacas(r.capacidadeSacas), destaque: true },
        { texto: ' de 60 kg.' }
    ];
}

function montarJustificativaTexto(resultado) {
    return montarSegmentosJustificativa(resultado).map(function (s) { return s.texto; }).join('');
}


/* =====================================================================
   INTERFACE (DOM)
   ===================================================================== */

let ultimoResultado = null;   // último cálculo válido (usado pelo "Copiar")

function el(chave) { return document.getElementById(IDS[chave]); }

function definirTexto(chave, texto) {
    const elemento = el(chave);
    if (elemento) elemento.textContent = texto;
}

/** Lê os três campos de entrada. */
function lerEntrada() {
    return {
        area:    lerNumeroCampo(el('area')),
        produto: el('produto') ? el('produto').value : '',
        uf:      el('uf') ? el('uf').value : ''
    };
}

/** Preenche os selects de Produto e UF a partir de parametros.js. */
function popularSelects() {
    const selProduto = el('produto');
    const selUF      = el('uf');

    if (selProduto) {
        selProduto.length = 1;   // mantém a opção "— Selecione —"
        listarProdutos().forEach(function (p) {
            selProduto.add(new Option(p.nome, p.codigo));
        });
    }
    if (selUF && typeof listaUFs !== 'undefined') {
        selUF.length = 1;
        listaUFs.forEach(function (u) {
            selUF.add(new Option(u.sigla + ' — ' + u.nome, u.sigla));
        });
    }
}

/** Exibe quantos fatores estão cadastrados na tabela. */
function atualizarResumoFatores() {
    const caixa = el('resumoFatores');
    if (!caixa) return;
    const { total, cadastrados } = contarFatores();
    const texto = caixa.querySelector('[data-resumo-texto]') || caixa;

    if (cadastrados === 0) {
        caixa.className = 'info-box info-box-warning';
        texto.innerHTML = '<strong>Nenhum fator de rendimento cadastrado ainda.</strong> '
            + 'Preencha os valores em <code>js/parametros.js</code> para habilitar o cálculo.';
    } else {
        caixa.className = 'info-box';
        texto.innerHTML = '<strong>' + cadastrados + ' de ' + total + '</strong> combinações de produto e UF '
            + 'possuem fator de rendimento cadastrado.';
    }
}

function atualizarStatus(tipo, mensagem) {
    const caixa = el('status');
    if (!caixa) return;
    caixa.dataset.estado = tipo;   // neutro | aviso | erro | ok
    definirTexto('statusTexto', mensagem);
}

function renderizarJustificativa(resultado, mensagem, tipo) {
    const alvo = el('justificativa');
    if (!alvo) return;
    alvo.replaceChildren();

    if (!resultado) {
        // Sem cálculo: o próprio card mostra o que falta (ou o aviso de fator ausente)
        alvo.classList.add('vazia');
        alvo.dataset.estado = tipo || 'neutro';
        alvo.textContent = mensagem || 'A justificativa será gerada automaticamente assim que área, produto e UF forem informados.';
        return;
    }

    alvo.classList.remove('vazia');
    alvo.dataset.estado = 'ok';
    montarSegmentosJustificativa(resultado).forEach(function (s) {
        if (s.destaque) {
            const forte = document.createElement('strong');
            forte.className = 'valor-destaque';
            forte.textContent = s.texto;
            alvo.appendChild(forte);
        } else {
            alvo.appendChild(document.createTextNode(s.texto));
        }
    });
}

/** Função central: lê, valida, calcula e atualiza toda a interface. */
function atualizarCalculo() {
    const entrada   = lerEntrada();
    const processo  = processarCalculo(entrada);
    const validacao = processo.ok ? { parametro: buscarParametro(entrada.uf, entrada.produto) } : processo.erro;
    const parametro = validacao.parametro;
    const temFator  = parametroCompleto(parametro);
    const areaValida = valorPositivo(entrada.area);

    // Aviso inline do campo área (zero / inválida)
    const campoArea = el('area');
    const avisoArea = el('areaAviso');
    const areaZeroOuInvalida = !Number.isNaN(entrada.area) && !areaValida;
    if (campoArea) campoArea.classList.toggle('campo-invalido', areaZeroOuInvalida);
    if (avisoArea) {
        avisoArea.hidden = !areaZeroOuInvalida;
        avisoArea.textContent = entrada.area === 0 ? MENSAGENS.AREA_ZERO : MENSAGENS.AREA_INVALIDA;
    }

    // Parâmetro aplicado (aparece assim que produto + UF têm fator)
    definirTexto('detProduto',    entrada.produto ? nomeProduto(entrada.produto) : TRACO);
    definirTexto('detUF',         entrada.uf || TRACO);
    definirTexto('detRendimento', temFator ? formatarRendimento(parametro.rendimentoKgHa) : TRACO);
    definirTexto('detPesoSaca',   temFator ? formatarNumero(parametro.pesoSacaKg, 0, 2) + ' kg' : TRACO);
    definirTexto('detFonte',      descreverFonte());

    // Indicadores
    definirTexto('kpiArea',       areaValida ? formatarNumero(entrada.area, 2) : TRACO);   // cards: só o número (a unidade está no título)
    definirTexto('kpiRendimento', temFator ? formatarRendimento(parametro.rendimentoKgHa) : TRACO);

    // Fórmula "Como o cálculo é realizado?" com os valores atuais
    definirTexto('formulaArea',     areaValida ? formatarArea(entrada.area) : TRACO);
    definirTexto('formulaRend',     temFator ? formatarRendimento(parametro.rendimentoKgHa) : TRACO);
    definirTexto('formulaPesoSaca', temFator ? formatarNumero(parametro.pesoSacaKg, 0, 2) + ' kg' : 'peso da saca');

    if (processo.ok) {
        const r = processo.resultado;
        ultimoResultado = r;
        definirTexto('kpiKg',        formatarNumero(r.capacidadeKg, 0));
        definirTexto('kpiToneladas', formatarNumero(r.capacidadeToneladas, 2));
        definirTexto('kpiSacas',     formatarNumero(r.capacidadeSacas, 0));
        definirTexto('formulaKg',    formatarPeso(r.capacidadeKg));
        definirTexto('formulaTon',   formatarToneladas(r.capacidadeToneladas));
        definirTexto('formulaSacas', formatarSacas(r.capacidadeSacas));
        atualizarStatus('ok', 'Estimativa calculada para ' + r.nomeProduto + ' em ' + r.uf + '.');
        renderizarJustificativa(r);
    } else {
        ultimoResultado = null;
        ['kpiKg', 'kpiToneladas', 'kpiSacas', 'formulaKg', 'formulaTon', 'formulaSacas']
            .forEach(function (k) { definirTexto(k, TRACO); });
        const codigo = processo.erro.codigo;
        const tipo = (codigo === 'SEM_PARAMETRO' || codigo === 'SEM_PESO_SACA') ? 'aviso'
                   : (codigo === 'AREA_ZERO' || codigo === 'AREA_INVALIDA') ? 'erro'
                   : 'neutro';
        atualizarStatus(tipo, processo.erro.mensagem);
        renderizarJustificativa(null, processo.erro.mensagem, tipo);
    }

    const btnCopiar = el('btnCopiar');
    if (btnCopiar) btnCopiar.disabled = !processo.ok;

    document.dispatchEvent(new CustomEvent('capacidade:atualizada', { detail: { ok: processo.ok } }));
    return processo;
}

function descreverFonte() {
    if (typeof fonteParametros === 'undefined') return nomeFonte();
    const partes = [nomeFonte()];
    if (fonteParametros.safraReferencia) partes.push('safra ' + fonteParametros.safraReferencia);
    return partes.join(' · ');
}

/** Zera campos e resultados. */
function limparCalculo() {
    const campoArea = el('area');
    if (campoArea) { campoArea.value = ''; delete campoArea.dataset.raw; }
    if (el('produto')) el('produto').value = '';
    if (el('uf'))      el('uf').value = '';
    atualizarCalculo();
    if (campoArea) campoArea.focus();
}

/** Copia apenas a frase final da justificativa, sem HTML. */
function copiarJustificativa() {
    if (!ultimoResultado) return Promise.resolve(false);
    const texto = montarJustificativaTexto(ultimoResultado);

    const copiaAlternativa = function () {
        const area = document.createElement('textarea');
        area.value = texto;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        area.remove();
        return ok;
    };

    if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(texto).then(function () { return true; }, copiaAlternativa);
    }
    return Promise.resolve(copiaAlternativa());
}

/** Liga os eventos. Pode ser chamada mais de uma vez com segurança. */
function inicializarCalculadora() {
    const campoArea = el('area');
    if (!campoArea || campoArea.dataset.calculadoraIniciada) return;
    campoArea.dataset.calculadoraIniciada = '1';

    popularSelects();
    atualizarResumoFatores();

    campoArea.addEventListener('input', atualizarCalculo);
    if (el('produto')) el('produto').addEventListener('change', atualizarCalculo);
    if (el('uf'))      el('uf').addEventListener('change', atualizarCalculo);

    if (el('btnLimpar')) el('btnLimpar').addEventListener('click', function () {
        limparCalculo();
        document.dispatchEvent(new CustomEvent('capacidade:limpo'));
    });
    if (el('btnCopiar')) el('btnCopiar').addEventListener('click', function () {
        copiarJustificativa().then(function (ok) {
            document.dispatchEvent(new CustomEvent('capacidade:copiado', { detail: { ok } }));
        });
    });

    atualizarCalculo();
}

document.addEventListener('DOMContentLoaded', inicializarCalculadora);
