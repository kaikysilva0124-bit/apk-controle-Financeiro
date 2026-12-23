// ========================================
// BACKUP, CSV, PDF E LIMPEZA
// ========================================

function baixarArquivo(conteudo, nome, tipo) {
    if (window.AndroidFileBridge && typeof window.AndroidFileBridge.saveBase64File === "function") {
        try {
            const base64 = btoa(unescape(encodeURIComponent(conteudo)));
            const resultado = window.AndroidFileBridge.saveBase64File(nome, tipo, base64);
            if (resultado === "OK") return true;
            toast("Não foi possível salvar o arquivo no dispositivo.", { tipo: "erro", duracao: 7000 });
            return false;
        } catch (e) {
            toast("Não foi possível salvar o arquivo no dispositivo.", { tipo: "erro", duracao: 7000 });
            return false;
        }
    }
    const blob = new Blob([conteudo], { type: tipo });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = nome;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
}

// ---------- Backup ----------

function fazerBackup() {
    const backup = {
        aplicativo: "Controle Financeiro",
        versao: "4.0",
        dataBackup: new Date().toISOString(),
        dados: { rendasFixas, rendasExtras, gastos, reembolsos, antecipacoes, orcamentos, margemSeguranca, metaEconomia, temaEscuro, nomeUsuario, categorias, mesSelecionado }
    };
    const nome = "backup-financeiro-" + hojeISO() + ".json";
    if (!baixarArquivo(JSON.stringify(backup, null, 2), nome, "application/json")) return;
    ultimoBackup = hojeISO();
    lembreteAdiadoAte = "";
    salvarDados();
    atualizarInfoBackup();
    atualizarLembreteBackup();
    toast("Backup baixado: " + nome);
}

function atualizarInfoBackup() {
    const info = document.getElementById("infoBackup");
    if (!info) return;
    const resumo = gastos.length + " gastos · " + reembolsos.length + " reembolsos · " + rendasFixas.length + " rendas fixas";
    info.innerHTML = (ultimoBackup ? "<strong>Último backup:</strong> " + esc(formatarData(ultimoBackup.slice(0, 10))) + "<br>" : "<strong>Você ainda não fez backup neste navegador.</strong><br>") + "Dados atuais: " + esc(resumo);
}

function abrirRestore() { document.getElementById("arquivoBackup").click(); }

async function restaurarBackup(event) {
    const arquivo = event.target.files[0];
    event.target.value = "";
    if (!arquivo) return;

    let b;
    try { b = JSON.parse(await arquivo.text()); }
    catch (e) { toast("Arquivo inválido: não consegui ler o JSON.", { tipo: "erro" }); return; }
    const d = b && b.dados;
    const colecoes = ["rendasFixas", "rendasExtras", "gastos", "reembolsos", "categorias"];
    const mapas = ["antecipacoes", "orcamentos"];
    const escalares = ["margemSeguranca", "metaEconomia", "temaEscuro", "nomeUsuario", "mesSelecionado"];
    const reconhecidas = [...colecoes, ...mapas, ...escalares];
    const temColecaoDeRegistros = ["rendasFixas", "rendasExtras", "gastos", "reembolsos"].some(k => Array.isArray(d && d[k]));
    if (!d || typeof d !== "object" || Array.isArray(d) || !temColecaoDeRegistros || !reconhecidas.some(k => Object.prototype.hasOwnProperty.call(d, k))) {
        toast("Este arquivo não parece um backup válido do Controle Financeiro.", { tipo: "erro" }); return;
    }
    if (colecoes.some(k => Object.prototype.hasOwnProperty.call(d, k) && !Array.isArray(d[k])) ||
        mapas.some(k => Object.prototype.hasOwnProperty.call(d, k) && (!d[k] || typeof d[k] !== "object" || Array.isArray(d[k])))) {
        toast("O backup contém dados em formato inválido. Nenhum dado foi alterado.", { tipo: "erro", duracao: 8000 }); return;
    }
    const quantidade = (Array.isArray(d.gastos) ? d.gastos.length : 0) +
        (Array.isArray(d.rendasFixas) ? d.rendasFixas.length : 0) +
        (Array.isArray(d.rendasExtras) ? d.rendasExtras.length : 0) +
        (Array.isArray(d.reembolsos) ? d.reembolsos.length : 0);

    const ok = await confirmar({
        titulo: "Restaurar backup",
        mensagem: "Isso vai <strong>substituir todos os dados atuais</strong> pelos do arquivo" + (b.dataBackup ? " (feito em " + esc(new Date(b.dataBackup).toLocaleDateString("pt-BR")) + ")" : "") + ". O arquivo contém " + quantidade + " registro(s) de renda, gasto ou reembolso. Você poderá desfazer logo em seguida.",
        confirmarTexto: "Restaurar", perigo: true
    });
    if (!ok) return;

    const d = b.dados;
    comDesfazer("Backup restaurado", () => {
        rendasFixas = garantirArray(d.rendasFixas);
        rendasExtras = garantirArray(d.rendasExtras);
        gastos = garantirArray(d.gastos);
        reembolsos = garantirArray(d.reembolsos);
        antecipacoes = d.antecipacoes && typeof d.antecipacoes === "object" ? d.antecipacoes : {};
        orcamentos = d.orcamentos && typeof d.orcamentos === "object" ? d.orcamentos : {};
        margemSeguranca = Number.isFinite(Number(d.margemSeguranca)) ? Number(d.margemSeguranca) : 0;
        metaEconomia = Number.isFinite(Number(d.metaEconomia)) ? Number(d.metaEconomia) : 0;
        temaEscuro = d.temaEscuro === undefined ? true : d.temaEscuro === true || d.temaEscuro === "true";
        nomeUsuario = typeof d.nomeUsuario === "string" ? d.nomeUsuario : "";
        categorias = Array.isArray(d.categorias) && d.categorias.length ? d.categorias : CATEGORIAS_PADRAO.map(c => ({ ...c }));
        if (mesValido(d.mesSelecionado)) mesSelecionado = d.mesSelecionado;
        normalizarGastos();
        normalizarOutros();
        migrarGruposAntigos();
        aplicarTema();
        atualizarNomeUsuario();
    }, { duracao: 9000 });
}

// ---------- CSV: exportar ----------

function celulaCSV(v) {
    const s = String(v === null || v === undefined ? "" : v);
    return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function exportarCSV(escopo) {
    const lista = (escopo === "mes" ? gastosDoMes(mesSelecionado) : gastos.slice()).sort((a, b) => a.mes.localeCompare(b.mes) || (a.dia || 0) - (b.dia || 0));
    if (lista.length === 0) { toast("Não há gastos para exportar.", { tipo: "info" }); return; }
    const linhas = [["mes", "dia", "nome", "valor", "tipo", "categoria", "pago"].join(";")];
    lista.forEach(g => linhas.push([g.mes, g.dia || "", g.nome, String(g.valor).replace(".", ","), g.tipo, g.categoria, g.pago ? "sim" : "nao"].map(celulaCSV).join(";")));
    const nome = escopo === "mes" ? "gastos-" + mesSelecionado + ".csv" : "gastos-todos.csv";
    baixarArquivo("﻿" + linhas.join("\r\n"), nome, "text/csv;charset=utf-8");
    toast(lista.length + " gasto(s) exportado(s)");
}

// ---------- CSV: importar ----------

function parseCSV(texto) {
    texto = texto.replace(/^﻿/, "");
    const primeira = texto.split(/\r?\n/)[0] || "";
    const delim = [";", ",", "\t"].map(d => [d, primeira.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
    const linhas = [];
    let campo = "", linha = [], aspas = false;
    const fecharLinha = () => { linha.push(campo); campo = ""; if (linha.some(c => c.trim() !== "")) linhas.push(linha); linha = []; };
    for (let i = 0; i < texto.length; i++) {
        const ch = texto[i];
        if (aspas) {
            if (ch === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else aspas = false; }
            else campo += ch;
        } else if (ch === '"') aspas = true;
        else if (ch === delim) { linha.push(campo); campo = ""; }
        else if (ch === "\n" || ch === "\r") { if (ch === "\r" && texto[i + 1] === "\n") i++; fecharLinha(); }
        else campo += ch;
    }
    if (campo !== "" || linha.length) fecharLinha();
    return linhas;
}

function parseValorBR(s) {
    s = String(s || "").trim();
    if (!s) return NaN;
    const negativo = /^-|-$|^\(.*\)$/.test(s.replace(/[R$\s]/g, ""));
    s = s.replace(/[R$\s()+-]/g, "");
    if (s.indexOf(",") !== -1 && s.indexOf(".") !== -1) {
        s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
    } else if (s.indexOf(",") !== -1) s = s.replace(",", ".");
    const n = Number(s);
    return isFinite(n) && s !== "" ? (negativo ? -n : n) : NaN;
}

function parseDataCSV(s) {
    s = String(s || "").trim();
    let m;
    if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return { mes: m[1] + "-" + m[2], dia: Number(m[3]), completa: true };
    if ((m = s.match(/^(\d{4})-(\d{2})$/))) return { mes: s, dia: null, completa: false };
    if ((m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/))) {
        const ano = m[3].length === 2 ? "20" + m[3] : m[3];
        return { mes: ano + "-" + pad2(m[2]), dia: Number(m[1]), completa: true };
    }
    if ((m = s.match(/^(\d{1,2})[\/.-](\d{4})$/))) return { mes: m[2] + "-" + pad2(m[1]), dia: null, completa: false };
    return null;
}

const SINONIMOS_CSV = {
    data: ["data", "date", "mes", "competencia", "vencimento"],
    nome: ["nome", "descricao", "historico", "lancamento", "description", "estabelecimento", "titulo"],
    valor: ["valor", "amount", "value", "quantia"],
    tipo: ["tipo", "type"],
    categoria: ["categoria", "category"],
    pago: ["pago", "paid", "situacao", "status"],
    dia: ["dia"]
};

async function importarCSV(event) {
    const arquivo = event.target.files[0];
    event.target.value = "";
    if (!arquivo) return;

    let linhas;
    try { linhas = parseCSV(await arquivo.text()); } catch (e) { toast("Não consegui ler o arquivo.", { tipo: "erro" }); return; }
    if (linhas.length < 2) { toast("O arquivo está vazio ou só tem o cabeçalho.", { tipo: "erro" }); return; }

    const cab = linhas[0].map(c => semAcento(c).trim());
    const col = {};
    Object.keys(SINONIMOS_CSV).forEach(k => {
        const i = cab.findIndex(c => SINONIMOS_CSV[k].some(s => c === s || c.startsWith(s)));
        if (i >= 0) col[k] = i;
    });
    if (col.nome === undefined || col.valor === undefined) {
        toast("Não achei as colunas de descrição e valor no cabeçalho do arquivo.", { tipo: "erro", duracao: 7000 });
        return;
    }

    const registros = linhas.slice(1).map(l => ({
        valor: parseValorBR(l[col.valor]), nome: String(l[col.nome] || "").trim(),
        data: col.data !== undefined ? parseDataCSV(l[col.data]) : { mes: mesSelecionado, dia: null, completa: false },
        tipo: col.tipo !== undefined ? String(l[col.tipo] || "").trim() : "",
        categoria: col.categoria !== undefined ? String(l[col.categoria] || "").trim() : "",
        pago: col.pago !== undefined ? semAcento(l[col.pago] || "").trim() : "",
        dia: col.dia !== undefined ? Number(l[col.dia]) || null : null
    }));

    const temNegativo = registros.some(r => r.valor < 0);
    const hoje = hojeISO(), mesAtual = obterMesAtual();
    const existentes = new Set(gastos.map(g => g.mes + "|" + semAcento(g.nome) + "|" + g.valor.toFixed(2)));
    const novos = [];
    let invalidos = 0, entradas = 0, duplicados = 0;

    registros.forEach(r => {
        if (isNaN(r.valor) || r.valor === 0 || !r.nome || !r.data || !mesValido(r.data.mes)) { invalidos++; return; }
        if (temNegativo && r.valor > 0) { entradas++; return; }
        const valor = Math.abs(r.valor);
        const chave = r.data.mes + "|" + semAcento(r.nome) + "|" + valor.toFixed(2);
        if (existentes.has(chave)) { duplicados++; return; }
        const cat = categorias.some(c => c.nome === r.categoria) ? r.categoria : categorizarAutomatico(r.nome);
        const tipo = TIPOS_GASTO.includes(r.tipo) ? r.tipo : "Variável";
        const diaVal = r.dia || r.data.dia;
        let pago;
        if (r.pago) pago = ["sim", "s", "true", "1", "pago", "paga", "yes"].includes(r.pago);
        else pago = r.data.completa ? (r.data.mes + "-" + pad2(r.data.dia)) <= hoje : r.data.mes < mesAtual;
        novos.push(novoGasto({ nome: r.nome, valor, tipo, categoria: cat, mes: r.data.mes, origem: "importado", dia: diaVal && diaVal <= 31 ? diaVal : null, pago }));
    });

    if (novos.length === 0) {
        toast("Nada para importar: " + invalidos + " linha(s) inválida(s), " + entradas + " entrada(s) ignorada(s), " + duplicados + " já existente(s).", { tipo: "info", duracao: 7000 });
        return;
    }

    const meses = novos.map(g => g.mes).sort();
    const total = novos.reduce((t, g) => t + g.valor, 0);
    const amostra = novos.slice(0, 5).map(g => '<li>' + esc(formatarDataCurta(g.mes + "-" + pad2(g.dia || 1))) + ' · ' + esc(g.nome) + ' · ' + esc(formatarMoeda(g.valor)) + ' · ' + esc(g.categoria) + '</li>').join("");
    const ok = await confirmar({
        titulo: "Importar lançamentos",
        mensagem: '<div class="import-resumo"><div><span>Gastos</span><strong>' + novos.length + '</strong></div><div><span>Total</span><strong>' + esc(formatarMoeda(total)) + '</strong></div><div><span>Período</span><strong>' + esc(formatarMesCurto(meses[0])) + (meses[0] !== meses[meses.length - 1] ? " – " + esc(formatarMesCurto(meses[meses.length - 1])) : "") + '</strong></div></div>' +
            '<ul style="padding-left:18px;margin-bottom:10px">' + amostra + (novos.length > 5 ? '<li>… e mais ' + (novos.length - 5) + '</li>' : "") + '</ul>' +
            '<p class="dica-form" style="margin:0">' + (entradas ? entradas + ' entrada(s) ignorada(s) · ' : "") + (duplicados ? duplicados + ' já existente(s) ignorado(s) · ' : "") + (invalidos ? invalidos + ' linha(s) inválida(s) · ' : "") + 'categorias sugeridas automaticamente.</p>',
        confirmarTexto: "Importar " + novos.length
    });
    if (!ok) return;

    comDesfazer(novos.length + " gasto(s) importado(s)", () => { novos.forEach(g => gastos.push(g)); }, { duracao: 9000 });
}

// ---------- Limpar ----------

async function limparTudo() {
    const r = await formulario({
        titulo: "Apagar todos os dados",
        largura: 440,
        okTexto: "Apagar tudo",
        dica: "Isso remove <strong>todos</strong> os gastos, rendas, reembolsos e configurações deste navegador e não pode ser desfeito. Baixe um backup antes se tiver dúvida.<br><br>Para confirmar, digite <strong>APAGAR</strong>:",
        campos: [{ nome: "texto", tipo: "text", rotulo: "Confirmação", cheio: true, autofocus: true }],
        validar: v => v.texto.trim().toUpperCase() === "APAGAR" ? null : "Digite APAGAR para confirmar."
    });
    if (!r) return;
    localStorage.clear();
    location.reload();
}

// ---------- PDF ----------

function gerarPDF() {
    if (!window.jspdf || !window.jspdf.jsPDF) { toast("A biblioteca de PDF não carregou. Verifique a internet e recarregue.", { tipo: "erro", duracao: 7000 }); return; }

    const doc = new window.jspdf.jsPDF();
    const rendaTotal = obterRendaMes(mesSelecionado);
    const doMes = gastosDoMes(mesSelecionado).sort((a, b) => b.valor - a.valor);
    const totalGastos = doMes.reduce((t, g) => t + g.valor, 0);
    const sobra = rendaTotal - totalGastos;

    doc.setFillColor(30, 41, 59); doc.rect(0, 0, 210, 28, "F");
    doc.setTextColor(255, 255, 255); doc.setFontSize(16); doc.setFont("helvetica", "bold");
    doc.text("RELATORIO FINANCEIRO MENSAL", 15, 13);
    doc.setFontSize(9); doc.setFont("helvetica", "normal"); doc.setTextColor(148, 163, 184);
    doc.text(nomeUsuario || "Usuario", 195, 10, { align: "right" });
    doc.text(formatarMes(mesSelecionado), 195, 15, { align: "right" });
    doc.text("Emitido em " + new Date().toLocaleDateString("pt-BR"), 195, 20, { align: "right" });

    function titulo(texto, y) {
        doc.setTextColor(15, 23, 42); doc.setFontSize(12); doc.setFont("helvetica", "bold");
        doc.text(texto, 15, y);
        doc.setDrawColor(30, 41, 59); doc.setLineWidth(0.8); doc.line(15, y + 3, 195, y + 3);
        return y + 8;
    }

    let y = titulo("RESUMO EXECUTIVO", 40) + 2;
    const cards = [["RENDA", formatarMoeda(rendaTotal), [15, 23, 42]], ["GASTOS", formatarMoeda(totalGastos), [15, 23, 42]], ["SOBRA", formatarMoeda(sobra), [15, 23, 42]],
        ["SITUACAO", sobra > 0 ? "POSITIVO" : (sobra === 0 ? "ZERADO" : "NEGATIVO"), sobra > 0 ? [5, 150, 105] : (sobra === 0 ? [217, 119, 6] : [220, 38, 38])]];
    doc.setDrawColor(226, 232, 240); doc.setLineWidth(0.3); doc.rect(15, y, 180, 20);
    cards.forEach((c, i) => {
        const x = 18 + i * 45;
        if (i > 0) doc.line(x - 3, y, x - 3, y + 20);
        doc.setTextColor(100, 116, 139); doc.setFontSize(7); doc.setFont("helvetica", "bold"); doc.text(c[0], x, y + 6);
        doc.setTextColor(c[2][0], c[2][1], c[2][2]); doc.setFontSize(12); doc.text(c[1], x, y + 15);
    });
    y += 32;

    y = titulo("DISTRIBUICAO POR CATEGORIA", y) ;
    const totais = totalPorCategoria(mesSelecionado);
    const dadosCat = Object.keys(totais).sort((a, b) => totais[b] - totais[a]).map(c => [c, formatarMoeda(totais[c]), (totalGastos > 0 ? (totais[c] / totalGastos * 100).toFixed(1) : "0.0") + "%"]);
    const estiloCab = { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: "bold", fontSize: 9 };

    if (dadosCat.length === 0) {
        doc.setFontSize(10); doc.setFont("helvetica", "italic"); doc.setTextColor(148, 163, 184);
        doc.text("Nenhum gasto cadastrado.", 15, y + 5); y += 15;
    } else {
        doc.autoTable({ startY: y, head: [["Categoria", "Valor", "% do Total"]], body: dadosCat, theme: "grid", headStyles: estiloCab,
            bodyStyles: { fontSize: 10, textColor: [51, 65, 85] }, alternateRowStyles: { fillColor: [248, 250, 252] },
            columnStyles: { 0: { cellWidth: 100 }, 1: { cellWidth: 50, halign: "right", fontStyle: "bold" }, 2: { cellWidth: 30, halign: "right", fontStyle: "bold" } }, margin: { left: 15, right: 15 } });
        y = doc.lastAutoTable.finalY + 12;
    }

    if (y > 220) { doc.addPage(); y = 20; }
    y = titulo("DETALHAMENTO DE GASTOS", y);
    if (doMes.length > 0) {
        const corpo = doMes.map(g => [g.nome, g.tipo, g.categoria || "Outros", g.pago ? "Pago" : "Pendente", formatarMoeda(g.valor)]);
        const total = { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: "bold", halign: "right" };
        corpo.push([{ content: "TOTAL", colSpan: 4, styles: total }, { content: formatarMoeda(totalGastos), styles: total }]);
        doc.autoTable({ startY: y, head: [["Descricao", "Tipo", "Categoria", "Situacao", "Valor"]], body: corpo, theme: "grid", headStyles: estiloCab,
            bodyStyles: { fontSize: 9, textColor: [51, 65, 85] }, alternateRowStyles: { fillColor: [248, 250, 252] },
            columnStyles: { 0: { cellWidth: 62 }, 1: { cellWidth: 28 }, 2: { cellWidth: 38 }, 3: { cellWidth: 22 }, 4: { cellWidth: 30, halign: "right", fontStyle: "bold" } }, margin: { left: 15, right: 15 } });
    }

    const paginas = doc.internal.getNumberOfPages();
    for (let i = 1; i <= paginas; i++) {
        doc.setPage(i);
        doc.setDrawColor(226, 232, 240); doc.setLineWidth(0.3); doc.line(15, 285, 195, 285);
        doc.setFontSize(7); doc.setTextColor(148, 163, 184);
        doc.text("MEU CONTROLE FINANCEIRO " + new Date().getFullYear(), 15, 290);
        doc.text("PAGINA " + i + " DE " + paginas, 195, 290, { align: "right" });
    }
    doc.save("relatorio-financeiro-" + mesSelecionado + ".pdf");
    toast("Relatório gerado");
}

