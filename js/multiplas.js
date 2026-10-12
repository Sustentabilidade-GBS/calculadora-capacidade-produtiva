/* =====================================================================
   MULTIPLAS.JS — Aba "Múltiplas Áreas"
   Calculadora de Capacidade Produtiva

   Funcionalidade INDEPENDENTE da calculadora individual:
     • estado, eventos e IDs próprios (prefixo "ma-");
     • nenhuma função de capacidade.js é alterada — apenas reutilizada;
     • tudo fica dentro de um IIFE; o único nome global criado é
       `MultiplasAreas` (usado pela página de testes).

   Reaproveita (sem modificar):
     • parametros.js → listaUFs, parametrosProdutivos (fatores CONAB)
     • mascaras.js   → converterNumeroBR, aplicarMascaras
     • capacidade.js → buscarParametro, parametroCompleto, listarProdutos,
                       nomeProduto, nomeFonte, calcularCapacidade,
                       formatarNumero, formatarArea, formatarRendimento,
                       formatarPeso, formatarToneladas, formatarSacas,
                       obterTabelaParametros, KG_POR_TONELADA
     • visual.js     → mostrarToast (se existir)

   Também controla a troca de abas (Calculadora ⇄ Múltiplas Áreas),
   que apenas mostra/oculta os painéis — a calculadora original continua
   no DOM e funcionando exatamente como antes.
   ===================================================================== */

(function () {
    'use strict';

    const TRACO_MA = '—';

    const MSG = {
        PRODUTO_VAZIO: 'Selecione o produto para calcular a análise.',
        UF_VAZIA:      'Selecione o Estado / UF para calcular a análise.',
        SEM_PARAMETRO: 'Não existe fator de rendimento cadastrado para esta combinação de produto e UF.',
        SEM_AREAS:     'Informe os hectares de pelo menos uma área para gerar a análise consolidada.',
        HA_NEGATIVO:   'Hectares não podem ser negativos.',
        HA_INVALIDO:   'Valor inválido. Use o formato 1.250,50.',
        HA_ZERO:       'Área com 0 ha não é contabilizada.'
    };


    /* =================================================================
       FUNÇÕES PURAS (sem DOM) — testáveis isoladamente
       ================================================================= */

    /**
     * Interpreta o texto de hectares de uma área.
     * Retorna { estado, valor, mensagem }:
     *   'vazio'    → sem valor (não contabiliza, sem erro)
     *   'invalido' → texto não numérico ou negativo (não contabiliza, erro)
     *   'zero'     → 0 ha (não contabiliza, aviso)
     *   'valido'   → número > 0
     */
    function validarHectares(texto) {
        const bruto = (texto === null || texto === undefined) ? '' : String(texto).trim();
        if (bruto === '') return { estado: 'vazio', valor: NaN, mensagem: '' };

        const negativo = /^-/.test(bruto.replace(/\s/g, ''));
        const valor = converterNumeroBR(bruto);
        if (negativo || (Number.isFinite(valor) && valor < 0)) {
            return { estado: 'invalido', valor: NaN, mensagem: MSG.HA_NEGATIVO };
        }
        if (!Number.isFinite(valor)) return { estado: 'invalido', valor: NaN, mensagem: MSG.HA_INVALIDO };
        if (valor === 0)             return { estado: 'zero', valor: 0, mensagem: MSG.HA_ZERO };
        return { estado: 'valido', valor: valor, mensagem: '' };
    }

    /* ── MODO DA ANÁLISE ───────────────────────────────────────────────
       'uma'    → uma única área formada por vários polígonos (soma);
                  usa o MESMO texto da calculadora individual.
       'varias' → várias áreas distintas; usa o texto "As áreas indicadas…". */
    const TERMOS = {
        uma:    { item: 'Polígono', itens: 'polígonos', itemMin: 'polígono', artigo: 'o' },
        varias: { item: 'Área',     itens: 'áreas',     itemMin: 'área',     artigo: 'a' }
    };

    function termos(modo) { return TERMOS[modo] || TERMOS.varias; }

    /** Sugestão automática: algum nome preenchido → várias áreas; nenhum → uma área. */
    function sugerirModo(areas) {
        const temNome = (areas || []).some(function (a) { return a && typeof a.nome === 'string' && a.nome.trim() !== ''; });
        return temNome ? 'varias' : 'uma';
    }

    /** Nome exibido: o informado ou "Área N" / "Polígono N" (posição na lista). */
    function nomeArea(area, posicao, modo) {
        const nome = area && typeof area.nome === 'string' ? area.nome.trim() : '';
        return nome || (termos(modo || 'varias').item + ' ' + posicao);
    }

    /**
     * Cálculo consolidado.
     * @param {Array<{nome:string, hectares:string|number}>} areas
     * @param {string} uf
     * @param {string} produto
     * @param {object} [tabela] tabela de parâmetros (padrão: a mesma da calculadora)
     * @param {string} [modo]   'uma' | 'varias' (padrão: sugerido pelos nomes)
     *
     * Cada área válida: kg = hectares × rendimento (calcularCapacidade de capacidade.js).
     * Total = soma das capacidades individuais.
     */
    function calcularConsolidado(areas, uf, produto, tabela, modo) {
        const tab = tabela || obterTabelaParametros();
        const lista = Array.isArray(areas) ? areas : [];
        const modoUsado = (modo === 'uma' || modo === 'varias') ? modo : sugerirModo(lista);

        // 1) Classifica as áreas (independe dos parâmetros)
        const validas = [];
        const ignoradas = [];
        lista.forEach(function (area, i) {
            const posicao = i + 1;
            const v = (typeof area.hectares === 'number')
                ? validarHectares(String(area.hectares).replace('.', ','))
                : validarHectares(area.hectares);
            const registro = { posicao: posicao, nome: nomeArea(area, posicao, modoUsado), validacao: v };
            if (v.estado === 'valido') { registro.hectares = v.valor; validas.push(registro); }
            else ignoradas.push(registro);
        });

        const totalHa = validas.reduce(function (s, a) { return s + a.hectares; }, 0);

        const base = {
            ok: false,
            erro: null,
            modo: modoUsado,
            uf: uf || '',
            produto: produto || '',
            nomeProduto: produto ? nomeProduto(produto) : '',
            parametro: null,
            itens: validas,
            ignoradas: ignoradas,
            qtdAreasValidas: validas.length,
            totalHa: totalHa,
            totalKg: NaN,
            totalToneladas: NaN,
            totalSacas: NaN
        };

        // 2) Parâmetros obrigatórios
        if (!produto) { base.erro = { codigo: 'PRODUTO_VAZIO', mensagem: MSG.PRODUTO_VAZIO }; return base; }
        if (!uf)      { base.erro = { codigo: 'UF_VAZIA',      mensagem: MSG.UF_VAZIA };      return base; }

        const parametro = buscarParametro(uf, produto, tab);
        if (!parametroCompleto(parametro)) {
            base.erro = { codigo: 'SEM_PARAMETRO', mensagem: MSG.SEM_PARAMETRO };
            return base;
        }
        base.parametro = parametro;

        // 3) Capacidade de cada área (função original, sem modificação)
        validas.forEach(function (a) { a.calculo = calcularCapacidade(a.hectares, parametro); });

        if (!validas.length) { base.erro = { codigo: 'SEM_AREAS', mensagem: MSG.SEM_AREAS }; return base; }

        // 4) Consolidação = soma dos resultados individuais
        const totalKg = validas.reduce(function (s, a) { return s + a.calculo.capacidadeKg; }, 0);
        base.totalKg        = totalKg;
        base.totalToneladas = totalKg / KG_POR_TONELADA;
        base.totalSacas     = totalKg / parametro.pesoSacaKg;
        base.ok = true;
        return base;
    }

    /**
     * Segmentos do texto (mesma fonte para HTML e texto copiado).
     *  • modo 'uma'    → exatamente o texto da calculadora individual
     *                    (montarSegmentosJustificativa de capacidade.js, sem alteração);
     *  • modo 'varias' → "As áreas indicadas, em conjunto, possuem…".
     */
    function montarSegmentosConsolidado(r) {
        if (r.modo === 'uma') {
            return montarSegmentosJustificativa({
                areaHa:              r.totalHa,
                uf:                  r.uf,
                rendimentoKgHa:      r.parametro.rendimentoKgHa,
                capacidadeKg:        r.totalKg,
                capacidadeToneladas: r.totalToneladas,
                capacidadeSacas:     r.totalSacas
            });
        }
        return [
            { texto: 'As áreas indicadas, em conjunto, possuem aproximadamente ' },
            { texto: formatarNumero(r.totalHa, 2) + ' hectares', destaque: true },
            { texto: ' de área produtiva. Considerando o fator médio de rendimento estabelecido pela ' + nomeFonte() + ' para o Estado ' },
            { texto: r.uf, destaque: true },
            { texto: ', de ' },
            { texto: formatarRendimento(r.parametro.rendimentoKgHa), destaque: true },
            { texto: ', a capacidade estimada de produção das áreas é de aproximadamente ' },
            { texto: formatarPeso(r.totalKg), destaque: true },
            { texto: ', o que corresponde a ' },
            { texto: formatarToneladas(r.totalToneladas), destaque: true },
            { texto: ' e ' },
            { texto: formatarSacas(r.totalSacas), destaque: true },
            { texto: ' de ' + formatarNumero(r.parametro.pesoSacaKg, 0, 2) + ' kg.' }
        ];
    }

    function montarTextoConsolidado(r) {
        if (!r || !r.ok) return '';
        return montarSegmentosConsolidado(r).map(function (s) { return s.texto; }).join('');
    }


    /* =================================================================
       INTERFACE (DOM)
       ================================================================= */

    let contadorId = 0;
    let modoAtual = 'uma';   // 'uma' (padrão) | 'varias' — escolhido no seletor
    let ultimoConsolidado = null;

    function $(id) { return document.getElementById(id); }

    function setTexto(id, texto) {
        const e = $(id);
        if (!e) return;
        if (e.textContent !== texto) {
            e.textContent = texto;
            if (e.hasAttribute('data-ma-anima')) {
                e.classList.remove('ma-atualizado');
                void e.offsetWidth;
                e.classList.add('ma-atualizado');
            }
        }
    }

    function lista() { return $('ma-lista-areas'); }
    function linhas() { return Array.from(lista().querySelectorAll('.ma-area')); }

    /** Lê as áreas da interface na ordem exibida. */
    function lerAreas() {
        return linhas().map(function (li) {
            return {
                nome: li.querySelector('.ma-input-nome').value,
                hectares: li.querySelector('.ma-input-ha').value
            };
        });
    }

    const ICONE_COPIAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>';

    const ICONE_REMOVER = '<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/></svg>';

    /** Cria uma linha de área (nome + hectares + remover). Edição é direta nos campos. */
    function criarLinha(dados) {
        contadorId++;
        const id = 'ma-area-' + contadorId;
        const li = document.createElement('li');
        li.className = 'ma-area';
        li.dataset.id = id;
        li.innerHTML =
            '<span class="ma-area-num" aria-hidden="true"></span>' +
            '<div class="ma-area-campo ma-area-campo-nome">' +
              '<label class="ma-sr" for="' + id + '-nome">Nome da área</label>' +
              '<input type="text" class="ma-input-nome" id="' + id + '-nome" maxlength="80" autocomplete="off">' +
            '</div>' +
            '<div class="ma-area-campo ma-area-campo-ha">' +
              '<label class="ma-sr" for="' + id + '-ha">Hectares</label>' +
              '<div class="input-unidade">' +
                '<input type="text" class="ma-input-ha" id="' + id + '-ha" placeholder="0,00"' +
                ' inputmode="decimal" autocomplete="off" data-mascara="decimal" data-casas="2" data-max-inteiros="9"' +
                ' aria-describedby="' + id + '-msg">' +
                '<span class="unidade" aria-hidden="true">ha</span>' +
              '</div>' +
            '</div>' +
            '<button type="button" class="ma-btn-remover" title="Remover área">' + ICONE_REMOVER +
              '<span class="ma-sr">Remover área</span></button>' +
            '<small class="ma-area-msg" id="' + id + '-msg" role="alert" hidden></small>';

        const inputNome = li.querySelector('.ma-input-nome');
        const inputHa   = li.querySelector('.ma-input-ha');
        if (dados && dados.nome) inputNome.value = dados.nome;

        // Máscara BR original (mascaras.js) — registrada antes do listener de recálculo
        aplicarMascaras(li);
        if (dados && dados.hectares !== undefined && dados.hectares !== '') {
            inputHa.value = String(dados.hectares);
            mascaraDecimalBR(inputHa);
        }

        inputNome.addEventListener('input', atualizar);
        inputHa.addEventListener('input', atualizar);

        inputNome.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') { e.preventDefault(); inputHa.focus(); }
        });
        inputHa.addEventListener('keydown', function (e) {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            const todas = linhas();
            const idx = todas.indexOf(li);
            if (idx === todas.length - 1) adicionarArea();
            else todas[idx + 1].querySelector('.ma-input-ha').focus();
        });

        li.querySelector('.ma-btn-remover').addEventListener('click', function () { removerArea(li); });
        return li;
    }

    function adicionarArea(dados, semFoco) {
        const li = criarLinha(dados);
        lista().appendChild(li);
        atualizar();
        if (!semFoco) {
            const alvo = (modoAtual === 'uma' || (dados && dados.nome)) ? li.querySelector('.ma-input-ha') : li.querySelector('.ma-input-nome');
            alvo.focus();
            li.scrollIntoView({ block: 'nearest' });
        }
        return li;
    }

    function removerArea(li) {
        const todas = linhas();
        const idx = todas.indexOf(li);
        li.remove();
        if (!linhas().length) adicionarArea(null, true);   // sempre mantém uma linha para digitar
        atualizar();
        const restantes = linhas();
        const proxima = restantes[Math.min(idx, restantes.length - 1)];
        if (proxima) proxima.querySelector('.ma-input-ha').focus();
        if (typeof mostrarToast === 'function') mostrarToast(termos(modoAtual).item + ' removid' + termos(modoAtual).artigo + '. Totais recalculados.', 'info');
    }

    function limparAnalise() {
        modoAtual = 'uma';   // volta ao padrão
        lista().replaceChildren();
        $('ma-produto').value = '';
        $('ma-uf').value = '';
        adicionarArea(null, true);
        atualizar();
        if (typeof mostrarToast === 'function') mostrarToast('Análise limpa. Pronto para uma nova análise.', 'info');
    }

    /** Atualiza numeração, placeholders e mensagens de cada linha. */
    function atualizarLinhas() {
        linhas().forEach(function (li, i) {
            const pos = i + 1;
            li.querySelector('.ma-area-num').textContent = pos;
            li.querySelector('.ma-input-nome').placeholder = termos(modoAtual).item + ' ' + pos;
            li.querySelector('.ma-btn-remover').title = 'Remover ' + nomeArea({ nome: li.querySelector('.ma-input-nome').value }, pos, modoAtual);

            const inputHa = li.querySelector('.ma-input-ha');
            const msg = li.querySelector('.ma-area-msg');
            const v = validarHectares(inputHa.value);
            li.dataset.estado = v.estado;
            inputHa.classList.toggle('campo-invalido', v.estado === 'invalido');
            msg.hidden = !v.mensagem;
            msg.textContent = v.mensagem;
            msg.dataset.tipo = v.estado;
        });
    }

    function popularSelectsMA() {
        const selProduto = $('ma-produto');
        const selUF = $('ma-uf');
        selProduto.length = 1;
        listarProdutos().forEach(function (p) { selProduto.add(new Option(p.nome, p.codigo)); });
        selUF.length = 1;
        (typeof listaUFs !== 'undefined' ? listaUFs : []).forEach(function (u) {
            selUF.add(new Option(u.sigla + ' — ' + u.nome, u.sigla));
        });
    }

    function renderizarParametro(r) {
        const caixa = $('ma-fator');
        const p = buscarParametro(r.uf, r.produto);
        if (r.produto && r.uf && parametroCompleto(p)) {
            caixa.dataset.estado = 'ok';
            setTexto('ma-fator-valor', formatarRendimento(p.rendimentoKgHa));
            setTexto('ma-fator-detalhe', r.nomeProduto + ' · ' + r.uf + ' · saca de ' + formatarNumero(p.pesoSacaKg, 0, 2) + ' kg · '
                + nomeFonte() + (typeof fonteParametros !== 'undefined' && fonteParametros.safraReferencia ? ' safra ' + fonteParametros.safraReferencia : ''));
        } else if (r.produto && r.uf) {
            caixa.dataset.estado = 'aviso';
            setTexto('ma-fator-valor', TRACO_MA);
            setTexto('ma-fator-detalhe', MSG.SEM_PARAMETRO);
        } else {
            caixa.dataset.estado = 'neutro';
            setTexto('ma-fator-valor', TRACO_MA);
            setTexto('ma-fator-detalhe', 'Selecione produto e UF para carregar o fator.');
        }
    }

    function renderizarTabela(r) {
        const corpo = $('ma-tabela-corpo');
        corpo.replaceChildren();

        if (!r.itens.length) {
            const tr = document.createElement('tr');
            tr.className = 'ma-tabela-vazia';
            const td = document.createElement('td');
            td.colSpan = 6;
            td.textContent = 'Nenhum' + (modoAtual === 'varias' ? 'a área' : ' polígono') + ' com hectares válidos.';
            tr.appendChild(td);
            corpo.appendChild(tr);
        }

        r.itens.forEach(function (a, idx) {
            const tr = document.createElement('tr');
            const celulas = [
                a.nome,
                formatarArea(a.hectares),
                a.calculo ? formatarRendimento(a.calculo.rendimentoKgHa) : TRACO_MA,
                a.calculo ? formatarPeso(a.calculo.capacidadeKg) : TRACO_MA,
                a.calculo ? formatarNumero(a.calculo.capacidadeToneladas, 2) + ' t' : TRACO_MA
            ];
            celulas.forEach(function (texto, i) {
                const td = document.createElement(i === 0 ? 'th' : 'td');
                if (i === 0) td.scope = 'row';
                td.textContent = texto;
                tr.appendChild(td);
            });
            // Copiar só esta linha (no formato "Área:… Hectares:…")
            const tdCopiar = document.createElement('td');
            tdCopiar.className = 'ma-col-copiar';
            if (r.ok) {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'ma-btn-copiar-linha';
                b.title = 'Copiar linha de ' + a.nome;
                b.setAttribute('aria-label', 'Copiar linha de ' + a.nome);
                b.innerHTML = ICONE_COPIAR;
                b.addEventListener('click', function () {
                    if (!ultimoConsolidado || !ultimoConsolidado.itens[idx]) return;
                    const linha = montarLinhaTexto(ultimoConsolidado.itens[idx], ultimoConsolidado.modo);
                    copiarTextoPuro(linha).then(function (ok) { avisarCopia(ok, 'Linha copiada: ' + ultimoConsolidado.itens[idx].nome); });
                });
                tdCopiar.appendChild(b);
            }
            tr.appendChild(tdCopiar);
            corpo.appendChild(tr);
        });

        setTexto('ma-tot-ha', r.itens.length ? formatarArea(r.totalHa) : TRACO_MA);
        setTexto('ma-tot-kg', r.ok ? formatarPeso(r.totalKg) : TRACO_MA);
        setTexto('ma-tot-t',  r.ok ? formatarNumero(r.totalToneladas, 2) + ' t' : TRACO_MA);

        const nota = $('ma-nota-ignoradas');
        const ignoradasComValor = r.ignoradas.filter(function (a) { return a.validacao.estado !== 'vazio'; });
        const vazias = r.ignoradas.length - ignoradasComValor.length;
        const partes = [];
        if (ignoradasComValor.length) partes.push(ignoradasComValor.length + (ignoradasComValor.length === 1 ? ' área com valor inválido ou zerado' : ' áreas com valor inválido ou zerado'));
        if (vazias) partes.push(vazias + (vazias === 1 ? ' área sem hectares preenchidos' : ' áreas sem hectares preenchidos'));
        nota.hidden = !partes.length;
        nota.textContent = partes.length ? 'Não contabilizadas: ' + partes.join(' e ') + '.' : '';
    }

    function renderizarTexto(r) {
        const alvo = $('ma-texto');
        alvo.replaceChildren();
        if (!r.ok) {
            alvo.classList.add('vazia');
            const codigo = r.erro && r.erro.codigo;
            alvo.dataset.estado = codigo === 'SEM_PARAMETRO' ? 'aviso' : 'neutro';
            alvo.textContent = r.erro ? r.erro.mensagem : '';
            return;
        }
        alvo.classList.remove('vazia');
        alvo.dataset.estado = 'ok';
        montarSegmentosConsolidado(r).forEach(function (s) {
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

    /** Ajusta seletor e rótulos da tela conforme o modo (uma área × várias áreas). */
    function renderizarModo() {
        const t = termos(modoAtual);
        document.querySelectorAll('.ma-modo-opcao').forEach(function (b) {
            const ativo = b.dataset.modo === modoAtual;
            b.setAttribute('aria-checked', String(ativo));
            b.tabIndex = ativo ? 0 : -1;
        });
        setTexto('ma-modo-origem', modoAtual === 'uma'
            ? 'Os polígonos são somados e tratados como uma única área. Informe só os hectares.'
            : 'Cada área tem nome próprio e entra no texto como áreas distintas.');
        setTexto('ma-ajuda', modoAtual === 'uma'
            ? 'Informe os hectares de cada polígono; eles são somados como uma única área. Aceita decimais (ex.: 1.250,50). Pressione Enter nos hectares para ir ao próximo polígono ou criar um novo.'
            : 'Edite o nome e os hectares direto nos campos. Aceita decimais (ex.: 1.250,50). Pressione Enter nos hectares para ir à próxima área ou criar uma nova.');
        // Em "uma área" não há campo de nome (a tela mostra só os hectares)
        const cab = document.querySelector('.ma-lista-cabecalho');
        if (cab) cab.dataset.modo = modoAtual;
        if (lista()) lista().dataset.modo = modoAtual;
        setTexto('ma-th-nome', t.item);
        setTexto('ma-txt-adicionar', 'Adicionar ' + t.item);
        setTexto('ma-dt-validas', t.item === 'Área' ? 'Áreas válidas' : 'Polígonos válidos');
        const sec = $('ma-resultados');
        if (sec) sec.dataset.modo = modoAtual;
    }

    function escolherModo(modo) {
        if (modo === 'uma' || modo === 'varias') modoAtual = modo;
        atualizar();
    }

    /** Função central da aba: lê, calcula e atualiza tudo. */
    function atualizar() {
        if (!lista()) return null;

        // Em "uma área" o campo de nome fica oculto: nomes digitados antes são ignorados (e preservados ao voltar a "várias")
        const areas = lerAreas().map(function (a) { return modoAtual === 'uma' ? { nome: '', hectares: a.hectares } : a; });
        renderizarModo();
        atualizarLinhas();

        const r = calcularConsolidado(areas, $('ma-uf').value, $('ma-produto').value, undefined, modoAtual);
        ultimoConsolidado = r.ok ? r : null;

        renderizarParametro(r);

        // Indicadores
        setTexto('ma-kpi-qtd', String(r.qtdAreasValidas) + (areas.length !== r.qtdAreasValidas ? ' de ' + areas.length : ''));
        setTexto('ma-kpi-ha', r.qtdAreasValidas ? formatarNumero(r.totalHa, 2) : TRACO_MA);
        setTexto('ma-kpi-kg', r.ok ? formatarNumero(r.totalKg, 0) : TRACO_MA);
        setTexto('ma-kpi-t',  r.ok ? formatarNumero(r.totalToneladas, 2) : TRACO_MA);
        setTexto('ma-kpi-sacas', r.ok ? formatarNumero(r.totalSacas, 0) : TRACO_MA);
        setTexto('ma-kpi-sacas-label', 'Capacidade em sacas' + (r.parametro ? ' (' + formatarNumero(r.parametro.pesoSacaKg, 0, 2) + ' kg)' : ''));
        setTexto('ma-kpi-produto', r.produto ? r.nomeProduto : TRACO_MA);
        setTexto('ma-kpi-uf', r.uf || TRACO_MA);
        setTexto('ma-kpi-rend', r.parametro ? formatarRendimento(r.parametro.rendimentoKgHa) : TRACO_MA);

        const t = termos(modoAtual);
        setTexto('ma-contagem', areas.length + ' ' + (areas.length === 1 ? t.itemMin + ' cadastrad' + t.artigo : t.itens + ' cadastrad' + t.artigo + 's'));

        renderizarTabela(r);
        renderizarTexto(r);
        $('ma-btn-copiar').disabled = !r.ok;
        if ($('ma-btn-copiar-tabela')) $('ma-btn-copiar-tabela').disabled = !r.ok;
        if ($('ma-btn-copiar-linhas')) $('ma-btn-copiar-linhas').disabled = !r.ok;
        document.querySelectorAll('#aba-multiplas .ma-kpi-copiar').forEach(function (b) {
            const alvo = $(b.dataset.copiar);
            b.disabled = !alvo || alvo.textContent === TRACO_MA;
        });
        $('ma-resultados').dataset.estado = r.ok ? 'ok' : 'pendente';
        return r;
    }

    /* ── CÓPIA PARA A ÁREA DE TRANSFERÊNCIA ─────────────────────────── */

    /** Copia texto puro. */
    function copiarTextoPuro(texto) {
        const alternativa = function () {
            const t = document.createElement('textarea');
            t.value = texto;
            t.setAttribute('readonly', '');
            t.style.position = 'fixed';
            t.style.opacity = '0';
            document.body.appendChild(t);
            t.select();
            let ok = false;
            try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
            t.remove();
            return ok;
        };
        if (navigator.clipboard && window.isSecureContext) {
            return navigator.clipboard.writeText(texto).then(function () { return true; }, alternativa);
        }
        return Promise.resolve(alternativa());
    }

    /**
     * Copia conteúdo formatado (HTML) + versão em texto (tabulada).
     * Word / Outlook / Google Docs colam a tabela formatada;
     * Excel cola em células; Bloco de Notas recebe o texto tabulado.
     */
    function copiarFormatado(html, textoPuro) {
        const alternativa = function () {
            // Seleciona um bloco HTML fora da tela e usa o "copiar" nativo (mantém a formatação)
            const caixa = document.createElement('div');
            caixa.contentEditable = 'true';
            caixa.style.position = 'fixed';
            caixa.style.left = '-9999px';
            caixa.style.top = '0';
            caixa.innerHTML = html;
            document.body.appendChild(caixa);
            const sel = window.getSelection();
            const faixa = document.createRange();
            faixa.selectNodeContents(caixa);
            sel.removeAllRanges();
            sel.addRange(faixa);
            let ok = false;
            try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
            sel.removeAllRanges();
            caixa.remove();
            return ok;
        };
        if (navigator.clipboard && window.isSecureContext && typeof ClipboardItem !== 'undefined') {
            const item = new ClipboardItem({
                'text/html':  new Blob([html], { type: 'text/html' }),
                'text/plain': new Blob([textoPuro], { type: 'text/plain' })
            });
            return navigator.clipboard.write([item]).then(function () { return true; }, alternativa);
        }
        return Promise.resolve(alternativa());
    }

    function copiarTexto() {
        if (!ultimoConsolidado) return Promise.resolve(false);
        return copiarTextoPuro(montarTextoConsolidado(ultimoConsolidado));
    }

    /** Linhas da tabela de detalhamento (cabeçalho, áreas e total), já formatadas. */
    function montarLinhasTabela(r) {
        const linhasTab = [[termos(r.modo).item, 'Hectares', 'Rendimento (kg/ha)', 'Capacidade (kg)', 'Capacidade (t)']];
        r.itens.forEach(function (a) {
            linhasTab.push([
                a.nome,
                formatarNumero(a.hectares, 2),
                formatarNumero(a.calculo.rendimentoKgHa, 0, 2),
                formatarNumero(a.calculo.capacidadeKg, 0),
                formatarNumero(a.calculo.capacidadeToneladas, 2)
            ]);
        });
        linhasTab.push([
            'Total',
            formatarNumero(r.totalHa, 2),
            formatarNumero(r.parametro.rendimentoKgHa, 0, 2),
            formatarNumero(r.totalKg, 0),
            formatarNumero(r.totalToneladas, 2)
        ]);
        return linhasTab;
    }

    function escaparHtml(t) {
        return String(t).replace(/[&<>"]/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
        });
    }

    /** Tabela em HTML com estilos embutidos (formato aceito por Word e Outlook). */
    function montarTabelaHtml(r) {
        const linhasTab = montarLinhasTabela(r);
        const ultima = linhasTab.length - 1;
        const fonte = "font-family:Calibri,Arial,sans-serif;font-size:10pt;";
        const borda = 'border:1px solid #808080;';
        const celula = function (texto, i, j) {
            const tag = (i === 0) ? 'th' : 'td';
            const alinhamento = (j === 0) ? 'left' : 'right';
            let estilo = fonte + borda + 'padding:3pt 6pt;text-align:' + alinhamento + ';white-space:nowrap;';
            if (i === 0)      estilo += 'font-weight:bold;background:#D9E1F2;color:#012169;text-align:center;';
            if (i === ultima) estilo += 'font-weight:bold;background:#F1F8E1;';
            return '<' + tag + ' style="' + estilo + '">' + escaparHtml(texto) + '</' + tag + '>';
        };
        return '<table style="border-collapse:collapse;' + borda + fonte + '">' +
            linhasTab.map(function (l, i) {
                return '<tr>' + l.map(function (t, j) { return celula(t, i, j); }).join('') + '</tr>';
            }).join('') +
            '</table>';
    }

    const ROTULOS_LINHA = ['Área', 'Hectares', 'Rendimento (kg/ha)', 'Capacidade (kg)', 'Capacidade (t)'];

    function valoresItem(a) {
        return [
            a.nome,
            formatarNumero(a.hectares, 2),
            formatarNumero(a.calculo.rendimentoKgHa, 0, 2),
            formatarNumero(a.calculo.capacidadeKg, 0),
            formatarNumero(a.calculo.capacidadeToneladas, 2)
        ];
    }

    /** Uma área no formato "Área:X Hectares:Y Rendimento (kg/ha):Z Capacidade (kg):K Capacidade (t):T". */
    function montarLinhaTexto(a, modo) {
        const v = valoresItem(a);
        if (modo === 'uma') v[0] = String(a.posicao);   // "Polígono:2" (sem repetir a palavra)
        return v.map(function (x, i) { return (i === 0 ? termos(modo).item : ROTULOS_LINHA[i]) + ':' + x; }).join(' ');
    }

    /** Todas as áreas, uma por linha, separadas por linha em branco. */
    function montarTextoEmLinhas(r) {
        return r.itens.map(function (a) { return montarLinhaTexto(a, r.modo); }).join('\r\n\r\n');
    }

    function copiarEmLinhas() {
        if (!ultimoConsolidado) return Promise.resolve(false);
        return copiarTextoPuro(montarTextoEmLinhas(ultimoConsolidado));
    }

    /** Mesma tabela em texto separado por tabulação (Excel / Bloco de Notas). */
    function montarTabelaTexto(r) {
        return montarLinhasTabela(r).map(function (l) { return l.join('\t'); }).join('\r\n');
    }

    function copiarTabela() {
        if (!ultimoConsolidado) return Promise.resolve(false);
        return copiarFormatado(montarTabelaHtml(ultimoConsolidado), montarTabelaTexto(ultimoConsolidado));
    }

    function avisarCopia(ok, oque) {
        if (typeof mostrarToast !== 'function') return;
        if (ok) mostrarToast(oque, 'ok');
        else mostrarToast('Não foi possível copiar. Selecione e copie manualmente.', 'erro');
    }


    /* =================================================================
       ABAS (Calculadora ⇄ Múltiplas Áreas)
       ================================================================= */

    const HASH_MULTIPLAS = '#multiplas-areas';

    function ativarAba(nome, focar) {
        const botoes = Array.from(document.querySelectorAll('.abas-nav [role="tab"]'));
        if (!botoes.length) return;
        botoes.forEach(function (b) {
            const ativo = b.dataset.aba === nome;
            b.setAttribute('aria-selected', String(ativo));
            b.tabIndex = ativo ? 0 : -1;
            b.classList.toggle('ativa', ativo);
            const painel = document.getElementById(b.getAttribute('aria-controls'));
            if (painel) painel.hidden = !ativo;
            if (ativo && focar) b.focus();
        });
        try {
            const novaUrl = location.pathname + location.search + (nome === 'multiplas' ? HASH_MULTIPLAS : '');
            history.replaceState(null, '', novaUrl);
        } catch (e) { /* file:// em alguns navegadores — ignora */ }
    }

    function iniciarAbas() {
        const botoes = Array.from(document.querySelectorAll('.abas-nav [role="tab"]'));
        botoes.forEach(function (b, i) {
            b.addEventListener('click', function () { ativarAba(b.dataset.aba); });
            b.addEventListener('keydown', function (e) {
                let alvo = null;
                if (e.key === 'ArrowRight') alvo = botoes[(i + 1) % botoes.length];
                else if (e.key === 'ArrowLeft') alvo = botoes[(i - 1 + botoes.length) % botoes.length];
                else if (e.key === 'Home') alvo = botoes[0];
                else if (e.key === 'End') alvo = botoes[botoes.length - 1];
                if (alvo) { e.preventDefault(); ativarAba(alvo.dataset.aba, true); }
            });
        });
        if (location.hash === HASH_MULTIPLAS) ativarAba('multiplas');
    }


    /* =================================================================
       INICIALIZAÇÃO
       ================================================================= */

    function inicializar() {
        iniciarAbas();
        if (!lista() || lista().dataset.iniciada) return;
        lista().dataset.iniciada = '1';

        popularSelectsMA();
        $('ma-produto').addEventListener('change', atualizar);
        $('ma-uf').addEventListener('change', atualizar);
        $('ma-btn-adicionar').addEventListener('click', function () { adicionarArea(); });
        const opcoesModo = Array.from(document.querySelectorAll('.ma-modo-opcao'));
        opcoesModo.forEach(function (b, i) {
            b.addEventListener('click', function () { escolherModo(b.dataset.modo); });
            b.addEventListener('keydown', function (e) {
                if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
                e.preventDefault();
                const alvo = opcoesModo[(i + 1) % opcoesModo.length];
                escolherModo(alvo.dataset.modo);
                alvo.focus();
            });
        });
        $('ma-btn-limpar').addEventListener('click', limparAnalise);
        $('ma-btn-copiar').addEventListener('click', function () {
            copiarTexto().then(function (ok) { avisarCopia(ok, 'Texto consolidado copiado.'); });
        });
        if ($('ma-btn-copiar-linhas')) $('ma-btn-copiar-linhas').addEventListener('click', function () {
            copiarEmLinhas().then(function (ok) { avisarCopia(ok, (ultimoConsolidado.modo === 'uma' ? 'Polígonos copiados' : 'Áreas copiadas') + ' em linhas (' + ultimoConsolidado.itens.length + ').'); });
        });
        if ($('ma-btn-copiar-tabela')) $('ma-btn-copiar-tabela').addEventListener('click', function () {
            copiarTabela().then(function (ok) { avisarCopia(ok, 'Tabela copiada. Cole no parecer (Word, Outlook ou Excel).'); });
        });
        document.querySelectorAll('#aba-multiplas .ma-kpi-copiar').forEach(function (b) {
            b.addEventListener('click', function () {
                const alvo = $(b.dataset.copiar);
                if (!alvo || alvo.textContent === TRACO_MA) return;
                copiarTextoPuro(alvo.textContent).then(function (ok) { avisarCopia(ok, (b.dataset.rotulo || 'Valor') + ' copiado: ' + alvo.textContent); });
            });
        });

        adicionarArea(null, true);
        atualizar();
    }

    document.addEventListener('DOMContentLoaded', inicializar);

    /* Único nome global — API para testes */
    window.MultiplasAreas = {
        validarHectares: validarHectares,
        calcularConsolidado: calcularConsolidado,
        montarTextoConsolidado: montarTextoConsolidado,
        montarTabelaHtml: montarTabelaHtml,
        montarTabelaTexto: montarTabelaTexto,
        montarLinhaTexto: montarLinhaTexto,
        montarTextoEmLinhas: montarTextoEmLinhas,
        nomeArea: nomeArea,
        sugerirModo: sugerirModo,
        escolherModo: escolherModo,
        // integração (interface)
        adicionarArea: adicionarArea,
        removerArea: removerArea,
        limparAnalise: limparAnalise,
        atualizar: atualizar,
        ativarAba: ativarAba
    };
})();
