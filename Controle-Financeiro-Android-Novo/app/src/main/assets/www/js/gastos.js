// ========================================
// GASTOS: lista, filtros, cadastro, edição, exclusão
// ========================================

const TIPOS_GASTO = ["Fixo", "Variável", "Cartão", "Dívida", "Financiamento"];
let filtros = { busca: "", categoria: "", tipo: "", status: "", ordem: "valor-desc" };

function novoGasto(c) {
    return {
        id: novoId(), nome: c.nome, valor: c.valor, tipo: c.tipo || "Variável", categoria: c.categoria || "Outros",
        mes: c.mes, origem: c.origem || "manual", grupoId: c.grupoId || null,
        totalParcelas: c.totalParcelas || null, parcelaNumero: c.parcelaNumero || null,
        primeiraParcela: c.primeiraParcela || null, valorTotalOriginal: c.valorTotalOriginal || null,
        entradaOriginal: c.entradaOriginal || null, taxaJuros: c.taxaJuros || null, banco: c.banco || null,
        pago: !!c.pago, dia: c.dia || null
    };
}

// ========================================
// LISTAS
// ========================================

function itemGastoHTML(g, compacto) {
    const st = statusGasto(g);
    const icone = obterIconeCategoria(g.categoria);
    const id = esc(g.id);
    const acoes = compacto ? "" :
        '<button type="button" class="btn-icon" data-acao="editarGasto" data-id="' + id + '" aria-label="Editar ' + esc(g.nome) + '">' + ic("pencil") + '</button>' +
        '<button type="button" class="btn-icon perigo" data-acao="excluirGasto" data-id="' + id + '" aria-label="Excluir ' + esc(g.nome) + '">' + ic("trash") + '</button>';

    return '<div class="gasto-item' + (g.pago ? " pago" : "") + '">' +
        '<button type="button" class="check-pago' + (g.pago ? " on" : "") + '" data-acao="alternarPago" data-id="' + id + '" aria-pressed="' + g.pago + '" aria-label="' +
        (g.pago ? "Marcar como pendente: " : "Marcar como pago: ") + esc(g.nome) + '">' + ic("check") + '</button>' +
        '<div class="gasto-info"><div class="gasto-nome" title="' + esc(g.nome) + '">' + esc(g.nome) + '</div>' +
        '<div class="gasto-meta"><span class="dot" style="background:' + corCategoria(g.categoria) + '"></span>' +
        esc(icone) + ' ' + esc(g.categoria) + ' · ' + esc(g.tipo) + ' <span class="chip ' + st.classe + '">' + esc(st.rotulo) + '</span></div></div>' +
        '<div class="gasto-valor-area"><div class="gasto-valor">' + esc(formatarMoeda(g.valor)) + '</div><div class="gasto-acoes">' + acoes + '</div></div></div>';
}

function lerFiltros() {
    const v = id => { const el = document.getElementById(id); return el ? el.value : ""; };
    filtros.busca = v("buscarGastos").toLowerCase().trim();
    filtros.categoria = v("filtroCategoria");
    filtros.tipo = v("filtroTipo");
    filtros.status = v("filtroStatus");
    filtros.ordem = v("ordenarGastos") || "valor-desc";
}

function aplicarFiltros() { lerFiltros(); atualizarListaGastos(); }

function limparFiltros() {
    ["buscarGastos", "filtroCategoria", "filtroTipo", "filtroStatus"].forEach(id => { const el = document.getElementById(id); if (el) el.value = ""; });
    const o = document.getElementById("ordenarGastos"); if (o) o.value = "valor-desc";
    aplicarFiltros();
}

function atualizarListaGastos() {
    const lista = document.getElementById("listaGastos");
    const header = document.getElementById("totalGastosHeader");
    const contador = document.getElementById("contadorGastos");
    const doMes = gastosDoMes(mesSelecionado);
    if (header) header.textContent = formatarMes(mesSelecionado) + " · " + formatarMoeda(doMes.reduce((t, g) => t + g.valor, 0));
    if (!lista) return;

    lerFiltros();
    const f = filtros;
    let filtrados = doMes.filter(g => {
        if (f.categoria && g.categoria !== f.categoria) return false;
        if (f.tipo && g.tipo !== f.tipo) return false;
        if (f.status) {
            const st = statusGasto(g).chave;
            if (f.status === "pago" && st !== "pago") return false;
            if (f.status === "pendente" && st === "pago") return false;
            if (f.status === "vencido" && st !== "vencido") return false;
        }
        if (f.busca) {
            const alvo = (g.nome + " " + g.tipo + " " + (g.categoria || "")).toLowerCase();
            if (alvo.indexOf(f.busca) === -1) return false;
        }
        return true;
    });

    const cmp = {
        "valor-desc": (a, b) => b.valor - a.valor,
        "valor-asc": (a, b) => a.valor - b.valor,
        "nome": (a, b) => a.nome.localeCompare(b.nome, "pt-BR"),
        "venc": (a, b) => (vencimentoDe(a) || "9999").localeCompare(vencimentoDe(b) || "9999"),
        "categoria": (a, b) => (a.categoria || "").localeCompare(b.categoria || "", "pt-BR") || b.valor - a.valor
    }[f.ordem] || ((a, b) => b.valor - a.valor);
    filtrados.sort(cmp);

    const totalFiltrado = filtrados.reduce((t, g) => t + g.valor, 0);
    if (contador) contador.textContent = filtrados.length + " de " + doMes.length + " lançamento(s) · " + formatarMoeda(totalFiltrado);

    if (doMes.length === 0) {
        lista.innerHTML = vazioHTML("inbox", "Nenhum gasto em " + formatarMes(mesSelecionado), "Registre um gasto, uma conta recorrente ou um parcelamento.",
            '<button type="button" class="btn btn-primary" onclick="abrirNovoLancamento()">' + ic("plus") + ' Adicionar primeiro gasto</button>');
        return;
    }
    if (filtrados.length === 0) {
        lista.innerHTML = vazioHTML("search", "Nada encontrado", "Nenhum gasto corresponde aos filtros atuais.",
            '<button type="button" class="btn btn-ghost" onclick="limparFiltros()">Limpar filtros</button>');
        return;
    }
    lista.innerHTML = filtrados.map(g => itemGastoHTML(g, false)).join("");
}

function atualizarListaDashboard() {
    const lista = document.getElementById("dashboardListaGastos");
    const sub = document.getElementById("listaGastosSub");
    const botao = document.getElementById("botaoVerTodos");
    if (!lista) return;

    const doMes = gastosDoMes(mesSelecionado);
    if (sub) sub.textContent = formatarMes(mesSelecionado) + " · " + formatarMoeda(doMes.reduce((t, g) => t + g.valor, 0));

    if (doMes.length === 0) {
        lista.innerHTML = vazioHTML("inbox", "Nenhum gasto neste mês", "", '<button type="button" class="btn btn-primary" onclick="abrirNovoLancamento()">' + ic("plus") + ' Adicionar gasto</button>');
        if (botao) botao.hidden = true;
        return;
    }
    const top = doMes.slice().sort((a, b) => b.valor - a.valor).slice(0, 5);
    lista.innerHTML = top.map(g => itemGastoHTML(g, true)).join("");
    if (botao) {
        botao.hidden = doMes.length <= 5;
        const b = botao.querySelector(".btn-ver-todos");
        if (b && doMes.length > 5) b.innerHTML = "Ver todos os " + doMes.length + " gastos " + ic("chevron-right");
    }
}

function alternarPago(id) {
    const g = gastos.find(x => String(x.id) === String(id));
    if (!g) return;
    g.pago = !g.pago;
    salvarDados();
    atualizarSistema();
}

acao("alternarPago", d => alternarPago(d.id));
acao("editarGasto", d => editarGasto(d.id));
acao("excluirGasto", d => excluirGasto(d.id));

// ========================================
// NOVO LANÇAMENTO (modal com abas)
// ========================================

function abrirNovoLancamento(abaInicial) {
    const catOpts = categorias.map(c => ({ valor: c.nome, rotulo: c.icone + " " + c.nome }));
    const catAuto = [{ valor: "", rotulo: "Automática (pelo nome)" }].concat(catOpts);
    const mes = mesSelecionado;
    const tiposBasicos = ["Fixo", "Variável", "Cartão", "Dívida"].map(t => ({ valor: t, rotulo: t }));
    const tiposRec = ["Fixo", "Variável"].map(t => ({ valor: t, rotulo: t }));

    const paineis = {
        avulso: {
            titulo: "Avulso", dica: "Um gasto único em um mês.",
            campos: [
                { nome: "nome", tipo: "text", rotulo: "Nome do gasto", cheio: true, autofocus: true, placeholder: "Ex: Mercado" },
                { nome: "valor", tipo: "number", rotulo: "Valor", step: "0.01", min: 0, placeholder: "0,00" },
                { nome: "tipo", tipo: "select", rotulo: "Tipo", opcoes: tiposBasicos, valor: "Variável" },
                { nome: "categoria", tipo: "select", rotulo: "Categoria", opcoes: catAuto, valor: "" },
                { nome: "mes", tipo: "month", rotulo: "Mês", valor: mes },
                { nome: "dia", tipo: "number", rotulo: "Dia do vencimento (opcional)", min: 1, max: 31, step: "1" },
                { nome: "pago", tipo: "checkbox", rotulo: "Já está pago", cheio: true }
            ]
        },
        recorrente: {
            titulo: "Recorrente", dica: "Contas que se repetem todo mês (aluguel, internet, assinaturas).",
            campos: [
                { nome: "nome", tipo: "text", rotulo: "Nome da conta", cheio: true, placeholder: "Ex: Internet" },
                { nome: "valor", tipo: "number", rotulo: "Valor mensal", step: "0.01", min: 0, placeholder: "0,00" },
                { nome: "tipo", tipo: "select", rotulo: "Tipo", opcoes: tiposRec, valor: "Fixo" },
                { nome: "categoria", tipo: "select", rotulo: "Categoria", opcoes: catAuto, valor: "" },
                { nome: "dia", tipo: "number", rotulo: "Dia do vencimento (opcional)", min: 1, max: 31, step: "1" },
                { nome: "inicio", tipo: "month", rotulo: "Primeiro mês", valor: mes },
                { nome: "fim", tipo: "month", rotulo: "Último mês", valor: somarMeses(mes, 11) }
            ]
        },
        parcelada: {
            titulo: "Parcelado", dica: "Compras no cartão divididas em parcelas.",
            campos: [
                { nome: "nome", tipo: "text", rotulo: "Nome da compra", cheio: true, placeholder: "Ex: Notebook" },
                { nome: "total", tipo: "number", rotulo: "Valor total", step: "0.01", min: 0, placeholder: "0,00" },
                { nome: "entrada", tipo: "number", rotulo: "Entrada (opcional)", step: "0.01", min: 0 },
                { nome: "parcelas", tipo: "number", rotulo: "Nº de parcelas", step: "1", min: 1, max: 360 },
                { nome: "categoria", tipo: "select", rotulo: "Categoria", opcoes: catAuto, valor: "" },
                { nome: "primeira", tipo: "month", rotulo: "Primeira parcela", valor: mes },
                { nome: "dia", tipo: "number", rotulo: "Dia do vencimento (opcional)", min: 1, max: 31, step: "1" }
            ]
        },
        financiamento: {
            titulo: "Financiamento", dica: "Empréstimos bancários para compras grandes (moto, carro, casa).",
            campos: [
                { nome: "nome", tipo: "text", rotulo: "Nome do financiamento", cheio: true, placeholder: "Ex: Moto" },
                { nome: "total", tipo: "number", rotulo: "Valor total", step: "0.01", min: 0 },
                { nome: "entrada", tipo: "number", rotulo: "Entrada (opcional)", step: "0.01", min: 0 },
                { nome: "parcelas", tipo: "number", rotulo: "Nº de parcelas", step: "1", min: 1, max: 480 },
                { nome: "valorParcela", tipo: "number", rotulo: "Valor da parcela", step: "0.01", min: 0 },
                { nome: "taxa", tipo: "number", rotulo: "Juros % ao mês (opcional)", step: "0.01", min: 0 },
                { nome: "banco", tipo: "text", rotulo: "Banco / financeira" },
                { nome: "categoria", tipo: "select", rotulo: "Categoria", opcoes: catAuto, valor: "" },
                { nome: "primeira", tipo: "month", rotulo: "Primeira parcela", valor: mes },
                { nome: "dia", tipo: "number", rotulo: "Dia do vencimento (opcional)", min: 1, max: 31, step: "1" }
            ]
        }
    };

    let abaAtual = paineis[abaInicial] ? abaInicial : "avulso";
    const abasHTML = Object.keys(paineis).map(k =>
        '<button type="button" role="tab" class="aba" data-aba="' + k + '">' + esc(paineis[k].titulo) + '</button>').join("");
    const paineisHTML = Object.keys(paineis).map(k =>
        '<div class="aba-painel" data-painel="' + k + '" role="tabpanel"><p class="dica-form">' + esc(paineis[k].dica) + '</p><div class="modal-grid">' +
        paineis[k].campos.map(campoHTML).join("") + '</div></div>').join("");

    const m = abrirModal({
        titulo: "Novo lançamento",
        largura: 560,
        corpo: '<div class="abas" role="tablist">' + abasHTML + '</div><form id="formNovo" novalidate>' + paineisHTML + '<p class="form-erro" role="alert"></p></form>',
        rodape: '<button type="button" class="btn btn-ghost" data-fechar>Cancelar</button><button type="submit" form="formNovo" class="btn btn-primary">' + ic("plus") + ' Adicionar</button>'
    });

    const form = m.el.querySelector("#formNovo");
    const erroEl = form.querySelector(".form-erro");

    function mostrarAba(k) {
        abaAtual = k;
        m.el.querySelectorAll(".aba").forEach(b => { const a = b.dataset.aba === k; b.classList.toggle("ativa", a); b.setAttribute("aria-selected", a); });
        m.el.querySelectorAll(".aba-painel").forEach(p => { p.hidden = p.dataset.painel !== k; });
        erroEl.textContent = "";
        const primeiro = m.el.querySelector('.aba-painel[data-painel="' + k + '"] input:not([type=checkbox])');
        if (primeiro) primeiro.focus();
    }
    m.el.querySelectorAll(".aba").forEach(b => b.addEventListener("click", () => mostrarAba(b.dataset.aba)));
    mostrarAba(abaAtual);

    form.addEventListener("submit", e => {
        e.preventDefault();
        const painel = form.querySelector('.aba-painel[data-painel="' + abaAtual + '"]');
        const r = CRIADORES[abaAtual](lerCampos(painel));
        if (r.erro) { erroEl.textContent = r.erro; return; }
        m.fechar();
        concluirLancamento(r);
    });
}

function lerDia(v) {
    if (v === "" || v === undefined || v === null) return { ok: true, dia: null };
    const n = Number(v);
    if (!Number.isInteger(n) || n < 1 || n > 31) return { ok: false };
    return { ok: true, dia: n };
}

function resolverCategoria(escolhida, nome) {
    if (escolhida) return { categoria: escolhida, auto: false };
    const c = categorizarAutomatico(nome);
    return { categoria: c, auto: c !== "Outros" };
}

const CRIADORES = {
    avulso(d) {
        const nome = d.nome.trim(), valor = Number(d.valor), dia = lerDia(d.dia);
        if (!nome) return { erro: "Informe o nome do gasto." };
        if (!(valor > 0)) return { erro: "Informe um valor maior que zero." };
        if (!mesValido(d.mes)) return { erro: "Escolha o mês." };
        if (!dia.ok) return { erro: "O dia de vencimento deve ser de 1 a 31." };
        const cat = resolverCategoria(d.categoria, nome);
        const g = novoGasto({ nome, valor, tipo: d.tipo, categoria: cat.categoria, mes: d.mes, origem: "manual", dia: dia.dia, pago: d.pago || d.mes < obterMesAtual() });
        return {
            novos: [g], avisar: [cat.categoria, d.mes],
            mensagem: cat.auto ? "Gasto adicionado em " + cat.categoria + " (categoria automática)" : "Gasto adicionado"
        };
    },

    recorrente(d) {
        const nome = d.nome.trim(), valor = Number(d.valor), dia = lerDia(d.dia);
        if (!nome) return { erro: "Informe o nome da conta." };
        if (!(valor > 0)) return { erro: "Informe um valor maior que zero." };
        if (!mesValido(d.inicio) || !mesValido(d.fim)) return { erro: "Escolha o primeiro e o último mês." };
        if (d.fim < d.inicio) return { erro: "O último mês deve ser igual ou depois do primeiro." };
        if (!dia.ok) return { erro: "O dia de vencimento deve ser de 1 a 31." };
        const ini = d.inicio.split("-").map(Number), fim = d.fim.split("-").map(Number);
        const total = (fim[0] - ini[0]) * 12 + (fim[1] - ini[1]) + 1;
        if (total > 120) return { erro: "O período pode ter no máximo 120 meses." };
        const cat = resolverCategoria(d.categoria, nome);
        const grupoId = "rec-" + novoId();
        const mesAtual = obterMesAtual();
        const novos = [];
        for (let i = 0; i < total; i++) {
            const m = somarMeses(d.inicio, i);
            novos.push(novoGasto({ nome, valor, tipo: d.tipo, categoria: cat.categoria, mes: m, origem: "recorrente", grupoId, dia: dia.dia, pago: m < mesAtual }));
        }
        return { novos, mensagem: "Conta recorrente adicionada (" + total + " meses)" };
    },

    parcelada(d) {
        const nome = d.nome.trim(), total = Number(d.total), entrada = Number(d.entrada) || 0, n = Number(d.parcelas), dia = lerDia(d.dia);
        if (!nome) return { erro: "Informe o nome da compra." };
        if (!(total > 0)) return { erro: "Informe o valor total." };
        if (!Number.isInteger(n) || n < 1 || n > 360) return { erro: "O número de parcelas deve ser de 1 a 360." };
        if (entrada < 0 || entrada >= total) return { erro: "A entrada deve ser menor que o valor total." };
        if (!mesValido(d.primeira)) return { erro: "Escolha o mês da primeira parcela." };
        if (!dia.ok) return { erro: "O dia de vencimento deve ser de 1 a 31." };
        const cat = resolverCategoria(d.categoria, nome);
        const valorParcela = arredondar((total - entrada) / n);
        const grupoId = "parc-" + novoId();
        const mesAtual = obterMesAtual();
        const novos = [];
        for (let i = 0; i < n; i++) {
            const m = somarMeses(d.primeira, i);
            novos.push(novoGasto({
                nome: nome + " (" + (i + 1) + "/" + n + ")", valor: valorParcela, tipo: "Cartão", categoria: cat.categoria, mes: m,
                origem: "parcelada", grupoId, valorTotalOriginal: total, entradaOriginal: entrada, totalParcelas: n,
                parcelaNumero: i + 1, primeiraParcela: d.primeira, dia: dia.dia, pago: m < mesAtual
            }));
        }
        return { novos, mensagem: "Parcelamento adicionado: " + n + "x de " + formatarMoeda(valorParcela) };
    },

    financiamento(d) {
        const nome = d.nome.trim(), total = Number(d.total), entrada = Number(d.entrada) || 0, n = Number(d.parcelas);
        const vp = Number(d.valorParcela), taxa = Number(d.taxa) || 0, dia = lerDia(d.dia);
        if (!nome) return { erro: "Informe o nome do financiamento." };
        if (!(total > 0)) return { erro: "Informe o valor total." };
        if (!Number.isInteger(n) || n < 1 || n > 480) return { erro: "O número de parcelas deve ser de 1 a 480." };
        if (!(vp > 0)) return { erro: "Informe o valor da parcela." };
        if (!mesValido(d.primeira)) return { erro: "Escolha o mês da primeira parcela." };
        if (!dia.ok) return { erro: "O dia de vencimento deve ser de 1 a 31." };
        const cat = resolverCategoria(d.categoria, nome);
        const grupoId = "fin-" + novoId();
        const mesAtual = obterMesAtual();
        const novos = [];
        for (let i = 0; i < n; i++) {
            const m = somarMeses(d.primeira, i);
            novos.push(novoGasto({
                nome: nome + " (" + (i + 1) + "/" + n + ")", valor: vp, tipo: "Financiamento", categoria: cat.categoria, mes: m,
                origem: "financiamento", grupoId, valorTotalOriginal: total, entradaOriginal: entrada, totalParcelas: n,
                parcelaNumero: i + 1, primeiraParcela: d.primeira, taxaJuros: taxa, banco: d.banco.trim() || "—", dia: dia.dia, pago: m < mesAtual
            }));
        }
        return { novos, mensagem: "Financiamento adicionado (" + n + "x de " + formatarMoeda(vp) + ")" };
    }
};

function concluirLancamento(r) {
    const snap = tirarSnapshot();
    r.novos.forEach(g => gastos.push(g));
    salvarDados();
    atualizarSistema();

    const meses = r.novos.map(g => g.mes).sort();
    if (!meses.includes(mesSelecionado)) {
        const alvo = meses[0];
        toast(r.mensagem, { acao: () => irParaMes(alvo), rotulo: "Ir para " + formatarMesCurto(alvo), duracao: 8000 });
    } else {
        toast(r.mensagem, { acao: () => { restaurarSnapshot(snap); toast("Lançamento desfeito", { tipo: "info" }); } });
    }
    if (r.avisar) setTimeout(() => avisarOrcamento(r.avisar[0], r.avisar[1]), 350);
}

// ========================================
// EDITAR
// ========================================

function sufixoParcela(nome) { const m = nome.match(/\s*\(\d+\/\d+\)$/); return m ? m[0] : ""; }

async function editarGasto(id) {
    const g = gastos.find(x => String(x.id) === String(id));
    if (!g) { toast("Gasto não encontrado.", { tipo: "erro" }); return; }

    const grupo = g.grupoId ? gastos.filter(x => x.grupoId === g.grupoId) : [];
    const campos = [
        { nome: "nome", tipo: "text", rotulo: "Nome", valor: g.nome.slice(0, g.nome.length - sufixoParcela(g.nome).length), cheio: true, autofocus: true },
        { nome: "valor", tipo: "number", rotulo: "Valor", valor: g.valor, step: "0.01", min: 0 },
        { nome: "tipo", tipo: "select", rotulo: "Tipo", valor: g.tipo, opcoes: TIPOS_GASTO.map(t => ({ valor: t, rotulo: t })) },
        { nome: "categoria", tipo: "select", rotulo: "Categoria", valor: g.categoria, opcoes: categorias.map(c => ({ valor: c.nome, rotulo: c.icone + " " + c.nome })) },
        { nome: "mes", tipo: "month", rotulo: "Mês", valor: g.mes },
        { nome: "dia", tipo: "number", rotulo: "Dia do vencimento", valor: g.dia || "", min: 1, max: 31, step: "1" },
        { nome: "pago", tipo: "checkbox", rotulo: "Já está pago", valor: g.pago, cheio: true }
    ];
    if (grupo.length > 1) {
        campos.push({
            nome: "escopo", tipo: "select", rotulo: "Aplicar nome, valor, tipo, categoria e vencimento em", cheio: true, valor: "este",
            opcoes: [
                { valor: "este", rotulo: "Apenas este lançamento" },
                { valor: "proximos", rotulo: "Este e os próximos do grupo" },
                { valor: "todos", rotulo: "Todo o grupo (" + grupo.length + " lançamentos)" }
            ]
        });
    }
    if (!categorias.some(c => c.nome === g.categoria)) campos[3].opcoes.unshift({ valor: g.categoria, rotulo: g.categoria });

    const r = await formulario({
        titulo: "Editar gasto", campos, largura: 520,
        validar: v => {
            if (!v.nome.trim()) return "Informe o nome.";
            if (!(Number(v.valor) > 0)) return "Informe um valor maior que zero.";
            if (!mesValido(v.mes)) return "Escolha o mês.";
            if (!lerDia(v.dia).ok) return "O dia de vencimento deve ser de 1 a 31.";
            return null;
        }
    });
    if (!r) return;

    const escopo = r.escopo || "este";
    const dia = lerDia(r.dia).dia;
    comDesfazer("Gasto atualizado", () => {
        const alvo = escopo === "este" ? [g] : gastos.filter(x => x.grupoId === g.grupoId && (escopo === "todos" || x.mes >= g.mes));
        alvo.forEach(x => {
            x.nome = r.nome.trim() + sufixoParcela(x.nome);
            x.valor = Number(r.valor);
            x.tipo = r.tipo;
            x.categoria = r.categoria;
            x.dia = dia;
        });
        g.mes = r.mes;
        g.pago = r.pago;
    });
    avisarOrcamento(r.categoria, r.mes);
}

// ========================================
// EXCLUIR
// ========================================

function limparAntecipacoesOrfas() {
    Object.keys(antecipacoes).forEach(gid => { if (!gastos.some(g => g.grupoId === gid)) delete antecipacoes[gid]; });
}

async function excluirGasto(id) {
    const g = gastos.find(x => String(x.id) === String(id));
    if (!g) { toast("Gasto não encontrado.", { tipo: "erro" }); return; }

    const grupo = g.grupoId ? gastos.filter(x => x.grupoId === g.grupoId) : [];
    let escopo = "este";

    if (grupo.length > 1) {
        const posteriores = grupo.filter(x => x.mes >= g.mes).length;
        const tipoGrupo = g.origem === "recorrente" ? "recorrência" : (g.origem === "financiamento" ? "financiamento" : "parcelamento");
        escopo = await escolher({
            titulo: "Excluir lançamento do grupo",
            mensagem: "<strong>" + esc(g.nome.replace(/\s*\(\d+\/\d+\)$/, "")) + "</strong> · " + esc(formatarMes(g.mes)) + " · " + esc(formatarMoeda(g.valor)),
            opcoes: [
                { valor: "este", rotulo: "Apenas este mês", descricao: "Remove só o lançamento de " + formatarMes(g.mes) + "." },
                { valor: "proximos", rotulo: "Este e os próximos (" + posteriores + ")", descricao: "Mantém os meses anteriores." },
                { valor: "todos", rotulo: "Todo o " + tipoGrupo + " (" + grupo.length + ")", descricao: "Remove todos os lançamentos do grupo.", perigo: true }
            ]
        });
        if (!escopo) return;
    }

    const fora = escopo === "este" ? [String(g.id)] :
        grupo.filter(x => escopo === "todos" || x.mes >= g.mes).map(x => String(x.id));

    comDesfazer(fora.length > 1 ? fora.length + " lançamentos excluídos" : "Gasto excluído", () => {
        gastos = gastos.filter(x => !fora.includes(String(x.id)));
        limparAntecipacoesOrfas();
    });
}

// ========================================
// CATEGORIZAÇÃO AUTOMÁTICA
// ========================================

const PALAVRAS_CHAVE = {
    "Moradia": ["aluguel", "condominio", "iptu", "luz", "energia", "agua", "gas", "internet", "wifi", "telefone", "faxina", "diarista", "reforma", "casa", "apartamento"],
    "Alimentação": ["mercado", "supermercado", "padaria", "restaurante", "lanche", "pizza", "ifood", "rappi", "delivery", "comida", "almoco", "jantar", "cafe", "pao", "acougue", "hortifruti", "feira", "cerveja", "burger", "mcdonalds"],
    "Transporte": ["uber", "99", "taxi", "onibus", "metro", "gasolina", "combustivel", "etanol", "diesel", "posto", "carro", "moto", "bicicleta", "estacionamento", "pedagio", "seguro", "ipva", "manutencao", "capacete"],
    "Saúde": ["farmacia", "remedio", "medico", "dentista", "exame", "consulta", "plano de saude", "unimed", "hospital", "terapia", "psicologo", "academia", "suplemento", "vitamina"],
    "Lazer": ["netflix", "spotify", "disney", "hbo", "max", "prime", "globoplay", "youtube", "cinema", "show", "teatro", "viagem", "hotel", "jogo", "game", "steam", "playstation", "xbox", "bar", "balada", "festa"],
    "Educação": ["curso", "faculdade", "escola", "livro", "apostila", "udemy", "alura", "mensalidade", "idioma", "ingles", "espanhol", "treinamento"],
    "Vestuário": ["roupa", "camisa", "camiseta", "calca", "bermuda", "vestido", "sapato", "tenis", "chinelo", "sandalia", "bolsa", "cinto", "bone", "meia", "renner", "riachuelo", "zara", "shein"],
    "Dívida": ["emprestimo", "financiamento", "cartao", "juros", "fatura", "cheque especial"]
};

function semAcento(s) { return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }

function categorizarAutomatico(nome) {
    if (!nome) return "Outros";
    const n = semAcento(nome);
    for (const cat of Object.keys(PALAVRAS_CHAVE)) {
        if (!categorias.some(c => c.nome === cat)) continue; // só categorias que existem
        for (const p of PALAVRAS_CHAVE[cat]) {
            // palavras curtas (99, bar, max...) só valem como palavra inteira
            if (p.length <= 3 ? new RegExp("(^|[^a-z0-9])" + p + "([^a-z0-9]|$)").test(n) : n.indexOf(p) !== -1) return cat;
        }
    }
    return "Outros";
}

async function categorizarTodos() {
    const pendentes = gastos.filter(g => g.categoria === "Outros" || !g.categoria);
    if (pendentes.length === 0) { toast("Todos os gastos já têm categoria.", { tipo: "info" }); return; }
    const sugeridos = pendentes.filter(g => categorizarAutomatico(g.nome) !== "Outros");
    if (sugeridos.length === 0) { toast("Não encontrei sugestões para os " + pendentes.length + " gastos em “Outros”.", { tipo: "info" }); return; }
    const ok = await confirmar({
        titulo: "Auto categorizar",
        mensagem: "Encontrei sugestões para <strong>" + sugeridos.length + "</strong> de " + pendentes.length + " gasto(s) sem categoria, analisando o nome. Você poderá desfazer.",
        confirmarTexto: "Categorizar"
    });
    if (!ok) return;
    comDesfazer(sugeridos.length + " gasto(s) categorizado(s)", () => {
        sugeridos.forEach(g => { g.categoria = categorizarAutomatico(g.nome); });
    });
}

// ========================================
// AVISO DE ORÇAMENTO
// ========================================

function avisarOrcamento(categoria, mes) {
    const limite = Number(orcamentos[categoria]) || 0;
    if (limite <= 0) return;
    const usado = totalPorCategoria(mes)[categoria] || 0;
    const pct = (usado / limite) * 100;
    if (pct > 100) toast("Orçamento de " + categoria + " estourado em " + formatarMesCurto(mes) + ": " + formatarMoeda(usado) + " de " + formatarMoeda(limite), { tipo: "aviso", duracao: 6500 });
    else if (pct >= 80) toast(categoria + " já usou " + Math.round(pct) + "% do orçamento de " + formatarMesCurto(mes), { tipo: "aviso", duracao: 6000 });
}
