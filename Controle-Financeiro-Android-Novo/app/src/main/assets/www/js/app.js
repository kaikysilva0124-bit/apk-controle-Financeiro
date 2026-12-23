// ========================================
// INICIALIZAÇÃO
// ========================================

function atualizarSistema() {
    atualizarSidebarMes();
    atualizarKPIs();
    atualizarListaGastos();
    atualizarListaDashboard();
    atualizarVencimentos();
    atualizarOrcamentoDash();
    atualizarLembreteBackup();
    atualizarPrevisao();
    atualizarAlertaFinanceiro();
    atualizarStatusMargem();
    atualizarMeta();
    preencherSelectCategorias();
    atualizarListaCategorias();
    atualizarCampoMes();
    atualizarListaRendaFixa();
    atualizarListaRendaExtra();
    atualizarListaReembolsos();
    atualizarAcompanhamento();
    atualizarInfoBackup();
    atualizarGraficos();
}

function iniciar() {
    aplicarTema();
    atualizarNomeUsuario();
    atualizarSistema();
    navegarPara(localStorage.getItem("paginaAtual") || "dashboard");
}

document.addEventListener("DOMContentLoaded", iniciar);
