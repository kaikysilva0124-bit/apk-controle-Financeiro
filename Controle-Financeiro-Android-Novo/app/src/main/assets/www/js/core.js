// ========================================
// CORE: dados, utilitários e migrações
// ========================================

function lerJSON(chave, padrao) {
    try {
        const v = localStorage.getItem(chave);
        if (v === null) return padrao;
        const r = JSON.parse(v);
        return r === null || r === undefined ? padrao : r;
    } catch (e) {
        return padrao;
    }
}

function garantirArray(v) { return Array.isArray(v) ? v : []; }

let rendasFixas = garantirArray(lerJSON("rendasFixas", []));
let rendasExtras = garantirArray(lerJSON("rendasExtras", []));
let gastos = garantirArray(lerJSON("gastos", []));
let reembolsos = garantirArray(lerJSON("reembolsos", []));
let antecipacoes = lerJSON("antecipacoes", {});
let orcamentos = lerJSON("orcamentos", {});
let margemSeguranca = Number(localStorage.getItem("margemSeguranca")) || 0;
let metaEconomia = Number(localStorage.getItem("metaEconomia")) || 0;
let temaEscuro = localStorage.getItem("temaEscuro") !== "false";
let nomeUsuario = localStorage.getItem("nomeUsuario") || "";
let ultimoBackup = localStorage.getItem("ultimoBackup") || "";
let lembreteAdiadoAte = localStorage.getItem("lembreteAdiadoAte") || "";

const CATEGORIAS_PADRAO = [
    { nome: "Moradia", icone: "🏠" },
    { nome: "Alimentação", icone: "🍔" },
    { nome: "Transporte", icone: "🚗" },
    { nome: "Saúde", icone: "💊" },
    { nome: "Lazer", icone: "🎮" },
    { nome: "Educação", icone: "📚" },
    { nome: "Vestuário", icone: "👕" },
    { nome: "Outros", icone: "📦" }
];

let categorias = garantirArray(lerJSON("categorias", null));
if (categorias.length === 0) categorias = CATEGORIAS_PADRAO.map(c => ({ ...c }));
if (typeof antecipacoes !== "object" || Array.isArray(antecipacoes)) antecipacoes = {};
if (typeof orcamentos !== "object" || Array.isArray(orcamentos)) orcamentos = {};

let mesSelecionado = localStorage.getItem("mesSelecionado") || obterMesAtual();

// ========================================
// UTILITÁRIOS
// ========================================

function esc(s) {
    return String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, c => (
        { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
    ));
}

let _seqId = 0;
function novoId() {
    // único mesmo quando vários itens são criados no mesmo milissegundo
    return Date.now() * 1000 + (_seqId++ % 1000);
}

function ic(nome, extra) {
    return '<svg class="ico' + (extra ? " " + extra : "") + '" aria-hidden="true"><use href="#i-' + nome + '"/></svg>';
}

function pad2(n) { return String(n).padStart(2, "0"); }
function mesDe(data) { return data.getFullYear() + "-" + pad2(data.getMonth() + 1); }
function obterMesAtual() { return mesDe(new Date()); }
function hojeISO() { const d = new Date(); return mesDe(d) + "-" + pad2(d.getDate()); }

function somarMeses(mes, n) {
    const p = mes.split("-");
    return mesDe(new Date(Number(p[0]), Number(p[1]) - 1 + n, 1));
}
function obterMesAnterior(mes) { return somarMeses(mes, -1); }

function diasNoMes(mes) {
    const p = mes.split("-");
    return new Date(Number(p[0]), Number(p[1]), 0).getDate();
}

function diffDias(isoA, isoB) {
    const a = isoA.split("-").map(Number), b = isoB.split("-").map(Number);
    return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86400000);
}

const NOMES_MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const NOMES_MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

function formatarMes(mes) { const p = mes.split("-"); return NOMES_MESES[Number(p[1]) - 1] + " " + p[0]; }
function formatarMesCurto(mes) { const p = mes.split("-"); return NOMES_MESES_CURTOS[Number(p[1]) - 1] + " " + p[0]; }
function formatarMoeda(valor) {
    const n = Number(valor);
    return (isFinite(n) ? n : 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
function formatarData(data) {
    if (!data) return "—";
    const p = data.split("-");
    return p[2] + "/" + p[1] + "/" + p[0];
}
function formatarDataCurta(data) { const p = data.split("-"); return p[2] + "/" + p[1]; }
function arredondar(v) { return Math.round((Number(v) + Number.EPSILON) * 100) / 100; }
function mesValido(m) { return /^\d{4}-(0[1-9]|1[0-2])$/.test(m || ""); }

function lerPrimeiroEmoji(texto) {
    texto = (texto || "").trim();
    if (!texto) return "";
    if (typeof Intl !== "undefined" && Intl.Segmenter) {
        const seg = new Intl.Segmenter("pt-BR", { granularity: "grapheme" });
        for (const s of seg.segment(texto)) return s.segment;
    }
    return Array.from(texto)[0];
}

// ========================================
// MIGRAÇÕES E NORMALIZAÇÃO
// ========================================

(function migrarRendaAntiga() {
    const rendaAntiga = Number(localStorage.getItem("renda")) || 0;
    if (rendaAntiga > 0 && rendasFixas.length === 0) {
        rendasFixas.push({ id: novoId(), valor: rendaAntiga, mesInicio: "2025-01" });
        localStorage.removeItem("renda");
        localStorage.removeItem("rendasMensais");
    }
})();

function normalizarGastos() {
    const mesAtual = obterMesAtual();
    const vistos = new Set();
    gastos = gastos.filter(g => g && typeof g === "object").map(g => {
        let id = g.id;
        if (id === undefined || id === null || vistos.has(String(id))) id = novoId();
        vistos.add(String(id));
        const mes = mesValido(g.mes) ? g.mes : mesAtual;
        return {
            id: id,
            nome: String(g.nome || "Gasto"),
            valor: Number(g.valor) || 0,
            tipo: g.tipo || "Variável",
            categoria: g.categoria || "Outros",
            mes: mes,
            origem: g.origem || null,
            grupoId: g.grupoId || null,
            totalParcelas: g.totalParcelas || null,
            parcelaNumero: g.parcelaNumero || null,
            primeiraParcela: g.primeiraParcela || null,
            valorTotalOriginal: g.valorTotalOriginal || null,
            entradaOriginal: g.entradaOriginal || null,
            taxaJuros: g.taxaJuros || null,
            banco: g.banco || null,
            // meses anteriores ao atual contam como pagos nos dados antigos
            pago: typeof g.pago === "boolean" ? g.pago : mes < mesAtual,
            dia: g.dia ? Math.min(31, Math.max(1, Number(g.dia))) : null
        };
    });
}

function normalizarOutros() {
    const comId = lista => lista.filter(x => x && typeof x === "object").map(x => {
        if (x.id === undefined || x.id === null) x.id = novoId();
        return x;
    });
    rendasFixas = comId(rendasFixas);
    rendasExtras = comId(rendasExtras);
    reembolsos = comId(reembolsos);
    // ids duplicados em reembolsos/rendas
    [rendasFixas, rendasExtras, reembolsos].forEach(lista => {
        const vistos = new Set();
        lista.forEach(x => { if (vistos.has(String(x.id))) x.id = novoId(); vistos.add(String(x.id)); });
    });
    if (!mesValido(mesSelecionado)) mesSelecionado = obterMesAtual();
}

function migrarGruposAntigos() {
    const regex = /^(.+?)\s*\((\d+)\/(\d+)\)$/;
    const candidatos = [];
    gastos.forEach((g, i) => {
        if (g.grupoId) return;
        const m = g.nome.match(regex);
        if (m) candidatos.push({ index: i, nomeBase: m[1].trim(), numero: Number(m[2]), total: Number(m[3]), gasto: g });
    });
    if (candidatos.length === 0) return;

    const grupos = {};
    candidatos.forEach(item => {
        const chave = item.nomeBase.toLowerCase() + "|" + item.gasto.tipo + "|" + item.total;
        if (!grupos[chave]) grupos[chave] = { tipo: item.gasto.tipo, totalParcelas: item.total, itens: [] };
        grupos[chave].itens.push(item);
    });

    Object.keys(grupos).forEach(chave => {
        const gr = grupos[chave];
        const grupoId = "migr-" + novoId();
        gr.itens.sort((a, b) => a.numero - b.numero);
        const primeira = gr.itens[0].gasto;
        gr.itens.forEach(item => {
            const g = gastos[item.index];
            g.grupoId = grupoId;
            g.origem = gr.tipo === "Financiamento" ? "financiamento" : "parcelada";
            g.totalParcelas = gr.totalParcelas;
            g.parcelaNumero = item.numero;
            g.primeiraParcela = primeira.mes;
            g.valorTotalOriginal = primeira.valor * gr.totalParcelas;
            g.entradaOriginal = 0;
        });
    });
}

normalizarGastos();
normalizarOutros();
migrarGruposAntigos();

// ========================================
// PERSISTÊNCIA
// ========================================

function salvarDados() {
    try {
        localStorage.setItem("rendasFixas", JSON.stringify(rendasFixas));
        localStorage.setItem("rendasExtras", JSON.stringify(rendasExtras));
        localStorage.setItem("gastos", JSON.stringify(gastos));
        localStorage.setItem("reembolsos", JSON.stringify(reembolsos));
        localStorage.setItem("antecipacoes", JSON.stringify(antecipacoes));
        localStorage.setItem("orcamentos", JSON.stringify(orcamentos));
        localStorage.setItem("mesSelecionado", mesSelecionado);
        localStorage.setItem("margemSeguranca", String(margemSeguranca));
        localStorage.setItem("metaEconomia", String(metaEconomia));
        localStorage.setItem("temaEscuro", String(temaEscuro));
        localStorage.setItem("categorias", JSON.stringify(categorias));
        localStorage.setItem("nomeUsuario", nomeUsuario);
        localStorage.setItem("ultimoBackup", ultimoBackup);
        localStorage.setItem("lembreteAdiadoAte", lembreteAdiadoAte);
    } catch (e) {
        if (typeof toast === "function") toast("Não foi possível salvar: o armazenamento do navegador está cheio ou bloqueado.", { tipo: "erro", duracao: 8000 });
    }
}

salvarDados();

// ========================================
// DESFAZER (snapshot)
// ========================================

function tirarSnapshot() {
    return JSON.stringify({ gastos, reembolsos, rendasFixas, rendasExtras, antecipacoes, categorias, orcamentos });
}

function restaurarSnapshot(s) {
    const d = JSON.parse(s);
    gastos = d.gastos; reembolsos = d.reembolsos; rendasFixas = d.rendasFixas; rendasExtras = d.rendasExtras;
    antecipacoes = d.antecipacoes; categorias = d.categorias; orcamentos = d.orcamentos;
    salvarDados();
    atualizarSistema();
}

// executa uma mutação e oferece "Desfazer" no toast
function comDesfazer(mensagem, mutacao, opts) {
    const s = tirarSnapshot();
    mutacao();
    salvarDados();
    atualizarSistema();
    toast(mensagem, Object.assign({
        acao: () => { restaurarSnapshot(s); toast("Ação desfeita", { tipo: "info" }); }
    }, opts || {}));
}

// ========================================
// CONSULTAS
// ========================================

function obterRendaFixaVigente(mes) {
    let vigente = null;
    rendasFixas.forEach(r => {
        if (r.mesInicio <= mes && (vigente === null || r.mesInicio > vigente.mesInicio)) vigente = r;
    });
    return vigente ? Number(vigente.valor) || 0 : 0;
}

function obterRendaExtraMes(mes) {
    return rendasExtras.reduce((t, r) => t + (r.mes === mes ? Number(r.valor) || 0 : 0), 0);
}

function obterRendaMes(mes) { return obterRendaFixaVigente(mes) + obterRendaExtraMes(mes); }

function gastosDoMes(mes) { return gastos.filter(g => g.mes === mes); }
function calcularGastosMes(mes) { return gastos.reduce((t, g) => t + (g.mes === mes ? g.valor : 0), 0); }

function obterPrimeiroMesComDados() {
    let primeiro = null;
    const considerar = m => { if (m && (primeiro === null || m < primeiro)) primeiro = m; };
    gastos.forEach(g => considerar(g.mes));
    rendasFixas.forEach(r => considerar(r.mesInicio));
    rendasExtras.forEach(r => considerar(r.mes));
    return primeiro;
}

function obterIconeCategoria(nome) {
    const c = categorias.find(c => c.nome === nome);
    return c ? c.icone : "📦";
}

const PALETA_CATEGORIAS = ["#3b82f6", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6", "#06b6d4", "#f97316", "#84cc16", "#ef4444", "#14b8a6", "#a855f7", "#64748b"];
function corCategoria(nome) {
    const i = categorias.findIndex(c => c.nome === nome);
    return i < 0 ? "#64748b" : PALETA_CATEGORIAS[i % PALETA_CATEGORIAS.length];
}

function totalPorCategoria(mes) {
    const t = {};
    gastos.forEach(g => { if (g.mes === mes) { const c = g.categoria || "Outros"; t[c] = (t[c] || 0) + g.valor; } });
    return t;
}

function vencimentoDe(g) {
    if (!g.dia) return null;
    return g.mes + "-" + pad2(Math.min(g.dia, diasNoMes(g.mes)));
}

function statusGasto(g) {
    if (g.pago) return { chave: "pago", rotulo: "Pago", classe: "chip-pos" };
    const v = vencimentoDe(g);
    if (!v) return { chave: "pendente", rotulo: "Pendente", classe: "chip-neutro" };
    const d = diffDias(hojeISO(), v);
    if (d < 0) return { chave: "vencido", rotulo: "Vencido há " + (-d) + "d", classe: "chip-neg" };
    if (d === 0) return { chave: "pendente", rotulo: "Vence hoje", classe: "chip-warn" };
    if (d <= 7) return { chave: "pendente", rotulo: "Vence em " + d + "d", classe: "chip-warn" };
    return { chave: "pendente", rotulo: "Vence " + formatarDataCurta(v), classe: "chip-neutro" };
}

function vazioHTML(icone, titulo, texto, botao) {
    return '<div class="sem-dados">' + ic(icone, "ico-grande") +
        '<strong>' + esc(titulo) + '</strong>' + (texto ? '<p>' + esc(texto) + '</p>' : "") + (botao || "") + '</div>';
}
