// ========================================
// RENDA (fixa e extra)
// ========================================

function limparCampos(ids) { ids.forEach(id => { const el = document.getElementById(id); if (el) el.value = ""; }); }

async function salvarRendaFixa() {
    const valor = Number(document.getElementById("inputRendaFixaValor").value);
    const mes = document.getElementById("inputRendaFixaMes").value;

    if (!(valor > 0) || !mesValido(mes)) { toast("Digite o valor e o mês em que a renda passa a valer.", { tipo: "erro" }); return; }

    const existente = rendasFixas.find(r => r.mesInicio === mes);
    if (existente) {
        const ok = await confirmar({
            titulo: "Substituir renda?",
            mensagem: "Já existe uma renda fixa a partir de <strong>" + esc(formatarMes(mes)) + "</strong> (" + esc(formatarMoeda(existente.valor)) + "). Deseja substituir por <strong>" + esc(formatarMoeda(valor)) + "</strong>?",
            confirmarTexto: "Substituir"
        });
        if (!ok) return;
        comDesfazer("Renda atualizada", () => { existente.valor = valor; });
    } else {
        comDesfazer("Renda fixa adicionada", () => {
            rendasFixas.push({ id: novoId(), valor: valor, mesInicio: mes });
            rendasFixas.sort((a, b) => a.mesInicio.localeCompare(b.mesInicio));
        });
    }
    limparCampos(["inputRendaFixaValor", "inputRendaFixaMes"]);
    atualizarCampoMes();
}

async function editarRendaFixa(id) {
    const r = rendasFixas.find(x => String(x.id) === String(id));
    if (!r) return;
    const novo = await formulario({
        titulo: "Editar renda fixa",
        campos: [
            { nome: "valor", tipo: "number", rotulo: "Valor", valor: r.valor, step: "0.01", min: 0, autofocus: true },
            { nome: "mes", tipo: "month", rotulo: "Vale a partir de", valor: r.mesInicio }
        ],
        validar: v => !(Number(v.valor) > 0) ? "Digite um valor válido." : (!mesValido(v.mes) ? "Escolha um mês válido." : null)
    });
    if (!novo) return;
    comDesfazer("Renda atualizada", () => {
        r.valor = Number(novo.valor);
        r.mesInicio = novo.mes;
        rendasFixas.sort((a, b) => a.mesInicio.localeCompare(b.mesInicio));
    });
}

async function excluirRendaFixa(id) {
    const r = rendasFixas.find(x => String(x.id) === String(id));
    if (!r) return;
    if (rendasFixas.length === 1) {
        const ok = await confirmar({
            titulo: "Apagar a única renda fixa?",
            mensagem: "Sem renda fixa cadastrada, o sistema ficará sem renda em todos os meses.",
            confirmarTexto: "Apagar", perigo: true
        });
        if (!ok) return;
    }
    comDesfazer("Renda fixa removida", () => { rendasFixas = rendasFixas.filter(x => String(x.id) !== String(id)); });
}

function atualizarListaRendaFixa() {
    const lista = document.getElementById("listaRendaFixa");
    if (!lista) return;
    if (rendasFixas.length === 0) {
        lista.innerHTML = vazioHTML("banknote", "Nenhuma renda fixa cadastrada", "Preencha o valor e o mês acima para começar.");
        return;
    }
    const ordenadas = rendasFixas.slice().sort((a, b) => b.mesInicio.localeCompare(a.mesInicio));
    const vigente = obterMesAtual();
    const idVigente = (ordenadas.find(r => r.mesInicio <= vigente) || {}).id;

    lista.innerHTML = ordenadas.map(r =>
        '<div class="renda-item"><div class="renda-item-info">' +
        '<div class="renda-item-valor">' + esc(formatarMoeda(r.valor)) + (r.id === idVigente ? ' <span class="chip chip-pos">Atual</span>' : "") + '</div>' +
        '<div class="renda-item-mes">A partir de ' + esc(formatarMes(r.mesInicio)) + '</div></div>' +
        '<div class="renda-item-acoes">' +
        '<button type="button" class="btn-icon" data-acao="editarRendaFixa" data-id="' + esc(r.id) + '" aria-label="Editar renda">' + ic("pencil") + '</button>' +
        '<button type="button" class="btn-icon perigo" data-acao="excluirRendaFixa" data-id="' + esc(r.id) + '" aria-label="Excluir renda">' + ic("trash") + '</button>' +
        '</div></div>').join("");
}

acao("editarRendaFixa", d => editarRendaFixa(d.id));
acao("excluirRendaFixa", d => excluirRendaFixa(d.id));

// ---------- Renda extra ----------

function salvarRendaExtra() {
    const desc = document.getElementById("inputRendaExtraDescricao").value.trim();
    const valor = Number(document.getElementById("inputRendaExtraValor").value);
    const mes = document.getElementById("inputRendaExtraMes").value;

    if (!desc || !(valor > 0) || !mesValido(mes)) { toast("Preencha descrição, valor e mês.", { tipo: "erro" }); return; }

    comDesfazer("Renda extra adicionada", () => { rendasExtras.push({ id: novoId(), descricao: desc, valor: valor, mes: mes }); });
    limparCampos(["inputRendaExtraDescricao", "inputRendaExtraValor", "inputRendaExtraMes"]);
    atualizarCampoMes();
}

async function editarRendaExtra(id) {
    const r = rendasExtras.find(x => String(x.id) === String(id));
    if (!r) return;
    const novo = await formulario({
        titulo: "Editar renda extra",
        campos: [
            { nome: "descricao", tipo: "text", rotulo: "Descrição", valor: r.descricao, cheio: true, autofocus: true },
            { nome: "valor", tipo: "number", rotulo: "Valor", valor: r.valor, step: "0.01", min: 0 },
            { nome: "mes", tipo: "month", rotulo: "Mês", valor: r.mes }
        ],
        validar: v => !v.descricao.trim() ? "Informe a descrição." : (!(Number(v.valor) > 0) ? "Digite um valor válido." : (!mesValido(v.mes) ? "Escolha um mês válido." : null))
    });
    if (!novo) return;
    comDesfazer("Renda extra atualizada", () => { r.descricao = novo.descricao.trim(); r.valor = Number(novo.valor); r.mes = novo.mes; });
}

function excluirRendaExtra(id) {
    comDesfazer("Renda extra removida", () => { rendasExtras = rendasExtras.filter(x => String(x.id) !== String(id)); });
}

function atualizarListaRendaExtra() {
    const lista = document.getElementById("listaRendaExtra");
    if (!lista) return;
    if (rendasExtras.length === 0) {
        lista.innerHTML = vazioHTML("inbox", "Nenhuma renda extra cadastrada", "Freelances, vendas e bicos entram aqui.");
        return;
    }
    const ordenadas = rendasExtras.slice().sort((a, b) => b.mes.localeCompare(a.mes));
    lista.innerHTML = ordenadas.map(r =>
        '<div class="renda-item extra"><div class="renda-item-info">' +
        '<div class="renda-item-valor">' + esc(formatarMoeda(r.valor)) + '</div>' +
        '<div class="renda-item-descricao">' + esc(r.descricao) + '</div>' +
        '<div class="renda-item-mes">' + esc(formatarMes(r.mes)) + '</div></div>' +
        '<div class="renda-item-acoes">' +
        '<button type="button" class="btn-icon" data-acao="editarRendaExtra" data-id="' + esc(r.id) + '" aria-label="Editar renda extra">' + ic("pencil") + '</button>' +
        '<button type="button" class="btn-icon perigo" data-acao="excluirRendaExtra" data-id="' + esc(r.id) + '" aria-label="Excluir renda extra">' + ic("trash") + '</button>' +
        '</div></div>').join("");
}

acao("editarRendaExtra", d => editarRendaExtra(d.id));
acao("excluirRendaExtra", d => excluirRendaExtra(d.id));

function atualizarCampoMes() {
    const r = document.getElementById("inputRendaFixaMes");
    if (r && r.value === "") r.value = mesSelecionado;
    const re = document.getElementById("inputRendaExtraMes");
    if (re && re.value === "") re.value = mesSelecionado;
}
