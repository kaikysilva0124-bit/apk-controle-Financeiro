// ========================================
// DASHBOARD: KPIs, listas e gráficos
// ========================================

let graficoLinha = null, graficoBarras = null, graficoDonut = null;

function setTexto(id, texto) { const el = document.getElementById(id); if (el) el.textContent = texto; }

function sparklineSVG(valores) {
    if (valores.length < 2) return "";
    const w = 150, h = 48, p = 4;
    const min = Math.min.apply(null, valores), max = Math.max.apply(null, valores);
    const faixa = max - min || 1;
    const pts = valores.map((v, i) => [(i / (valores.length - 1)) * w, h - p - ((v - min) / faixa) * (h - 2 * p)]);
    const linha = pts.map(pt => pt[0].toFixed(1) + "," + pt[1].toFixed(1)).join(" ");
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" role="img" aria-label="Sobra nos últimos meses">' +
        '<polygon points="0,' + h + ' ' + linha + ' ' + w + ',' + h + '" fill="currentColor" opacity="0.12"/>' +
        '<polyline points="' + linha + '" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>';
}

function atualizarKPIs() {
    const rendaFixa = obterRendaFixaVigente(mesSelecionado);
    const rendaExtra = obterRendaExtraMes(mesSelecionado);
    const rendaTotal = rendaFixa + rendaExtra;
    const doMes = gastosDoMes(mesSelecionado);
    const totalGastos = doMes.reduce((t, g) => t + g.valor, 0);
    const sobra = rendaTotal - totalGastos;

    setTexto("kpiRenda", formatarMoeda(rendaTotal));
    setTexto("kpiGastos", formatarMoeda(totalGastos));
    setTexto("kpiSobra", formatarMoeda(sobra));
    setTexto("kpiRendaInfo", rendaExtra > 0 ? "Fixa " + formatarMoeda(rendaFixa) + " + extra " + formatarMoeda(rendaExtra) : (rendaTotal > 0 ? "Renda fixa" : "Sem renda cadastrada"));
    setTexto("kpiGastosInfo", doMes.length + " gasto(s) em " + formatarMesCurto(mesSelecionado));
    setTexto("kpiSobraInfo", rendaTotal > 0 ? ((sobra / rendaTotal) * 100).toFixed(1).replace(".", ",") + "% da renda" + (margemSeguranca > 0 ? " · margem " + formatarMoeda(margemSeguranca) : "") : "Cadastre sua renda para ver a sobra");

    const hero = document.getElementById("kpiHero");
    if (hero) { hero.classList.toggle("pos", sobra > 0); hero.classList.toggle("neg", sobra < 0); }

    const sit = document.getElementById("kpiSituacao");
    if (sit) {
        if (rendaTotal === 0 && totalGastos === 0) sit.innerHTML = '<span class="chip chip-neutro">Sem dados</span>';
        else if (sobra > 0) sit.innerHTML = '<span class="chip chip-pos">' + ic("check-circle") + ' Positivo</span>';
        else if (sobra === 0) sit.innerHTML = '<span class="chip chip-warn">' + ic("alert") + ' Zerado</span>';
        else sit.innerHTML = '<span class="chip chip-neg">' + ic("alert") + ' Negativo</span>';
    }

    const serie = [];
    for (let i = 5; i >= 0; i--) { const m = somarMeses(mesSelecionado, -i); serie.push(obterRendaMes(m) - calcularGastosMes(m)); }
    const spark = document.getElementById("kpiSobraSpark");
    if (spark) spark.innerHTML = serie.some(v => v !== 0) ? sparklineSVG(serie) : "";

    // a pagar
    const pendentes = doMes.filter(g => !g.pago);
    const vencidos = pendentes.filter(g => statusGasto(g).chave === "vencido").length;
    setTexto("kpiAPagar", formatarMoeda(pendentes.reduce((t, g) => t + g.valor, 0)));
    setTexto("kpiAPagarInfo", pendentes.length === 0 ? (doMes.length ? "Tudo pago neste mês" : "Sem gastos no mês") : pendentes.length + " pendente(s)" + (vencidos ? " · " + vencidos + " vencido(s)" : ""));

    // reembolsos
    const pend = reembolsos.filter(r => r.status === "pendente");
    const venc = pend.filter(reembolsoVencido).length;
    setTexto("kpiReembolso", formatarMoeda(totalReembolsosPendentes()));
    setTexto("kpiReembolsoInfo", pend.length === 0 ? "Nada a receber" : new Set(pend.map(r => r.nome)).size + " pessoa(s)" + (venc ? " · " + venc + " vencido(s)" : ""));

    atualizarComparacao();
}

function atualizarComparacao() {
    const mesAnt = obterMesAnterior(mesSelecionado);
    const gastosAtual = calcularGastosMes(mesSelecionado), gastosAnt = calcularGastosMes(mesAnt);
    const sobraAtual = obterRendaMes(mesSelecionado) - gastosAtual, sobraAnt = obterRendaMes(mesAnt) - gastosAnt;

    setTexto("comparacaoSub", "vs " + formatarMesCurto(mesAnt));
    setTexto("comparacaoGastos", formatarMoeda(gastosAtual));
    setTexto("comparacaoSobra", formatarMoeda(sobraAtual));

    function diff(id, atual, ant, maisEhBom) {
        const el = document.getElementById(id);
        if (!el) return;
        if (ant === 0) { el.textContent = "Sem dados anteriores"; el.className = "comparacao-diferenca diff-neutro"; return; }
        const d = atual - ant;
        if (d === 0) { el.textContent = "Sem alteração"; el.className = "comparacao-diferenca diff-neutro"; return; }
        const pct = Math.abs((d / Math.abs(ant)) * 100).toFixed(0);
        el.textContent = (d > 0 ? "▲ " : "▼ ") + formatarMoeda(Math.abs(d)) + " (" + pct + "%)";
        const bom = maisEhBom ? d > 0 : d < 0;
        el.className = "comparacao-diferenca " + (bom ? "diff-positivo" : "diff-negativo");
    }
    diff("comparacaoGastosDiff", gastosAtual, gastosAnt, false);
    diff("comparacaoSobraDiff", sobraAtual, sobraAnt, true);
}

// ========================================
// VENCIMENTOS E ORÇAMENTO
// ========================================

function atualizarVencimentos() {
    const el = document.getElementById("listaVencimentos");
    if (!el) return;
    const hoje = hojeISO();
    const candidatos = gastos.filter(g => {
        if (g.pago) return false;
        const v = vencimentoDe(g);
        return g.mes === mesSelecionado || (v && v < hoje);
    });
    candidatos.sort((a, b) => (vencimentoDe(a) || "9999-99").localeCompare(vencimentoDe(b) || "9999-99") || b.valor - a.valor);

    setTexto("vencimentosSub", candidatos.length ? candidatos.length + " pendente(s)" : "Em dia");

    if (candidatos.length === 0) {
        const temGastos = gastosDoMes(mesSelecionado).length > 0;
        el.innerHTML = vazioHTML("check-circle", temGastos ? "Tudo pago por aqui" : "Nada pendente", temGastos ? "Não há gastos pendentes neste mês." : "Registre gastos com dia de vencimento para ser lembrado.");
        return;
    }
    const mostrar = candidatos.slice(0, 6);
    el.innerHTML = mostrar.map(g => itemGastoHTML(g, true)).join("") +
        (candidatos.length > 6 ? '<p class="contador-lista" style="margin-top:8px">+ ' + (candidatos.length - 6) + ' outros em <a href="#" style="color:var(--azul-claro)" onclick="navegarPara(\'gastos\');return false;">Gastos</a></p>' : "") +
        (gastos.some(g => g.dia) ? "" : '<p class="contador-lista" style="margin-top:8px">Dica: informe o dia de vencimento ao lançar um gasto para ver os prazos aqui.</p>');
}

function atualizarOrcamentoDash() {
    const el = document.getElementById("listaOrcamentoDash");
    if (!el) return;
    const totais = totalPorCategoria(mesSelecionado);
    const comLimite = categorias.filter(c => Number(orcamentos[c.nome]) > 0);

    if (comLimite.length === 0) {
        setTexto("orcamentoSub", "Sem limites");
        el.innerHTML = vazioHTML("target", "Nenhum orçamento definido", "Defina um limite mensal por categoria e acompanhe o uso aqui.",
            '<button type="button" class="btn btn-ghost" onclick="navegarPara(\'categorias\')">Definir orçamentos</button>');
        return;
    }

    let somaUsado = 0, somaLimite = 0;
    const linhas = comLimite.map(c => {
        const limite = Number(orcamentos[c.nome]), usado = totais[c.nome] || 0;
        somaUsado += usado; somaLimite += limite;
        return { c, limite, usado, pct: (usado / limite) * 100 };
    }).sort((a, b) => b.pct - a.pct);

    setTexto("orcamentoSub", formatarMoeda(somaUsado) + " de " + formatarMoeda(somaLimite));
    el.innerHTML = linhas.map(l => {
        const cls = l.pct > 100 ? "neg" : (l.pct >= 80 ? "warn" : "");
        const chip = l.pct > 100 ? '<span class="chip chip-neg">Estourou</span>' : (l.pct >= 80 ? '<span class="chip chip-warn">' + Math.round(l.pct) + '%</span>' : '<span class="chip chip-neutro">' + Math.round(l.pct) + '%</span>');
        return '<div class="orc-linha"><div class="orc-topo"><span class="nome"><span class="dot" style="background:' + corCategoria(l.c.nome) + '"></span>' +
            esc(l.c.icone) + ' ' + esc(l.c.nome) + ' ' + chip + '</span><span class="vals">' + esc(formatarMoeda(l.usado)) + ' / ' + esc(formatarMoeda(l.limite)) + '</span></div>' +
            '<div class="orc-barra" role="progressbar" aria-valuenow="' + Math.round(l.pct) + '" aria-valuemin="0" aria-valuemax="100"><div class="' + cls + '" style="width:' + Math.min(100, l.pct) + '%"></div></div></div>';
    }).join("");
}

// ========================================
// LEMBRETE DE BACKUP
// ========================================

function atualizarLembreteBackup() {
    const el = document.getElementById("lembreteBackup");
    if (!el) return;
    const temDados = gastos.length > 0 || rendasFixas.length > 0 || reembolsos.length > 0;
    const hoje = hojeISO();
    const dias = ultimoBackup ? diffDias(ultimoBackup.slice(0, 10), hoje) : null;
    const precisa = temDados && (dias === null || dias > 30) && (!lembreteAdiadoAte || hoje >= lembreteAdiadoAte);
    if (!precisa) { el.innerHTML = ""; return; }
    el.innerHTML = '<div class="banner" role="status">' + ic("hard-drive") +
        '<div class="banner-texto"><strong>Faça um backup dos seus dados</strong>' +
        (dias === null ? "Você ainda não fez nenhum backup. Seus dados ficam só neste navegador." : "Seu último backup foi há " + dias + " dias.") + '</div>' +
        '<div class="banner-acoes"><button type="button" class="btn btn-primary btn-sm" data-acao="backupLembrete">' + ic("download") + ' Baixar backup</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-acao="adiarLembrete">Lembrar depois</button></div></div>';
}

acao("backupLembrete", () => fazerBackup());
acao("adiarLembrete", () => {
    lembreteAdiadoAte = somarDiasISO(hojeISO(), 7);
    salvarDados();
    atualizarLembreteBackup();
    toast("Vou lembrar de novo em 7 dias", { tipo: "info" });
});

function somarDiasISO(iso, n) {
    const p = iso.split("-").map(Number);
    const d = new Date(p[0], p[1] - 1, p[2] + n);
    return mesDe(d) + "-" + pad2(d.getDate());
}

// ========================================
// GRÁFICOS
// ========================================

function coresTema() {
    const cs = getComputedStyle(document.body);
    const v = n => cs.getPropertyValue(n).trim();
    return { texto: v("--texto-3"), grade: v("--grade"), superficie: v("--surface"), pos: v("--pos"), neg: v("--neg"), azul: v("--azul-claro"), warn: v("--warn"), tip: v("--tooltip-bg") };
}

function estadoGrafico(nome, vazio) {
    const c = document.getElementById("grafico" + nome), v = document.getElementById("vazio" + nome);
    if (!c || !v) return;
    if (vazio) { v.innerHTML = vazio; v.hidden = false; c.hidden = true; }
    else { v.hidden = true; c.hidden = false; }
}

function destruir(g) { if (g) g.destroy(); return null; }

function tooltipBase(c) {
    return { backgroundColor: c.tip, titleColor: "#f1f5f9", bodyColor: "#cbd5e1", padding: 10, cornerRadius: 8, displayColors: true, boxPadding: 4 };
}

function atualizarGraficos() {
    const pagina = document.getElementById("page-dashboard");
    if (!pagina || !pagina.classList.contains("active")) return;

    if (typeof Chart === "undefined") {
        const msg = '<strong>Gráficos indisponíveis</strong><span>Conecte-se à internet e recarregue a página.</span>';
        ["Linha", "Barras", "Donut"].forEach(n => estadoGrafico(n, msg));
        return;
    }
    Chart.defaults.font.family = "Inter, sans-serif";
    atualizarGraficoLinha();
    atualizarGraficoBarras();
    atualizarGraficoDonut();
}

function vazioComBotao(titulo, texto) {
    return ic("inbox", "ico-grande") + '<strong>' + esc(titulo) + '</strong><span>' + esc(texto) + '</span>' +
        '<button type="button" class="btn btn-primary btn-sm" onclick="abrirNovoLancamento()">' + ic("plus") + ' Novo lançamento</button>';
}

function atualizarGraficoLinha() {
    const sub = document.getElementById("subtituloLinha");
    const primeiro = obterPrimeiroMesComDados();
    graficoLinha = destruir(graficoLinha);

    if (primeiro === null) {
        setTexto("subtituloLinha", "Sem dados");
        estadoGrafico("Linha", vazioComBotao("Nenhum dado cadastrado ainda", "Adicione renda e gastos para ver a evolução."));
        return;
    }

    let ultimo = primeiro;
    gastos.forEach(g => { if (g.mes > ultimo) ultimo = g.mes; });
    rendasFixas.forEach(r => { if (r.mesInicio > ultimo) ultimo = r.mesInicio; });
    rendasExtras.forEach(r => { if (r.mes > ultimo) ultimo = r.mes; });
    const mesFinal = obterMesAtual() > ultimo ? obterMesAtual() : ultimo;

    let inicio = primeiro;
    const p = inicio.split("-").map(Number), f = mesFinal.split("-").map(Number);
    if ((f[0] - p[0]) * 12 + (f[1] - p[1]) > 119) inicio = somarMeses(mesFinal, -119);

    const meses = [];
    for (let m = inicio; m <= mesFinal; m = somarMeses(m, 1)) meses.push(m);
    const valores = meses.map(m => obterRendaMes(m) - calcularGastosMes(m));
    const c = coresTema();

    if (meses.length === 1) {
        setTexto("subtituloLinha", formatarMesCurto(meses[0]));
        estadoGrafico("Linha", '<span class="chip chip-neutro">' + esc(formatarMes(meses[0])) + '</span><div class="grande" style="color:' + (valores[0] >= 0 ? c.pos : c.neg) + '">' + esc(formatarMoeda(valores[0])) +
            '</div><span>Cadastre dados em outros meses para ver a evolução.</span>');
        return;
    }

    setTexto("subtituloLinha", meses.length + " meses");
    estadoGrafico("Linha", null);

    const datasets = [{
        label: "Saldo", data: valores, borderColor: c.azul, backgroundColor: "rgba(96,165,250,0.12)",
        borderWidth: 3, fill: true, tension: 0.35, pointBackgroundColor: c.azul, pointBorderColor: c.superficie, pointBorderWidth: 2,
        pointRadius: meses.map(m => m === mesSelecionado ? 7 : 4), pointHoverRadius: 8
    }];
    if (margemSeguranca > 0) {
        datasets.push({ label: "Margem de segurança", data: meses.map(() => margemSeguranca), borderColor: c.warn, borderDash: [6, 6], borderWidth: 2, pointRadius: 0, fill: false, tension: 0 });
    }

    graficoLinha = new Chart(document.getElementById("graficoLinha"), {
        type: "line",
        data: { labels: meses.map(formatarMesCurto), datasets },
        options: {
            responsive: true, maintainAspectRatio: false,
            interaction: { mode: "index", intersect: false },
            plugins: {
                legend: { display: margemSeguranca > 0, position: "bottom", labels: { color: c.texto, usePointStyle: true, boxWidth: 8 } },
                tooltip: Object.assign(tooltipBase(c), {
                    callbacks: {
                        title: items => formatarMes(meses[items[0].dataIndex]),
                        label: item => item.dataset.label + ": " + formatarMoeda(item.parsed.y)
                    }
                })
            },
            scales: {
                x: { grid: { color: c.grade }, ticks: { color: c.texto, maxTicksLimit: 12, font: { size: 12, weight: "600" } } },
                y: { grace: "10%", grid: { color: c.grade }, ticks: { color: c.texto, font: { size: 12, weight: "600" }, callback: v => formatarMoeda(v) } }
            }
        }
    });
}

function atualizarGraficoBarras() {
    graficoBarras = destruir(graficoBarras);
    const primeiro = obterPrimeiroMesComDados();
    if (primeiro === null) { estadoGrafico("Barras", vazioComBotao("Sem dados", "Cadastre renda e gastos para comparar.")); return; }

    let meses = [];
    for (let i = 5; i >= 0; i--) { const m = somarMeses(mesSelecionado, -i); if (m >= primeiro) meses.push(m); }
    if (meses.length < 2) { meses = []; for (let i = 0; i < 6; i++) meses.push(somarMeses(primeiro, i)); }

    const c = coresTema();
    estadoGrafico("Barras", null);
    setTexto("barrasSub", formatarMesCurto(meses[0]) + " – " + formatarMesCurto(meses[meses.length - 1]));

    graficoBarras = new Chart(document.getElementById("graficoBarras"), {
        type: "bar",
        data: {
            labels: meses.map(formatarMesCurto),
            datasets: [
                { label: "Receitas", data: meses.map(obterRendaMes), backgroundColor: c.pos, borderRadius: 6, barPercentage: 0.75 },
                { label: "Despesas", data: meses.map(calcularGastosMes), backgroundColor: c.neg, borderRadius: 6, barPercentage: 0.75 }
            ]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: {
                legend: { position: "top", labels: { color: c.texto, font: { size: 12, weight: "600" }, padding: 14, usePointStyle: true, pointStyle: "circle" } },
                tooltip: Object.assign(tooltipBase(c), { callbacks: { label: item => item.dataset.label + ": " + formatarMoeda(item.parsed.y) } })
            },
            scales: {
                x: { grid: { display: false }, ticks: { color: c.texto, font: { size: 12, weight: "600" } } },
                y: { beginAtZero: true, grid: { color: c.grade }, ticks: { color: c.texto, font: { size: 12, weight: "600" }, callback: v => formatarMoeda(v) } }
            }
        }
    });
}

function atualizarGraficoDonut() {
    graficoDonut = destruir(graficoDonut);
    setTexto("donutSub", formatarMes(mesSelecionado));
    const totais = totalPorCategoria(mesSelecionado);
    const nomes = Object.keys(totais).sort((a, b) => totais[b] - totais[a]);
    const total = nomes.reduce((t, n) => t + totais[n], 0);

    if (total === 0) { estadoGrafico("Donut", vazioComBotao("Sem gastos neste mês", "Adicione um gasto para ver a distribuição.")); return; }

    const c = coresTema();
    estadoGrafico("Donut", null);
    graficoDonut = new Chart(document.getElementById("graficoDonut"), {
        type: "doughnut",
        data: { labels: nomes, datasets: [{ data: nomes.map(n => totais[n]), backgroundColor: nomes.map(corCategoria), borderWidth: 3, borderColor: c.superficie }] },
        options: {
            responsive: true, maintainAspectRatio: false, cutout: "62%",
            plugins: {
                legend: { position: "bottom", labels: { color: c.texto, font: { size: 12, weight: "500" }, padding: 10, boxWidth: 10, boxHeight: 10, usePointStyle: true, pointStyle: "circle" } },
                tooltip: Object.assign(tooltipBase(c), {
                    callbacks: { label: item => item.label + ": " + formatarMoeda(item.parsed) + " (" + ((item.parsed / total) * 100).toFixed(1).replace(".", ",") + "%)" }
                })
            }
        }
    });
}
