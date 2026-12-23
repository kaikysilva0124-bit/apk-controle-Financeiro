// ========================================
// UI: ações, toasts, modais, navegação, tema
// ========================================

const ACOES = {};
function acao(nome, fn) { ACOES[nome] = fn; }

document.addEventListener("click", e => {
    const el = e.target.closest("[data-acao]");
    if (!el || el.disabled) return;
    const fn = ACOES[el.dataset.acao];
    if (fn) fn(el.dataset, el, e);
});

document.addEventListener("change", e => {
    const el = e.target.closest("[data-change]");
    if (!el) return;
    const fn = ACOES[el.dataset.change];
    if (fn) fn(el.dataset, el, e);
});

// ========================================
// TOASTS
// ========================================

function toast(msg, opts) {
    opts = opts || {};
    const tipo = opts.tipo || "ok";
    const acaoFn = opts.acao || null;
    const duracao = opts.duracao || (acaoFn ? 7000 : 3800);
    const icones = { ok: "check-circle", erro: "alert", aviso: "alert", info: "info" };

    let cont = document.getElementById("toasts");
    if (!cont) {
        cont = document.createElement("div");
        cont.id = "toasts";
        cont.setAttribute("aria-live", "polite");
        document.body.appendChild(cont);
    }
    // um "Desfazer" antigo reverteria também as ações seguintes: mantém só o mais recente
    if (acaoFn) cont.querySelectorAll(".toast").forEach(t => { if (t.querySelector(".toast-acao")) t.remove(); });
    while (cont.children.length >= 4) cont.removeChild(cont.firstChild);

    const el = document.createElement("div");
    el.className = "toast toast-" + tipo;
    el.setAttribute("role", tipo === "erro" ? "alert" : "status");
    el.innerHTML = '<span class="toast-ico">' + ic(icones[tipo] || "info") + '</span><span class="toast-msg">' + esc(msg) + '</span>';

    let timer = null;
    function fechar() {
        clearTimeout(timer);
        el.classList.remove("show");
        setTimeout(() => el.remove(), 250);
    }

    if (acaoFn) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "toast-acao";
        b.textContent = opts.rotulo || "Desfazer";
        b.addEventListener("click", () => { fechar(); acaoFn(); });
        el.appendChild(b);
    }
    const x = document.createElement("button");
    x.type = "button";
    x.className = "toast-fechar";
    x.setAttribute("aria-label", "Fechar aviso");
    x.innerHTML = ic("x");
    x.addEventListener("click", fechar);
    el.appendChild(x);

    cont.appendChild(el);
    requestAnimationFrame(() => el.classList.add("show"));
    timer = setTimeout(fechar, duracao);
}

// ========================================
// MODAIS
// ========================================

let modaisAbertos = [];

function abrirModal(cfg) {
    const fundo = document.createElement("div");
    fundo.className = "modal-fundo";
    fundo.innerHTML =
        '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitulo" style="max-width:' + (cfg.largura || 520) + 'px">' +
        '<div class="modal-topo"><h3 id="modalTitulo">' + esc(cfg.titulo) + '</h3>' +
        '<button type="button" class="btn-icon" data-fechar aria-label="Fechar">' + ic("x") + '</button></div>' +
        '<div class="modal-corpo">' + (cfg.corpo || "") + '</div>' +
        (cfg.rodape ? '<div class="modal-rodape">' + cfg.rodape + '</div>' : "") +
        '</div>';

    const anterior = document.activeElement;
    let fechado = false;
    const api = { el: fundo, aoFechar: null };

    api.fechar = function (valor) {
        if (fechado) return;
        fechado = true;
        fundo.classList.remove("show");
        setTimeout(() => fundo.remove(), 190);
        modaisAbertos = modaisAbertos.filter(m => m !== api);
        if (modaisAbertos.length === 0) document.body.classList.remove("modal-aberto");
        if (anterior && anterior.focus) { try { anterior.focus(); } catch (e) { } }
        if (api.aoFechar) api.aoFechar(valor);
    };

    fundo.addEventListener("mousedown", e => { if (e.target === fundo) api.fechar(null); });
    fundo.addEventListener("click", e => { if (e.target.closest("[data-fechar]")) api.fechar(null); });

    document.body.appendChild(fundo);
    document.body.classList.add("modal-aberto");
    modaisAbertos.push(api);
    requestAnimationFrame(() => fundo.classList.add("show"));

    setTimeout(() => {
        const f = fundo.querySelector("[autofocus]") || fundo.querySelector("input:not([type=hidden]):not([type=checkbox]), select, textarea") || fundo.querySelector(".modal-rodape .btn-primary, .modal-rodape .btn-danger, .opcao-btn");
        if (f) f.focus();
    }, 40);

    if (cfg.aoAbrir) cfg.aoAbrir(api);
    return api;
}

document.addEventListener("keydown", e => {
    const topo = modaisAbertos[modaisAbertos.length - 1];

    if (topo) {
        if (e.key === "Escape") { topo.fechar(null); return; }
        if (e.key === "Tab") {
            const foc = Array.from(topo.el.querySelectorAll("button, input, select, textarea, [href]"))
                .filter(x => !x.disabled && x.offsetParent !== null && x.type !== "hidden");
            if (foc.length === 0) return;
            const primeiro = foc[0], ultimo = foc[foc.length - 1];
            if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
            else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
        }
        return;
    }

    const t = e.target;
    const digitando = t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA" || t.isContentEditable);
    if (digitando || e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.key === "n" || e.key === "N") { e.preventDefault(); abrirNovoLancamento(); }
    else if (e.key === "/") {
        e.preventDefault();
        navegarPara("gastos");
        const b = document.getElementById("buscarGastos");
        if (b) b.focus();
    }
});

// confirmação simples (mensagem em HTML — escape o que vem do usuário)
function confirmar(cfg) {
    return new Promise(resolve => {
        let ok = false;
        const m = abrirModal({
            titulo: cfg.titulo || "Confirmar",
            largura: 440,
            corpo: '<p class="modal-texto">' + (cfg.mensagem || "") + '</p>',
            rodape: '<button type="button" class="btn btn-ghost" data-fechar>' + esc(cfg.cancelarTexto || "Cancelar") + '</button>' +
                '<button type="button" class="btn ' + (cfg.perigo ? "btn-danger" : "btn-primary") + '" data-ok>' + esc(cfg.confirmarTexto || "Confirmar") + '</button>'
        });
        m.el.querySelector("[data-ok]").addEventListener("click", () => { ok = true; m.fechar(); });
        m.aoFechar = () => resolve(ok);
    });
}

// escolha entre várias opções: devolve o valor escolhido ou null
function escolher(cfg) {
    return new Promise(resolve => {
        let escolhido = null;
        const botoes = cfg.opcoes.map((o, i) =>
            '<button type="button" class="opcao-btn' + (o.perigo ? " perigo" : "") + '" data-i="' + i + '"><strong>' + esc(o.rotulo) + '</strong>' +
            (o.descricao ? '<span>' + esc(o.descricao) + '</span>' : "") + '</button>').join("");
        const m = abrirModal({
            titulo: cfg.titulo,
            largura: 460,
            corpo: (cfg.mensagem ? '<p class="modal-texto">' + cfg.mensagem + '</p>' : "") + '<div class="opcoes-lista">' + botoes + '</div>',
            rodape: '<button type="button" class="btn btn-ghost" data-fechar>Cancelar</button>'
        });
        m.el.addEventListener("click", e => {
            const b = e.target.closest(".opcao-btn");
            if (!b) return;
            escolhido = cfg.opcoes[Number(b.dataset.i)].valor;
            m.fechar();
        });
        m.aoFechar = () => resolve(escolhido);
    });
}

// HTML de um campo de formulário
function campoHTML(c) {
    const id = c.id ? ' id="' + esc(c.id) + '"' : "";
    const nome = ' data-campo="' + esc(c.nome || c.id) + '"';
    const valor = c.valor === undefined || c.valor === null ? "" : c.valor;
    const extra = (c.step ? ' step="' + c.step + '"' : "") + (c.min !== undefined ? ' min="' + c.min + '"' : "") +
        (c.max !== undefined ? ' max="' + c.max + '"' : "") + (c.placeholder ? ' placeholder="' + esc(c.placeholder) + '"' : "") +
        (c.tipo === "number" ? ' inputmode="decimal"' : "") + (c.autofocus ? " autofocus" : "") + ' autocomplete="off"';
    const classe = c.cheio ? " cheio" : "";

    if (c.tipo === "checkbox") {
        return '<label class="campo campo-check' + classe + '"><input type="checkbox"' + id + nome + (valor ? " checked" : "") + '><span>' + esc(c.rotulo) + '</span></label>';
    }
    if (c.tipo === "select") {
        const ops = (c.opcoes || []).map(o => '<option value="' + esc(o.valor) + '"' + (String(o.valor) === String(valor) ? " selected" : "") + '>' + esc(o.rotulo) + '</option>').join("");
        return '<label class="campo' + classe + '"><span>' + esc(c.rotulo) + '</span><select' + id + nome + '>' + ops + '</select></label>';
    }
    return '<label class="campo' + classe + '"><span>' + esc(c.rotulo) + '</span><input type="' + (c.tipo || "text") + '"' + id + nome + ' value="' + esc(valor) + '"' + extra + '></label>';
}

function lerCampos(raiz) {
    const v = {};
    raiz.querySelectorAll("[data-campo]").forEach(el => {
        v[el.dataset.campo] = el.type === "checkbox" ? el.checked : el.value;
    });
    return v;
}

// formulário em modal: devolve objeto com valores ou null
function formulario(cfg) {
    return new Promise(resolve => {
        let resultado = null;
        const m = abrirModal({
            titulo: cfg.titulo,
            largura: cfg.largura || 480,
            corpo: (cfg.dica ? '<p class="dica-form">' + cfg.dica + '</p>' : "") +
                '<form id="formModal" novalidate><div class="modal-grid">' + cfg.campos.map(campoHTML).join("") + '</div><p class="form-erro" role="alert"></p></form>',
            rodape: '<button type="button" class="btn btn-ghost" data-fechar>Cancelar</button>' +
                '<button type="submit" form="formModal" class="btn btn-primary">' + esc(cfg.okTexto || "Salvar") + '</button>'
        });
        const form = m.el.querySelector("#formModal");
        form.addEventListener("submit", e => {
            e.preventDefault();
            const valores = lerCampos(form);
            const erro = cfg.validar ? cfg.validar(valores) : null;
            if (erro) { form.querySelector(".form-erro").textContent = erro; return; }
            resultado = valores;
            m.fechar();
        });
        m.aoFechar = () => resolve(resultado);
    });
}

// ========================================
// NAVEGAÇÃO
// ========================================

const TITULOS_PAGINA = {
    dashboard: ["Dashboard", "Visão geral das suas finanças"],
    gastos: ["Gastos", "Cadastre e gerencie seus gastos"],
    acompanhamento: ["Acompanhamento", "Progresso de parcelamentos e financiamentos"],
    reembolsos: ["Reembolsos", "Controle de empréstimos do cartão"],
    categorias: ["Categorias", "Organize seus gastos e defina orçamentos"],
    renda: ["Renda", "Renda fixa e rendas extras"],
    previsao: ["Previsão financeira", "Próximos 12 meses"],
    metas: ["Metas", "Margem de segurança e meta de economia"],
    config: ["Configurações", "Backup, planilhas e ajustes do sistema"]
};

function navegarPara(pagina) {
    if (!TITULOS_PAGINA[pagina]) pagina = "dashboard";
    document.querySelectorAll(".nav-item").forEach(n => {
        const ativo = n.dataset.page === pagina;
        n.classList.toggle("active", ativo);
        if (ativo) { n.setAttribute("aria-current", "page"); n.scrollIntoView && n.scrollIntoView({ block: "nearest", inline: "center" }); }
        else n.removeAttribute("aria-current");
    });
    document.querySelectorAll(".page").forEach(p => p.classList.toggle("active", p.id === "page-" + pagina));

    document.getElementById("tituloPagina").textContent = TITULOS_PAGINA[pagina][0];
    document.getElementById("subtituloPagina").textContent = TITULOS_PAGINA[pagina][1];
    try { localStorage.setItem("paginaAtual", pagina); } catch (e) { }

    const pg = document.getElementById("page-" + pagina);
    if (pg) pg.scrollTop = 0;
    setTimeout(atualizarGraficos, 60);
}

function mudarMes(direcao) {
    mesSelecionado = somarMeses(mesSelecionado, direcao);
    salvarDados();
    atualizarSistema();
}

function irParaMes(mes) {
    if (!mesValido(mes)) return;
    mesSelecionado = mes;
    salvarDados();
    atualizarSistema();
}

async function abrirSeletorMes() {
    const r = await formulario({
        titulo: "Escolher mês",
        largura: 360,
        okTexto: "Ir",
        campos: [{ id: "mesEscolhido", nome: "mes", tipo: "month", rotulo: "Mês", valor: mesSelecionado, cheio: true, autofocus: true }],
        validar: v => mesValido(v.mes) ? null : "Escolha um mês válido."
    });
    if (r) irParaMes(r.mes);
}

function atualizarSidebarMes() {
    ["mesAtualSidebar", "mesAtualTop"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = formatarMesCurto(mesSelecionado);
    });
}

// ========================================
// USUÁRIO E TEMA
// ========================================

async function editarNomeUsuario() {
    const r = await formulario({
        titulo: "Seu nome",
        largura: 380,
        campos: [{ nome: "nome", tipo: "text", rotulo: "Como devemos te chamar?", valor: nomeUsuario, cheio: true, autofocus: true }],
        validar: v => {
            const n = v.nome.trim();
            if (!n) return "O nome não pode ficar vazio.";
            if (n.length > 30) return "Máximo de 30 caracteres.";
            return null;
        }
    });
    if (!r) return;
    nomeUsuario = r.nome.trim();
    salvarDados();
    atualizarNomeUsuario();
}

function atualizarNomeUsuario() {
    const n = document.getElementById("userName"), a = document.getElementById("userAvatar");
    if (!n || !a) return;
    const nome = (nomeUsuario || "").trim();
    n.textContent = nome || "Usuário";
    a.textContent = nome ? nome.charAt(0).toUpperCase() : "U";
}

function alternarTema() {
    temaEscuro = !temaEscuro;
    salvarDados();
    aplicarTema();
    setTimeout(atualizarGraficos, 50);
}

function aplicarTema() {
    document.body.classList.toggle("tema-claro", !temaEscuro);
    const b = document.getElementById("botaoTema");
    if (b) {
        b.innerHTML = ic(temaEscuro ? "sun" : "moon");
        b.setAttribute("aria-label", temaEscuro ? "Mudar para tema claro" : "Mudar para tema escuro");
    }
}
