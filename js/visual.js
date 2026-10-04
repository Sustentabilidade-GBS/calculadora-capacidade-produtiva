/* =====================================================================
   VISUAL.JS — Comportamentos visuais da interface
   Calculadora de Capacidade Produtiva

   Responsabilidade: interações que não alteram o cálculo:
     • menu da navbar no celular;
     • link ativo da navbar conforme a rolagem;
     • destaque rápido dos indicadores quando o valor muda;
     • mensagens (toast) de "copiado" e "limpo".
   Escuta os eventos disparados por capacidade.js:
     capacidade:atualizada | capacidade:copiado | capacidade:limpo
   ===================================================================== */


/* ── TOAST ─────────────────────────────────────────────────────────── */
let toastTimer = null;

function mostrarToast(mensagem, tipo) {
    let toast = document.getElementById('toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'toast';
        toast.className = 'toast';
        toast.setAttribute('role', 'status');
        toast.setAttribute('aria-live', 'polite');
        document.body.appendChild(toast);
    }
    toast.textContent = mensagem;
    toast.dataset.tipo = tipo || 'ok';
    toast.classList.add('visivel');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('visivel'); }, 2400);
}


/* ── MENU MOBILE ───────────────────────────────────────────────────── */
function iniciarMenuMobile() {
    const botao = document.querySelector('.navbar-toggle');
    const links = document.querySelector('.navbar-links');
    if (!botao || !links) return;

    const fechar = function () {
        links.classList.remove('aberto');
        botao.setAttribute('aria-expanded', 'false');
    };

    botao.addEventListener('click', function () {
        const aberto = links.classList.toggle('aberto');
        botao.setAttribute('aria-expanded', String(aberto));
    });
    links.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', fechar); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fechar(); });
}


/* ── LINK ATIVO CONFORME A ROLAGEM ─────────────────────────────────── */
function iniciarNavegacaoAtiva() {
    const links = Array.from(document.querySelectorAll('.navbar-links a[href^="#"]'));
    if (!links.length || !('IntersectionObserver' in window)) return;

    const secoes = links
        .map(function (a) { return document.querySelector(a.getAttribute('href')); })
        .filter(Boolean);

    const observador = new IntersectionObserver(function (entradas) {
        entradas.forEach(function (entrada) {
            if (!entrada.isIntersecting) return;
            const id = '#' + entrada.target.id;
            links.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === id); });
        });
    }, { rootMargin: '-45% 0px -50% 0px' });

    secoes.forEach(function (s) { observador.observe(s); });
}


/* ── DESTAQUE DOS INDICADORES QUANDO O VALOR MUDA ──────────────────── */
const valoresAnteriores = new WeakMap();

function destacarIndicadoresAlterados() {
    document.querySelectorAll('[data-anima]').forEach(function (el) {
        const atual = el.textContent;
        const anterior = valoresAnteriores.get(el);
        valoresAnteriores.set(el, atual);
        if (anterior === undefined || anterior === atual) return;
        el.classList.remove('atualizado');
        void el.offsetWidth;            // reinicia a animação
        el.classList.add('atualizado');
    });
}


/* ── INICIALIZAÇÃO ─────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', function () {
    iniciarMenuMobile();
    iniciarNavegacaoAtiva();
    destacarIndicadoresAlterados();
});

document.addEventListener('capacidade:atualizada', destacarIndicadoresAlterados);

document.addEventListener('capacidade:copiado', function (e) {
    if (e.detail && e.detail.ok) mostrarToast('Justificativa copiada para a área de transferência.', 'ok');
    else mostrarToast('Não foi possível copiar. Selecione o texto e copie manualmente.', 'erro');
});

document.addEventListener('capacidade:limpo', function () {
    mostrarToast('Campos e resultados limpos. Pronto para um novo cálculo.', 'info');
});
