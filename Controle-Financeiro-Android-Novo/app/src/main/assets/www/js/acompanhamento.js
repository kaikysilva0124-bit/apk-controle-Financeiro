// ========================================
// ACOMPANHAMENTO (parcelamentos e financiamentos)
// ========================================

function atualizarAcompanhamento() {
    const mesAtual = obterMesAtual();
    const grupos = {};

    gastos.forEach(g => {
        if (!g.grupoId || (g.origem !== "parcelada" && g.origem !== "financiamento")) return;
        if (!grupos[g.grupoId]) {
            grupos[g.grupoId] = {
                grupoId: g.grupoId, origem: g.origem,
                nome: g.nome.replace(/\s*\(\d+\/\d+\)$/, ""),
                categoria: g.categoria, totalParcelas: g.totalParcelas,
                valorTotalOriginal: g.valorTotalOriginal || g.valor * (g.totalParcelas || 1),
                primeiraParcela: g.primeiraParcela, banco: g.banco || null, taxa: g.taxaJuros || 0,
                valorParcela: g.valor, parcelas: []
            };
        }
        grupos[g.grupoId].parcelas.push(g);
    });

    const parcAtivos = [], parcFim = [], finAtivos = [], finFim = [];
    let totParc = 0, totFin = 0, totPago = 0, totFalta = 0;

    Object.keys(grupos).forEach(id => {
        const gr = grupos[id];
        gr.parcelas.sort((a, b) => a.mes.localeCompare(b.mes));
        let pagasPorData = 0, proxima = null;
        gr.parcelas.forEach(p => {
            if (p.mes <= mesAtual) pagasPorData++;
            else if (proxima === null) proxima = p.mes;
        });

        const antecip = antecipacoes[gr.grupoId] ? antecipacoes[gr.grupoId].parcelas : 0;
        const total = gr.totalParcelas || gr.parcelas.length;
        const pagasTotal = Math.min(pagasPorData + antecip, total);

        gr.parcelasAntecipadas = antecip;
        gr.pagasTotal = pagasTotal;
        gr.totalParcelas = total;
        gr.ultimaParcela = gr.parcelas[gr.parcelas.length - 1].mes;
        gr.proximaParcela = proxima;
        gr.falta = gr.valorParcela * (total - pagasTotal);
        gr.pago = gr.valorParcela * pagasTotal;
        gr.percentual = (pagasTotal / total) * 100;
        gr.finalizado = pagasTotal >= total;

        totPago += gr.pago;
        totFalta += gr.falta;
        if (gr.origem === "parcelada") { totParc += gr.falta; (gr.finalizado ? parcFim : parcAtivos).push(gr); }
        else { totFin += gr.falta; (gr.finalizado ? finFim : finAtivos).push(gr); }
    });

    const ordem = (a, b) => (a.proximaParcela || "9999").localeCompare(b.proximaParcela || "9999");
    parcAtivos.sort(ordem);
    finAtivos.sort(ordem);

    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set("resumoTotalParcelamentos", formatarMoeda(totParc));
    set("resumoTotalFinanciamentos", formatarMoeda(totFin));
    set("resumoTotalPago", formatarMoeda(totPago));
    set("resumoTotalFalta", formatarMoeda(totFalta));
    set("totalParcelamentosHeader", parcAtivos.length + " ativo(s)");
    set("totalFinanciamentosHeader", finAtivos.length + " ativo(s)");

    renderizarAcompanhamento("listaParcelamentos", parcAtivos, "Nenhum parcelamento ativo", "parcelada");
    renderizarAcompanhamento("listaFinanciamentos", finAtivos, "Nenhum financiamento ativo", "financiamento");
    renderizarAcompanhamento("listaFinalizados", parcFim.concat(finFim), "Nenhum item finalizado");
}

function renderizarAcompanhamento(elementId, lista, vazioMsg, aba) {
    const el = document.getElementById(elementId);
    if (!el) return;
    if (lista.length === 0) {
        const botao = aba ? '<button type="button" class="btn btn-ghost" onclick="abrirNovoLancamento(\'' + aba + '\')">' + ic("plus") + ' Adicionar</button>' : "";
        el.innerHTML = vazioHTML("inbox", vazioMsg, "", botao);
        return;
    }
    el.innerHTML = lista.map(gr => {
        const icone = obterIconeCategoria(gr.categoria);
        const gid = esc(gr.grupoId);
        let info = esc(icone) + " " + esc(gr.categoria) + " · " + gr.totalParcelas + "x de " + esc(formatarMoeda(gr.valorParcela));
        if (gr.banco && gr.banco !== "—") info += " · " + esc(gr.banco);
        if (gr.taxa > 0) info += " · " + esc(gr.taxa) + "% a.m.";

        const antecip = gr.parcelasAntecipadas > 0 ? ' <span class="chip chip-pos">' + gr.parcelasAntecipadas + ' antecipada(s)</span>' : "";
        let acoes = "";
        if (!gr.finalizado) {
            acoes = '<div class="acomp-acoes"><button type="button" class="btn btn-success btn-sm" data-acao="anteciparParcelas" data-grupo="' + gid + '">' + ic("check") + ' Antecipar parcelas</button>' +
                (gr.parcelasAntecipadas > 0 ? '<button type="button" class="btn btn-ghost btn-sm" data-acao="removerAntecipacao" data-grupo="' + gid + '">' + ic("undo") + ' Remover antecipações</button>' : "") + '</div>';
        }

        return '<div class="item-acompanhamento' + (gr.finalizado ? " finalizado" : "") + '">' +
            '<div class="acomp-header"><div><div class="acomp-titulo">' + ic(gr.origem === "financiamento" ? "landmark" : "card") + esc(gr.nome) + '</div>' +
            '<div class="acomp-info">' + info + '</div></div>' +
            '<div class="acomp-valor"><div class="acomp-valor-principal">' + esc(formatarMoeda(gr.valorTotalOriginal)) + '</div>' +
            '<div class="acomp-valor-falta">Falta: ' + esc(formatarMoeda(gr.falta)) + '</div></div></div>' +
            '<div class="acomp-progresso-info"><span>Pago: ' + gr.pagasTotal + '/' + gr.totalParcelas + antecip + '</span><span>' + gr.percentual.toFixed(0) + '%</span></div>' +
            '<div class="acomp-barra" role="progressbar" aria-valuenow="' + Math.round(gr.percentual) + '" aria-valuemin="0" aria-valuemax="100"><div class="acomp-barra-preenchida" style="width:' + gr.percentual + '%"></div></div>' +
            '<div class="acomp-detalhes"><span>Início: <strong>' + esc(gr.primeiraParcela ? formatarMesCurto(gr.primeiraParcela) : "—") + '</strong></span>' +
            '<span>Término: <strong>' + esc(formatarMesCurto(gr.ultimaParcela)) + '</strong></span>' +
            (!gr.finalizado && gr.proximaParcela ? '<span>Próxima: <strong>' + esc(formatarMesCurto(gr.proximaParcela)) + '</strong></span>' : "") +
            '<span>Pago: <strong>' + esc(formatarMoeda(gr.pago)) + '</strong></span></div>' + acoes + '</div>';
    }).join("");
}

function toggleFinalizados() {
    const el = document.getElementById("listaFinalizados");
    const txt = document.getElementById("textoToggleFinalizados");
    if (!el) return;
    el.hidden = !el.hidden;
    if (txt) txt.textContent = el.hidden ? "Ver itens finalizados" : "Esconder finalizados";
}

async function anteciparParcelas(grupoId) {
    const parcelas = gastos.filter(g => g.grupoId === grupoId);
    if (parcelas.length === 0) { toast("Grupo não encontrado.", { tipo: "erro" }); return; }
    const total = parcelas[0].totalParcelas || parcelas.length;
    const atual = antecipacoes[grupoId] ? antecipacoes[grupoId].parcelas : 0;
    const max = total - atual;
    if (max <= 0) { toast("Todas as parcelas já foram antecipadas.", { tipo: "info" }); return; }

    const r = await formulario({
        titulo: "Antecipar parcelas",
        largura: 420,
        okTexto: "Registrar",
        dica: "<strong>" + esc(parcelas[0].nome.replace(/\s*\(\d+\/\d+\)$/, "")) + "</strong><br>Parcela de " + esc(formatarMoeda(parcelas[0].valor)) +
            " · " + total + " no total · " + atual + " já antecipada(s)",
        campos: [{ nome: "qtd", tipo: "number", rotulo: "Quantas parcelas antecipar? (máx. " + max + ")", valor: 1, min: 1, max: max, step: "1", cheio: true, autofocus: true }],
        validar: v => {
            const q = Number(v.qtd);
            return (!Number.isInteger(q) || q < 1 || q > max) ? "Digite um número inteiro de 1 a " + max + "." : null;
        }
    });
    if (!r) return;
    const qtd = Number(r.qtd);
    comDesfazer(qtd + " parcela(s) antecipada(s)", () => {
        if (!antecipacoes[grupoId]) antecipacoes[grupoId] = { parcelas: 0, historico: [] };
        antecipacoes[grupoId].parcelas += qtd;
        antecipacoes[grupoId].historico.push({ data: new Date().toISOString(), parcelas: qtd });
    });
}

async function removerAntecipacao(grupoId) {
    const atual = antecipacoes[grupoId] ? antecipacoes[grupoId].parcelas : 0;
    if (atual === 0) { toast("Não há antecipações neste item.", { tipo: "info" }); return; }
    const ok = await confirmar({ titulo: "Remover antecipações", mensagem: "Remover todas as <strong>" + atual + "</strong> antecipação(ões) deste item?", confirmarTexto: "Remover", perigo: true });
    if (!ok) return;
    comDesfazer("Antecipações removidas", () => { delete antecipacoes[grupoId]; });
}

acao("anteciparParcelas", d => anteciparParcelas(d.grupo));
acao("removerAntecipacao", d => removerAntecipacao(d.grupo));

// ========================================
// REEMBOLSOS
// ========================================

function adicionarReembolso() {
    const nome = document.getElementById("reembolsoNome").value.trim();
    const desc = document.getElementById("reembolsoDescricao").value.trim();
    const valor = Number(document.getElementById("reembolsoValor").value);
    const data = document.getElementById("reembolsoData").value;
    const previsao = document.getElementById("reembolsoPrevisao").value;

    if (!nome || !(valor > 0)) { toast("Preencha o nome e um valor maior que zero.", { tipo: "erro" }); return; }

    comDesfazer("Reembolso cadastrado", () => {
        reembolsos.push({ id: novoId(), nome, descricao: desc || "Sem descrição", valor, data: data || null, previsao: previsao || null, status: "pendente", dataRecebimento: null });
    });
    limparCampos(["reembolsoNome", "reembolsoDescricao", "reembolsoValor", "reembolsoData", "reembolsoPrevisao"]);
}

function marcarRecebido(id) {
    const r = reembolsos.find(x => String(x.id) === String(id));
    if (!r) return;
    comDesfazer("Reembolso de " + r.nome + " recebido", () => { r.status = "recebido"; r.dataRecebimento = hojeISO(); });
}

function reverterRecebido(id) {
    const r = reembolsos.find(x => String(x.id) === String(id));
    if (!r) return;
    comDesfazer("Reembolso voltou para pendente", () => { r.status = "pendente"; r.dataRecebimento = null; });
}

function excluirReembolso(id) {
    comDesfazer("Reembolso excluído", () => { reembolsos = reembolsos.filter(x => String(x.id) !== String(id)); });
}

async function editarReembolso(id) {
    const r = reembolsos.find(x => String(x.id) === String(id));
    if (!r) return;
    const novo = await formulario({
        titulo: "Editar reembolso",
        campos: [
            { nome: "nome", tipo: "text", rotulo: "Pessoa", valor: r.nome, autofocus: true },
            { nome: "valor", tipo: "number", rotulo: "Valor", valor: r.valor, step: "0.01", min: 0 },
            { nome: "descricao", tipo: "text", rotulo: "Descrição", valor: r.descricao, cheio: true },
            { nome: "data", tipo: "date", rotulo: "Data do empréstimo", valor: r.data || "" },
            { nome: "previsao", tipo: "date", rotulo: "Previsão de pagamento", valor: r.previsao || "" }
        ],
        validar: v => !v.nome.trim() ? "Informe o nome." : (!(Number(v.valor) > 0) ? "Informe um valor maior que zero." : null)
    });
    if (!novo) return;
    comDesfazer("Reembolso atualizado", () => {
        r.nome = novo.nome.trim(); r.valor = Number(novo.valor); r.descricao = novo.descricao.trim() || "Sem descrição";
        r.data = novo.data || null; r.previsao = novo.previsao || null;
    });
}

acao("marcarRecebido", d => marcarRecebido(d.id));
acao("reverterRecebido", d => reverterRecebido(d.id));
acao("excluirReembolso", d => excluirReembolso(d.id));
acao("editarReembolso", d => editarReembolso(d.id));

function reembolsoVencido(r) { return r.status === "pendente" && r.previsao && r.previsao < hojeISO(); }

function totalReembolsosPendentes() {
    return reembolsos.reduce((t, r) => t + (r.status === "pendente" ? Number(r.valor) || 0 : 0), 0);
}

function atualizarListaReembolsos() {
    const lista = document.getElementById("listaReembolsos");
    let pendente = 0, recebido = 0;
    const pessoas = {};
    reembolsos.forEach(r => {
        if (r.status === "pendente") pendente += Number(r.valor) || 0; else recebido += Number(r.valor) || 0;
        pessoas[r.nome] = true;
    });
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set("resumoReembolsoPendente", formatarMoeda(pendente));
    set("resumoReembolsoRecebido", formatarMoeda(recebido));
    set("resumoReembolsoTotal", formatarMoeda(pendente + recebido));
    set("resumoReembolsoPessoas", Object.keys(pessoas).length);
    set("totalReembolsosHeader", reembolsos.length + " reembolso(s)");
    if (!lista) return;

    if (reembolsos.length === 0) {
        lista.innerHTML = vazioHTML("users", "Nenhum reembolso cadastrado", "Registre aqui o que você emprestou no cartão para amigos e família.");
        return;
    }

    const ordenados = reembolsos.slice().sort((a, b) => a.status !== b.status ? (a.status === "pendente" ? -1 : 1) : Number(b.id) - Number(a.id));
    lista.innerHTML = ordenados.map(r => {
        const id = esc(r.id);
        let chip = "";
        if (reembolsoVencido(r)) chip = ' <span class="chip chip-neg">' + ic("alert") + ' Vencido</span>';
        else if (r.status === "recebido") chip = ' <span class="chip chip-pos">' + ic("check") + ' Recebido</span>';

        const btnEditar = '<button type="button" class="btn-icon" data-acao="editarReembolso" data-id="' + id + '" aria-label="Editar reembolso">' + ic("pencil") + '</button>';
        const btnExcluir = '<button type="button" class="btn-icon perigo" data-acao="excluirReembolso" data-id="' + id + '" aria-label="Excluir reembolso">' + ic("trash") + '</button>';
        const acoes = r.status === "pendente"
            ? '<button type="button" class="btn btn-success btn-sm" data-acao="marcarRecebido" data-id="' + id + '">' + ic("check") + ' Recebi</button>' + btnEditar + btnExcluir
            : '<button type="button" class="btn btn-ghost btn-sm" data-acao="reverterRecebido" data-id="' + id + '">' + ic("undo") + ' Reverter</button>' + btnEditar + btnExcluir;

        let datas = "";
        if (r.data) datas += '<span>Emprestado: <strong>' + esc(formatarData(r.data)) + '</strong></span>';
        if (r.previsao && r.status === "pendente") datas += '<span>Previsão: <strong>' + esc(formatarData(r.previsao)) + '</strong></span>';
        if (r.dataRecebimento) datas += '<span>Recebido: <strong>' + esc(formatarData(r.dataRecebimento)) + '</strong></span>';

        return '<div class="reembolso-item ' + esc(r.status) + '"><div class="reembolso-info">' +
            '<div class="reembolso-pessoa">' + ic("user") + esc(r.nome) + chip + '</div>' +
            '<div class="reembolso-descricao">' + esc(r.descricao) + '</div><div class="reembolso-datas">' + datas + '</div></div>' +
            '<div class="reembolso-valor-area"><div class="reembolso-valor">' + esc(formatarMoeda(r.valor)) + '</div><div class="reembolso-acoes">' + acoes + '</div></div></div>';
    }).join("");
}
