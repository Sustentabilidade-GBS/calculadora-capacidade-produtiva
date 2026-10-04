/* =====================================================================
   MASCARAS.JS — Máscaras e leitura de campos numéricos
   Calculadora de Capacidade Produtiva

   Responsabilidade: formatar o que o usuário digita (padrão brasileiro)
   e converter o texto mascarado em número. Não contém regra de cálculo.

   Uso no HTML:
       <input data-mascara="decimal" data-casas="2" data-max-inteiros="9">
   ===================================================================== */


/* ── CONVERSÃO TEXTO BR → NÚMERO ───────────────────────────────────────
   "1.250,50" → 1250.5  |  "1250" → 1250  |  "" → NaN
   Pontos são separadores de milhar e a vírgula é o separador decimal. */
function converterNumeroBR(texto) {
    if (typeof texto === 'number') return texto;
    if (texto === null || texto === undefined) return NaN;
    const limpo = String(texto).trim().replace(/\s/g, '');
    if (!/\d/.test(limpo)) return NaN;
    const normalizado = limpo.replace(/\./g, '').replace(',', '.');
    if (!/^-?\d*\.?\d*$/.test(normalizado)) return NaN;
    return parseFloat(normalizado);
}


/* ── NORMALIZAÇÃO DE TEXTO COLADO ──────────────────────────────────────
   Aceita valores colados de planilhas/sistemas em formato BR ou US:
   "1.250,50" | "1250,5" | "1250.50" | "1,250.50" → "1250,50" */
function normalizarTextoColado(texto) {
    let t = String(texto).trim().replace(/[^\d.,]/g, '');
    const temVirgula = t.includes(',');
    const temPonto   = t.includes('.');

    if (temVirgula && temPonto) {
        // O último separador encontrado é o decimal
        const decimalEhVirgula = t.lastIndexOf(',') > t.lastIndexOf('.');
        t = decimalEhVirgula
            ? t.replace(/\./g, '')
            : t.replace(/,/g, '').replace('.', ',');
    } else if (temPonto) {
        // Um único ponto com até 2 casas depois → decimal (ex: 1250.5)
        const partes = t.split('.');
        t = (partes.length === 2 && partes[1].length <= 2)
            ? partes[0] + ',' + partes[1]
            : t.replace(/\./g, '');
    }
    return t;
}


/* ── MÁSCARA DECIMAL BR ────────────────────────────────────────────────
   Mantém dígitos e uma vírgula, limita casas decimais e insere pontos
   de milhar. Preserva a posição do cursor. Ex.: 1250,5 → 1.250,5 */
function mascaraDecimalBR(input) {
    const casas       = parseInt(input.dataset.casas || '2', 10);
    const maxInteiros = parseInt(input.dataset.maxInteiros || '9', 10);

    const valorOriginal = input.value;
    const cursor = input.selectionStart ?? valorOriginal.length;

    // Quantos dígitos/vírgula existem antes do cursor (para reposicionar)
    const significativosAntes = valorOriginal.slice(0, cursor).replace(/[^\d,]/g, '').length;

    let texto = valorOriginal.replace(/[^\d,]/g, '');
    const idxVirgula = texto.indexOf(',');
    let inteiro = idxVirgula >= 0 ? texto.slice(0, idxVirgula) : texto;
    let decimal = idxVirgula >= 0 ? texto.slice(idxVirgula + 1).replace(/,/g, '') : null;

    inteiro = inteiro.replace(/^0+(?=\d)/, '').slice(0, maxInteiros);
    if (decimal !== null) {
        decimal = decimal.slice(0, casas);
        if (inteiro === '') inteiro = '0';
    }

    const inteiroFormatado = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const novoValor = decimal !== null && casas > 0
        ? inteiroFormatado + ',' + decimal
        : inteiroFormatado;

    input.value = novoValor;
    input.dataset.raw = String(converterNumeroBR(novoValor));

    // Reposiciona o cursor após o mesmo número de caracteres significativos
    if (document.activeElement === input) {
        let pos = 0, contados = 0;
        while (pos < novoValor.length && contados < significativosAntes) {
            if (/[\d,]/.test(novoValor[pos])) contados++;
            pos++;
        }
        input.setSelectionRange(pos, pos);
    }
}


/* ── LEITURA DE CAMPO MASCARADO ────────────────────────────────────────
   Retorna o número do campo ou NaN quando vazio/inválido. */
function lerNumeroCampo(elemento) {
    if (!elemento) return NaN;
    return converterNumeroBR(elemento.value);
}


/* ── INICIALIZAÇÃO ─────────────────────────────────────────────────── */
function aplicarMascaras(raiz) {
    (raiz || document).querySelectorAll('input[data-mascara="decimal"]').forEach(function (el) {
        if (el.dataset.mascaraAplicada) return;
        el.dataset.mascaraAplicada = '1';

        // Ponto digitado sem vírgula existente vira vírgula decimal
        el.addEventListener('beforeinput', function (e) {
            if (e.inputType === 'insertText' && e.data === '.' && !this.value.includes(',')) {
                e.preventDefault();
                this.setRangeText(',', this.selectionStart, this.selectionEnd, 'end');
                this.dispatchEvent(new Event('input', { bubbles: true }));
            }
        });

        // Colar valores em formato BR ou US
        el.addEventListener('paste', function (e) {
            const colado = (e.clipboardData || window.clipboardData)?.getData('text');
            if (!colado) return;
            e.preventDefault();
            this.value = normalizarTextoColado(colado);
            this.setSelectionRange(this.value.length, this.value.length);
            this.dispatchEvent(new Event('input', { bubbles: true }));
        });

        el.addEventListener('input', function () { mascaraDecimalBR(this); });
    });
}

document.addEventListener('DOMContentLoaded', function () { aplicarMascaras(document); });
