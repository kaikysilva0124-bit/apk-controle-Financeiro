// ========================================
// CATEGORIAS E ORÇAMENTO
// ========================================

function adicionarCategoria() {
    const nome = document.getElementById("novaCategoria").value.trim();
    const icone = lerPrimeiroEmoji(document.getElementById("iconeCategoria").value) || "📦";
    const limite = Number(document.getElementById("limiteCategoria").value) || 0;

    if (!nome) { toast("Digite o nome da categoria.", { tipo: "erro" }); return; }
    if (categorias.some(c => c.nome.toLowerCase() === nome.toLowerCase())) { toast("Essa categoria já existe.", { tipo: "erro" }); return; }

    comDesfazer("Categoria adicionada", () => {
        categorias.push({ nome, icone });
        if (limite > 0) orcamentos[nome] = limite;
    });
    limparCampos(["novaCategoria", "iconeCategoria", "limiteCategoria"]);
}

async function removerCategoria(nome) {
    if (nome === "Outros") { toast("A categoria “Outros” não pode ser removida.", { tipo: "info" }); return; }
    const afetados = gastos.filter(g => g.categoria === nome).length;
    const ok = await confirmar({
        titulo: "Remover categoria",
        mensagem: "Remover <strong>" + esc(nome) + "</strong>?" + (afetados ? " Os " + afetados + " gasto(s) dessa categoria passarão para “Outros”." : ""),
        confirmarTexto: "Remover", perigo: true
    });
    if (!ok) return;
    comDesfazer("Categoria removida", () => {
        categorias = categorias.filter(c => c.nome !== nome);
        gastos.forEach(g => { if (g.categoria === nome) g.categoria = "Outros"; });
        delete orcamentos[nome];
    });
}

function salvarLimiteCategoria(nome, valor) {
    const n = Number(valor);
    if (!(n > 0)) delete orcamentos[nome]; else orcamentos[nome] = n;
    salvarDados();
    atualizarSistema();
    toast(n > 0 ? "Orçamento de " + nome + ": " + formatarMoeda(n) + " por mês" : "Orçamento de " + nome + " removido", { tipo: "info" });
}

acao("removerCategoria", d => removerCategoria(d.nome));
acao("salvarLimiteCategoria", (d, el) => salvarLimiteCategoria(d.nome, el.value));

function atualizarListaCategorias() {
    const lista = document.getElementById("listaCategorias");
    if (!lista) return;
    lista.innerHTML = categorias.map(c => {
        const nome = esc(c.nome);
        return '<div class="categoria-card"><div class="nome"><span class="dot" style="background:' + corCategoria(c.nome) + '"></span><span>' + esc(c.icone) + ' ' + nome + '</span></div>' +
            '<input type="number" min="0" step="0.01" inputmode="decimal" placeholder="Orçamento" value="' + (orcamentos[c.nome] || "") + '" data-change="salvarLimiteCategoria" data-nome="' + nome + '" aria-label="Orçamento mensal de ' + nome + '">' +
            (c.nome !== "Outros" ? '<button type="button" class="btn-icon perigo" data-acao="removerCategoria" data-nome="' + nome + '" aria-label="Remover ' + nome + '">' + ic("trash") + '</button>' : '<span style="width:36px"></span>') +
            '</div>';
    }).join("");
}

function preencherSelectCategorias() {
    const sel = document.getElementById("filtroCategoria");
    if (!sel) return;
    const atual = sel.value;
    sel.innerHTML = '<option value="">Todas as categorias</option>' +
        categorias.map(c => '<option value="' + esc(c.nome) + '">' + esc(c.icone) + ' ' + esc(c.nome) + '</option>').join("");
    if (categorias.some(c => c.nome === atual)) sel.value = atual;
}

// ========================================
// MARGEM E META
// ========================================

function salvarMargemSeguranca() {
    const input = document.getElementById("margemSeguranca");
    const valor = Number(input.value);
    if (input.value === "" || valor < 0) { toast("Digite um valor válido (0 ou mais).", { tipo: "erro" }); return; }
    margemSeguranca = valor;
    salvarDados();
    atualizarSistema();
    input.value = "";
    toast(valor > 0 ? "Margem de segurança salva" : "Margem de segurança removida");
}

function salvarMeta() {
    const input = document.getElementById("inputMeta");
    const valor = Number(input.value);
    if (!(valor > 0)) { toast("Digite um valor válido.", { tipo: "erro" }); return; }
    metaEconomia = valor;
    salvarDados();
    input.value = "";
    atualizarSistema();
    toast("Meta definida");
}

function atualizarStatusMargem() {
    const el = document.getElementById("statusMargem");
    if (!el) return;
    if (margemSeguranca <= 0) { el.innerHTML = "<p>Nenhuma margem definida.</p>"; return; }
    let abaixo = 0;
    for (let i = 0; i < 12; i++) {
        const mes = somarMeses(obterMesAtual(), i);
        if (obterRendaMes(mes) - calcularGastosMes(mes) < margemSeguranca) abaixo++;
    }
    el.innerHTML = "<p><strong>Margem atual:</strong> " + esc(formatarMoeda(margemSeguranca)) + " por mês</p>" +
        "<p>" + (abaixo === 0 ? "Nos próximos 12 meses você fica acima da margem." : abaixo + " dos próximos 12 meses ficam abaixo da margem.") + "</p>";
}

function atualizarMeta() {
    const status = document.getElementById("statusMeta");
    const prog = document.getElementById("progressoMeta");
    const texto = document.getElementById("textoProgressoMeta");
    const barra = document.getElementById("barraProgressoMeta");
    const msg = document.getElementById("mensagemMeta");
    if (!status) return;

    if (metaEconomia <= 0) { status.innerHTML = "<p>Nenhuma meta definida.</p>"; prog.hidden = true; return; }

    let totalSobra = 0;
    for (let i = 0; i < 12; i++) {
        const mes = somarMeses(obterMesAtual(), -i);
        const s = obterRendaMes(mes) - calcularGastosMes(mes);
        if (s > 0) totalSobra += s;
    }
    const pct = Math.min(100, (totalSobra / metaEconomia) * 100);

    status.innerHTML = "<p><strong>Meta:</strong> " + esc(formatarMoeda(metaEconomia)) + "</p><p><strong>Economizado (últimos 12 meses):</strong> " + esc(formatarMoeda(totalSobra)) + "</p>";
    prog.hidden = false;
    texto.textContent = Math.round(pct) + "%";
    barra.style.width = pct + "%";

    let cor, texto2;
    if (pct >= 100) { cor = "var(--pos)"; texto2 = "Meta atingida!"; }
    else if (pct >= 80) { cor = "var(--pos)"; texto2 = "Quase lá!"; }
    else if (pct >= 50) { cor = "var(--warn)"; texto2 = "Bom ritmo, continue!"; }
    else if (pct > 0) { cor = "var(--neg)"; texto2 = "Ainda longe — tente economizar mais."; }
    else { cor = "var(--texto-3)"; texto2 = "Sem economia no período."; }
    barra.style.background = cor;
    msg.style.color = cor;
    msg.textContent = texto2;
}

// ========================================
// PREVISÃO E ALERTA
// ========================================

function reembolsosPrevistosNoMes(mes, primeiroMes) {
    return reembolsos.reduce((t, r) => {
        if (r.status !== "pendente" || !r.previsao) return t;
        const m = r.previsao.slice(0, 7);
        return t + ((m === mes || (primeiroMes && m < mes)) ? Number(r.valor) || 0 : 0);
    }, 0);
}

function atualizarPrevisao() {
    const el = document.getElementById("previsao");
    if (!el) return;
    const base = obterMesAtual();
    let html = "";
    for (let i = 0; i < 12; i++) {
        const mes = somarMeses(base, i);
        const renda = obterRendaMes(mes), gasto = calcularGastosMes(mes), saldo = renda - gasto;
        const rec = reembolsosPrevistosNoMes(mes, i === 0);

        let classe = "positivo", icone = "check-circle", msg = "Situação segura", cor = "var(--pos)";
        if (saldo < 0) { classe = "negativo"; icone = "alert"; msg = "Déficit"; cor = "var(--neg)"; }
        else if (margemSeguranca > 0 && saldo < margemSeguranca) { classe = "atencao"; icone = "alert"; msg = "Abaixo da margem"; cor = "var(--warn)"; }
        else if (saldo === 0) { classe = "zerado"; icone = "alert"; msg = "Sem sobra"; cor = "var(--warn)"; }

        html += '<div class="mes-previsao ' + classe + '"><h3>' + esc(formatarMes(mes)) + '</h3>' +
            '<p>Renda <strong>' + esc(formatarMoeda(renda)) + '</strong></p>' +
            '<p>Gastos <strong>' + esc(formatarMoeda(gasto)) + '</strong></p>' +
            '<p>Sobra <strong>' + esc(formatarMoeda(saldo)) + '</strong></p>' +
            (rec > 0 ? '<p class="extra">Reembolsos previstos <strong>+ ' + esc(formatarMoeda(rec)) + '</strong></p><p class="extra">Sobra com reembolsos <strong>' + esc(formatarMoeda(saldo + rec)) + '</strong></p>' : "") +
            '<div class="previsao-status" style="color:' + cor + '">' + ic(icone) + ' ' + msg + '</div></div>';
    }
    el.innerHTML = html;
}

function atualizarAlertaFinanceiro() {
    const el = document.getElementById("alertaFinanceiro");
    if (!el) return;
    if (margemSeguranca <= 0) {
        el.innerHTML = '<div class="alerta-box alerta-atencao">' + ic("info") + '<div><strong>Defina uma margem de segurança</strong><p>Em Metas, informe quanto você quer ter sobrando por mês e receba alertas aqui.</p></div></div>';
        return;
    }
    const base = obterMesAtual();
    const aten = [], neg = [];
    for (let i = 0; i < 12; i++) {
        const mes = somarMeses(base, i);
        const saldo = obterRendaMes(mes) - calcularGastosMes(mes);
        if (saldo < 0) neg.push({ mes, saldo }); else if (saldo < margemSeguranca) aten.push({ mes, saldo });
    }
    if (neg.length === 0 && aten.length === 0) {
        el.innerHTML = '<div class="alerta-box alerta-seguro">' + ic("check-circle") + '<div><strong>Situação financeira segura</strong><p>Nenhum dos próximos 12 meses fica abaixo da margem.</p></div></div>';
        return;
    }
    if (neg.length > 0) {
        el.innerHTML = '<div class="alerta-box alerta-negativo">' + ic("alert") + '<div><strong>' + neg.length + ' mês(es) com déficit</strong><ul>' +
            neg.map(n => '<li>' + esc(formatarMes(n.mes)) + ' — déficit <strong>' + esc(formatarMoeda(Math.abs(n.saldo))) + '</strong></li>').join("") + '</ul></div></div>';
        return;
    }
    el.innerHTML = '<div class="alerta-box alerta-atencao">' + ic("alert") + '<div><strong>' + aten.length + ' mês(es) abaixo da margem</strong><ul>' +
        aten.map(n => '<li>' + esc(formatarMes(n.mes)) + ' — sobra <strong>' + esc(formatarMoeda(n.saldo)) + '</strong></li>').join("") + '</ul></div></div>';
}
