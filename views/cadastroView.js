// views/cadastroView.js
const fs = require("fs");
const path = require("path");
const menuLateral = require("./menuLateral");
const termosComponent = require("./termosComponent");

const EXTENSOES_LOGO_BANCO = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const PALAVRAS_IGNORADAS_BANCO = new Set([
  "banco", "bank", "sa", "do", "da", "de", "dos", "das",
  "logo", "icone", "icon", "img", "branca", "preta", "ecoflow", "ecocaixas"
]);
const ARQUIVOS_SISTEMA_IGNORADOS = new Set([
  "logo", "logo branca", "logo preta", "favicon", "ecoflow", "ecocaixas"
]);
const ALIASES_BANCOS = [
  ["banco do brasil", "brasil", "bb"],
  ["caixa economica", "caixa economica federal", "caixa", "cef"],
  ["nubank", "nu", "nu pagamentos"],
  ["itau", "itau unibanco"],
  ["bradesco", "brad"],
  ["santander"],
  ["inter", "banco inter", "intermedium"],
  ["mercado pago", "mercadopago", "mp"],
  ["pagbank", "pagseguro", "pag bank"],
  ["c6", "c6 bank", "c6bank"],
  ["picpay", "pic pay"],
  ["banco do nordeste", "nordeste", "bnb"],
  ["btg", "btg pactual"],
  ["xp", "xp investimentos"],
  ["sicoob"],
  ["sicredi"],
  ["neon"],
  ["pan", "banco pan"],
  ["safra"],
  ["original"],
  ["next"],
  ["will", "will bank"],
  ["stone", "ton"],
  ["banrisul"],
  ["bmg"],
  ["agibank"],
  ["digio"]
];

function normalizarNomeBanco(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extrairTokensBanco(normStr) {
  return normStr
    .split(" ")
    .filter((t) => t.length >= 2 && !PALAVRAS_IGNORADAS_BANCO.has(t));
}

function calcularSimilaridadeDice(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;

  const bigramsA = new Map();
  for (let i = 0; i < a.length - 1; i++) {
    const bg = a.slice(i, i + 2);
    bigramsA.set(bg, (bigramsA.get(bg) || 0) + 1);
  }

  let intersecao = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const bg = b.slice(i, i + 2);
    const qtd = bigramsA.get(bg) || 0;
    if (qtd > 0) {
      bigramsA.set(bg, qtd - 1);
      intersecao++;
    }
  }
  return (2 * intersecao) / (a.length - 1 + (b.length - 1));
}

function listarLogosBancosPastaImg() {
  const candidatos = [
    path.join(__dirname, "..", "public", "img"),
    path.join(__dirname, "..", "img")
  ];

  const baseDir = candidatos.find((dir) => fs.existsSync(dir));
  if (!baseDir) return [];

  const resultados = [];
  const escanear = (dirFisico, prefixoUrl) => {
    try {
      const arquivos = fs.readdirSync(dirFisico, { withFileTypes: true });
      arquivos.forEach((entry) => {
        if (!entry.isFile()) return;
        const ext = path.extname(entry.name).toLowerCase();
        if (!EXTENSOES_LOGO_BANCO.has(ext)) return;

        const base = path.parse(entry.name).name;
        const norm = normalizarNomeBanco(base);
        if (!norm || ARQUIVOS_SISTEMA_IGNORADOS.has(norm)) return;

        const tokens = extrairTokensBanco(norm);
        if (tokens.length === 0) return;

        resultados.push({
          url: `${prefixoUrl}/${encodeURIComponent(entry.name)}`,
          norm,
          compact: norm.replace(/\s+/g, ""),
          tokens,
          coreCompact: tokens.join("")
        });
      });
    } catch {
      // Ignora erro de leitura da pasta
    }
  };

  escanear(baseDir, "/img");

  const subPastaBancos = path.join(baseDir, "bancos");
  if (fs.existsSync(subPastaBancos)) {
    escanear(subPastaBancos, "/img/bancos");
  }

  return resultados;
}

function encontrarLogoBanco(nomeBanco, logosDisponiveis) {
  if (!nomeBanco || !Array.isArray(logosDisponiveis) || logosDisponiveis.length === 0) return null;

  const bNorm = normalizarNomeBanco(nomeBanco);
  if (!bNorm) return null;

  const bCompact = bNorm.replace(/\s+/g, "");
  const bTokens = extrairTokensBanco(bNorm);
  const bCoreCompact = bTokens.join("");
  if (!bCoreCompact) return null;

  const grupoAliasBanco = ALIASES_BANCOS.find((grupo) =>
    grupo.some((alias) => {
      const aNorm = normalizarNomeBanco(alias);
      const aComp = aNorm.replace(/\s+/g, "");
      return bNorm === aNorm || bCompact === aComp || bCoreCompact === aComp || bTokens.includes(aComp);
    })
  );

  let melhorUrl = null;
  let melhorScore = 0;

  for (const img of logosDisponiveis) {
    let score = 0;

    if (bCompact === img.compact) {
      score = 100;
    } else if (bCoreCompact === img.coreCompact) {
      score = 95;
    } else if (
      grupoAliasBanco &&
      grupoAliasBanco.some((alias) => {
        const aNorm = normalizarNomeBanco(alias);
        const aComp = aNorm.replace(/\s+/g, "");
        return img.norm === aNorm || img.compact === aComp || img.coreCompact === aComp || img.tokens.includes(aComp);
      })
    ) {
      score = 92;
    } else if (
      Math.min(bCoreCompact.length, img.coreCompact.length) >= 3 &&
      (bCoreCompact.includes(img.coreCompact) || img.coreCompact.includes(bCoreCompact))
    ) {
      const proporcao = Math.min(bCoreCompact.length, img.coreCompact.length) / Math.max(bCoreCompact.length, img.coreCompact.length);
      score = 78 + proporcao * 12;
    } else {
      const tokensEmComum = bTokens.filter((t) => img.tokens.includes(t));
      if (tokensEmComum.length > 0) {
        score = 70 + (tokensEmComum.length / Math.max(bTokens.length, img.tokens.length)) * 12;
      } else {
        const sim = calcularSimilaridadeDice(bCoreCompact, img.coreCompact);
        if (sim >= 0.65) {
          score = sim * 68;
        }
      }
    }

    if (score > melhorScore) {
      melhorScore = score;
      melhorUrl = img.url;
    }
  }

  return melhorScore >= 45 ? melhorUrl : null;
}

function cadastroView(usuario, usuarios = []) {
  const logosBancosImg = listarLogosBancosPastaImg();
  const termosHTML = termosComponent(usuario);
  const user = usuario || { nome: "Usuário", tipo_usuario: "admin" };

  const escapeHtmlAttr = (str) => {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  };

  const fmtDataHora = (d) => {
    try {
      if (!d) return "";
      const dt = new Date(d);
      if (isNaN(dt.getTime())) return "";
      return (
        dt.toLocaleDateString("pt-BR") +
        " " +
        dt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
      );
    } catch {
      return "";
    }
  };

  const allModules = [
    { id: "producao", label: "Produção" },
    { id: "veiculos", label: "Veículos" },
    { id: "checklist", label: "Checklist" },
    { id: "rotas", label: "Rotas" },
    { id: "caderno", label: "Caderno de Entregas" },
    { id: "envios", label: "Envios WhatsApp" },
    { id: "workspaces", label: "Workspaces" },
    { id: "clientes", label: "Clientes" },
    { id: "downloads", label: "Downloads" },
    { id: "precos", label: "Tabela de Preços" },
    { id: "chapas", label: "Chapas" },
    { id: "facas", label: "Facas de Corte" },
    { id: "entradas_saidas", label: "Entradas/Saídas" },
    { id: "diaristas", label: "Diaristas" },
    { id: "pagamentos", label: "Pagamentos" },
    { id: "propostas", label: "Propostas" },
    { id: "gabaritos", label: "Gabaritos" },
    { id: "qr_codes", label: "QR Codes" }
  ];

  const modulesLabelMap = {};
  allModules.forEach((m) => {
    modulesLabelMap[m.id] = m.label;
  });

  const defaultModulesByRole = {
    admin: allModules.map((m) => m.id),
    logistica: ["producao", "veiculos", "checklist", "rotas", "caderno", "envios", "workspaces", "clientes", "downloads"],
    motorista: ["checklist", "rotas"],
    financeiro: ["precos", "chapas", "entradas_saidas", "producao", "caderno", "envios", "diaristas", "pagamentos", "workspaces", "clientes", "downloads"],
    design: ["propostas", "gabaritos", "workspaces", "facas", "qr_codes", "downloads"],
    producao: ["chapas", "facas", "workspaces"],
    comercial: ["precos", "chapas", "workspaces"]
  };

  const roleLabels = {
    admin: "Administrador",
    motorista: "Motorista",
    financeiro: "Financeiro",
    design: "Design",
    logistica: "Logística",
    producao: "Produção",
    comercial: "Comercial",
    motorista_avulso: "Mot. Avulso",
    ajudante: "Ajudante",
    diarista: "Diarista"
  };

  const noLoginTypes = ["motorista_avulso", "ajudante", "diarista"];

  // =========================================================================
  // MÉTRICAS DO HERO E TOOLTIP DOS TERMOS ACEITOS
  // =========================================================================
  const listaUsuarios = Array.isArray(usuarios) ? usuarios : [];
  const usuariosComLogin = listaUsuarios.filter((u) => !noLoginTypes.includes(u.tipo_usuario));
  const usuariosSemLogin = listaUsuarios.filter((u) => noLoginTypes.includes(u.tipo_usuario));
  const qtdAdmins = usuariosComLogin.filter((u) => u.tipo_usuario === "admin").length;
  const qtdAvulsosComPix = usuariosSemLogin.filter((u) => u.pix && String(u.pix).trim() !== "").length;
  const qtdAvulsosSemPix = usuariosSemLogin.length - qtdAvulsosComPix;

  const usuariosComTermos = listaUsuarios.filter(
    (u) => u.termos_aceitos === 1 || u.termos_aceitos === "1" || u.termos_aceitos === true
  );
  const qtdTermosAceitos = usuariosComTermos.length;
  const qtdTermosPendentes = usuariosComLogin.filter(
    (u) => !(u.termos_aceitos === 1 || u.termos_aceitos === "1" || u.termos_aceitos === true)
  ).length;

  const tooltipTermosHtml = (
    usuariosComTermos.length > 0
      ? `<div class='text-start py-1' style='font-size:0.74rem;'><strong>Aceitou os termos:</strong><br>${usuariosComTermos
          .map((u) => `&bull; ${escapeHtmlAttr(u.nome)}`)
          .join("<br>")}</div>`
      : "Nenhum usuário aceitou os termos ainda."
  ).replace(/"/g, "&quot;");

  const applyMaskPhone = (v) => {
    if (!v) return "";
    v = String(v).replace(/\D/g, "");
    if (v.length > 11) v = v.slice(0, 11);
    if (v.length > 10) return v.replace(/^(\d{2})(\d{1})(\d{4})(\d{4}).*/, "($1) $2 $3-$4");
    if (v.length > 6) return v.replace(/^(\d{2})(\d{4})(\d{0,4}).*/, "($1) $2-$3");
    if (v.length > 2) return v.replace(/^(\d{2})(\d{0,5})/, "($1) $2");
    if (v.length > 0) return v.replace(/^(\d*)/, "($1");
    return v;
  };

  const applyMaskCPF = (v) => {
    if (!v) return "";
    v = String(v).replace(/\D/g, "");
    if (v.length > 11) v = v.slice(0, 11);
    if (v.length > 9) return v.replace(/^(\d{3})(\d{3})(\d{3})(\d{2}).*/, "$1.$2.$3-$4");
    if (v.length > 6) return v.replace(/^(\d{3})(\d{3})(\d{0,3}).*/, "$1.$2.$3");
    if (v.length > 3) return v.replace(/^(\d{3})(\d{0,3})/, "$1.$2");
    return v;
  };

  const getRoleBadgeStyle = (tipo) => {
    switch (tipo) {
      case "admin":
        return "bg-danger bg-opacity-10 text-danger border border-danger border-opacity-50";
      case "financeiro":
        return "bg-success bg-opacity-10 text-accent border border-success border-opacity-50";
      case "design":
        return "bg-info bg-opacity-10 text-info border border-info border-opacity-50";
      case "logistica":
        return "bg-warning bg-opacity-10 text-warning border border-warning border-opacity-50";
      case "producao":
        return "bg-light bg-opacity-10 text-white border border-light border-opacity-25";
      case "comercial":
        return "bg-primary bg-opacity-10 text-primary border border-primary border-opacity-50";
      case "motorista":
        return "bg-success bg-opacity-10 text-success border border-success border-opacity-25";
      case "motorista_avulso":
        return "bg-danger bg-opacity-10 text-danger border border-danger border-opacity-25";
      case "ajudante":
        return "bg-warning bg-opacity-10 text-warning border border-warning border-opacity-25";
      default:
        return "bg-custom-dark text-white-50 border border-custom";
    }
  };

  const listaModais = [];

  const linhas =
    listaUsuarios.length > 0
      ? listaUsuarios
          .map((u) => {
            const nomeEsc = escapeHtmlAttr(u.nome || "Sem Nome");
            const emailEsc = escapeHtmlAttr(u.email || "");
            const pixEsc = escapeHtmlAttr(u.pix || "");
            const bancoEsc = escapeHtmlAttr(u.banco || "");

            const defaultAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(u.nome || "U")}&background=1f1f1f&color=08c068&size=120`;
            const imgSrc = u.foto ? `/uploads/${u.foto}` : defaultAvatar;

            const isNoLogin = noLoginTypes.includes(u.tipo_usuario);
            const loginStyle = isNoLogin ? "display: none;" : "";
            const noLoginStyle = isNoLogin ? "" : "display: none;";
            const emailRequired = isNoLogin ? "" : "required";

            const badgeColor = getRoleBadgeStyle(u.tipo_usuario);
            const roleText = roleLabels[u.tipo_usuario] || (u.tipo_usuario || "admin").replace("_", " ");

            const cpfFormatado = applyMaskCPF(u.cpf);
            const telefoneFormatado = applyMaskPhone(u.telefone);
            const telefoneLimpo = String(u.telefone || "").replace(/\D/g, "");

            const modulosBanco = u.modulos
              ? u.modulos
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean)
              : [];
            const modulosPadrao = defaultModulesByRole[u.tipo_usuario] || [];
            const modulosUsuario = Array.from(new Set([...modulosBanco, ...modulosPadrao])).filter(
              (m) => modulesLabelMap[m]
            );

            const aceitouTermos =
              u.termos_aceitos === 1 || u.termos_aceitos === "1" || u.termos_aceitos === true;
            const dataTermosFmt = fmtDataHora(u.data_aceite_termos);
            const temPix = Boolean(u.pix && String(u.pix).trim() !== "");

            // Metadados para filtros e ordenação no frontend
            const dadosBusca = escapeHtmlAttr(
              [
                "#" + u.id,
                u.nome || "",
                u.email || "",
                cpfFormatado,
                String(u.cpf || "").replace(/\D/g, ""),
                telefoneFormatado,
                telefoneLimpo,
                u.pix || "",
                u.banco || "",
                roleText,
                u.tipo_usuario || ""
              ]
                .join(" ")
                .toLowerCase()
            );

            const termosAttr = isNoLogin ? "na" : aceitouTermos ? "aceito" : "pendente";
            const pixAttr = isNoLogin ? (temPix ? "ok" : "pendente") : "na";

            // Coluna Contato & Documentos
            let contatoHtml = "";
            if (isNoLogin) {
              const btnWpp =
                telefoneLimpo.length >= 10
                  ? `<a href="https://wa.me/55${telefoneLimpo}" target="_blank" onclick="event.stopPropagation();" class="text-accent ms-1" title="Chamar no WhatsApp"><i class="ph-fill ph-whatsapp-logo"></i></a>`
                  : "";
              contatoHtml = `
                <div class="d-flex flex-column gap-1" style="font-size: 0.75rem;">
                  <div class="text-white-50 text-nowrap">
                    <i class="ph ph-phone opacity-75 me-1"></i>${telefoneFormatado ? escapeHtmlAttr(telefoneFormatado) : '<span class="text-muted">Sem telefone</span>'}${btnWpp}
                  </div>
                  <div class="text-muted text-nowrap tabular-nums" style="font-size: 0.69rem;">
                    <i class="ph ph-identification-card opacity-75 me-1"></i>CPF: ${cpfFormatado ? escapeHtmlAttr(cpfFormatado) : "N/A"}
                  </div>
                </div>`;
            } else {
              contatoHtml = `
                <div class="d-flex flex-column gap-1" style="font-size: 0.75rem;">
                  <div class="text-white-50 text-truncate" style="max-width: 230px;" title="${emailEsc}">
                    <i class="ph ph-envelope-simple opacity-75 me-1"></i>${emailEsc || '<span class="text-muted">Sem e-mail</span>'}
                  </div>
                  ${
                    telefoneFormatado
                      ? `<div class="text-muted text-nowrap" style="font-size: 0.69rem;"><i class="ph ph-phone opacity-75 me-1"></i>${escapeHtmlAttr(telefoneFormatado)}</div>`
                      : `<div class="text-muted" style="font-size: 0.68rem;"><i class="ph ph-sign-in opacity-75 me-1"></i>Conta com login ativo</div>`
                  }
                </div>`;
            }

            // Coluna Módulos (login) / Dados Bancários (sem login)
            const logoBancoUrl = encontrarLogoBanco(u.banco, logosBancosImg);
            const iconeBancoHtml = logoBancoUrl
              ? `<img src="${logoBancoUrl}" alt="${bancoEsc}" class="bank-logo-icon" loading="lazy" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.classList.remove('d-none');"><i class="ph ph-bank opacity-75 d-none flex-shrink-0"></i>`
              : `<i class="ph ph-bank opacity-75 flex-shrink-0"></i>`;

            const linhaBancoHtml = `
              <div class="d-flex align-items-center gap-1 text-muted" style="max-width: 195px; font-size: 0.69rem;" title="${bancoEsc || "Banco não informado"}">
                ${iconeBancoHtml}
                <span class="text-truncate">${bancoEsc || "Banco não informado"}</span>
              </div>`;

            let detalhesAcessoHtml = "";
            if (isNoLogin) {
              if (temPix) {
                detalhesAcessoHtml = `
                  <div class="d-flex flex-column gap-1" style="font-size: 0.74rem;">
                    <div class="d-flex align-items-center gap-1">
                      <span class="text-accent fw-semibold text-truncate" style="max-width: 170px;" title="PIX: ${pixEsc}">
                        <i class="ph ph-currency-circle-dollar me-1"></i>${pixEsc}
                      </span>
                      <button type="button" class="btn btn-sm btn-link text-accent p-0 lh-1" data-pix="${pixEsc}" onclick="event.stopPropagation(); copiarTextoRapido(this.dataset.pix, 'Chave PIX')" title="Copiar chave PIX">
                        <i class="ph ph-copy"></i>
                      </button>
                    </div>
                    ${linhaBancoHtml}
                  </div>`;
              } else {
                detalhesAcessoHtml = `
                  <div class="d-flex flex-column gap-1">
                    <span class="badge bg-warning bg-opacity-10 text-warning border border-warning border-opacity-25 align-self-start px-2 py-1" style="font-size: 0.66rem;">
                      <i class="ph ph-warning-circle me-1"></i>PIX pendente
                    </span>
                    ${bancoEsc ? linhaBancoHtml : ""}
                  </div>`;
              }
            } else if (u.tipo_usuario === "admin") {
              detalhesAcessoHtml = `
                <div class="d-flex flex-column gap-1">
                  <span class="badge bg-danger bg-opacity-10 text-danger border border-danger border-opacity-25 align-self-start px-2 py-1" style="font-size: 0.66rem;">
                    <i class="ph-fill ph-shield-check me-1"></i>Acesso Total (${allModules.length})
                  </span>
                  <span class="text-muted" style="font-size: 0.67rem;">Todos os módulos liberados</span>
                </div>`;
            } else {
              const listaModNomes = modulosUsuario.map((id) => modulesLabelMap[id]).filter(Boolean);
              const previewMods = listaModNomes.slice(0, 2).join(", ");
              const extraCount = Math.max(0, listaModNomes.length - 2);
              const tooltipMods = escapeHtmlAttr(
                listaModNomes.length > 0 ? listaModNomes.join(" • ") : "Nenhum módulo atribuído"
              );

              detalhesAcessoHtml = `
                <div class="d-flex flex-column gap-1" data-bs-toggle="tooltip" data-bs-placement="top" title="${tooltipMods}">
                  <span class="badge bg-custom-dark border border-custom text-white align-self-start px-2 py-1" style="font-size: 0.66rem;">
                    <i class="ph-fill ph-squares-four text-accent me-1"></i>${listaModNomes.length} módulo(s)
                  </span>
                  <span class="text-muted text-truncate" style="max-width: 195px; font-size: 0.67rem;">
                    ${previewMods ? escapeHtmlAttr(previewMods) + (extraCount > 0 ? ` +${extraCount}` : "") : "Sem módulos"}
                  </span>
                </div>`;
            }

            // Coluna Termos
            let termosColHtml = "";
            if (isNoLogin) {
              termosColHtml = `<span class="badge bg-custom-dark border border-custom text-muted px-2 py-1" style="font-size: 0.64rem;">N/A</span>`;
            } else if (aceitouTermos) {
              termosColHtml = `
                <div class="d-flex flex-column align-items-center">
                  <span class="badge bg-success bg-opacity-10 text-accent border border-success border-opacity-50 px-2 py-1" style="font-size: 0.64rem;">
                    <i class="ph-fill ph-check-circle me-1"></i>Aceito
                  </span>
                  ${dataTermosFmt ? `<span class="text-muted mt-1 tabular-nums" style="font-size: 0.62rem;">${dataTermosFmt}</span>` : ""}
                </div>`;
            } else {
              termosColHtml = `
                <span class="badge bg-warning bg-opacity-10 text-warning border border-warning border-opacity-50 px-2 py-1" style="font-size: 0.64rem;">
                  <i class="ph-fill ph-clock me-1"></i>Pendente
                </span>`;
            }

            // Modais Editar e Excluir (preservando 100% do CRUD original)
            listaModais.push(`
              <div class="modal fade" id="editarUsuario${u.id}" tabindex="-1">
                <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
                  <form method="POST" action="/usuarios/editar/${u.id}" enctype="multipart/form-data" class="modal-content erp-modal shadow-lg border-0" autocomplete="off" onsubmit="prepararSubmissaoSimples(event, this, 'Perfil Atualizado!')">
                    <div class="modal-header border-custom py-3">
                      <h6 class="modal-title fw-bold text-white" style="font-size: 0.88rem;">
                        <i class="ph-fill ph-pencil-simple text-accent me-2"></i> Editar Colaborador #${u.id}
                      </h6>
                      <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body text-sm p-4 bg-custom-dark">
                      <div class="text-center mb-3">
                        <div class="profile-upload-container position-relative mx-auto" onclick="document.getElementById('uploadFoto${u.id}').click()" title="Clique para alterar a foto">
                          <img id="previewFoto${u.id}" src="${imgSrc}" data-default-src="${imgSrc}" alt="${nomeEsc}">
                          <div class="profile-upload-overlay d-flex align-items-center justify-content-center">
                            <span><i class="ph-fill ph-camera me-1"></i> Alterar</span>
                          </div>
                        </div>
                        <input type="file" name="foto" id="uploadFoto${u.id}" class="d-none" accept="image/*" onchange="previewImage(this, 'previewFoto${u.id}')">
                        <h6 class="mt-2 mb-1 fw-bold text-white">${nomeEsc}</h6>
                        <span class="badge ${badgeColor} px-2 py-1" style="font-size: 0.64rem;">${escapeHtmlAttr(roleText.toUpperCase())}</span>
                      </div>

                      <div class="row g-3 bg-custom-darker p-3 rounded border border-custom">
                        <div class="col-12 col-md-6">
                          <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.74rem;">Nome Completo</label>
                          <input type="text" name="nome" class="form-control form-control-sm" value="${nomeEsc}" required autocomplete="off">
                        </div>
                        <div class="col-12 col-md-6">
                          <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.74rem;">Tipo de Perfil</label>
                          <select name="tipo_usuario" class="form-select form-select-sm text-white" onchange="toggleRoleFields(this, true)" required>
                            <optgroup label="Acesso ao Sistema">
                              <option value="admin" ${u.tipo_usuario === "admin" ? "selected" : ""}>Administrador</option>
                              <option value="motorista" ${u.tipo_usuario === "motorista" ? "selected" : ""}>Motorista Padrão</option>
                              <option value="financeiro" ${u.tipo_usuario === "financeiro" ? "selected" : ""}>Financeiro</option>
                              <option value="design" ${u.tipo_usuario === "design" ? "selected" : ""}>Design</option>
                              <option value="logistica" ${u.tipo_usuario === "logistica" ? "selected" : ""}>Logística</option>
                              <option value="producao" ${u.tipo_usuario === "producao" ? "selected" : ""}>Produção</option>
                              <option value="comercial" ${u.tipo_usuario === "comercial" ? "selected" : ""}>Comercial</option>
                            </optgroup>
                            <optgroup label="Colaboradores (Sem Login)">
                              <option value="motorista_avulso" ${u.tipo_usuario === "motorista_avulso" ? "selected" : ""}>Motorista Avulso</option>
                              <option value="ajudante" ${u.tipo_usuario === "ajudante" ? "selected" : ""}>Ajudante</option>
                              <option value="diarista" ${u.tipo_usuario === "diarista" ? "selected" : ""}>Diarista</option>
                            </optgroup>
                          </select>
                        </div>

                        <div class="col-12 login-field" style="${loginStyle}">
                          <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.74rem;">E-mail</label>
                          <input type="email" name="email" class="form-control form-control-sm" value="${emailEsc}" ${emailRequired} autocomplete="new-password">
                        </div>

                        <div class="col-12 login-field" style="${loginStyle}">
                          <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.74rem;">Senha Atual</label>
                          <div class="input-group input-group-sm">
                            <input type="password" id="senhaAtualEdit${u.id}" class="form-control border-end-0 text-white-50" value="${escapeHtmlAttr(u.senha || "")}" readonly style="background-color: #161616;">
                            <button class="btn btn-outline-secondary border-custom bg-custom-darker border-start-0" type="button" onclick="togglePassword('senhaAtualEdit${u.id}', this)">
                              <i class="ph ph-eye text-muted"></i>
                            </button>
                          </div>
                        </div>

                        <div class="col-12 col-md-6 login-field" style="${loginStyle}">
                          <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.74rem;">Nova Senha</label>
                          <div class="input-group input-group-sm">
                            <input type="password" name="senha" id="senhaEdit${u.id}" class="form-control border-end-0" placeholder="••••••••" autocomplete="new-password">
                            <button class="btn btn-outline-secondary border-custom bg-custom-darker border-start-0" type="button" onclick="togglePassword('senhaEdit${u.id}', this)">
                              <i class="ph ph-eye text-muted"></i>
                            </button>
                          </div>
                        </div>
                        <div class="col-12 col-md-6 login-field" style="${loginStyle}">
                          <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.74rem;">Confirmar Senha</label>
                          <div class="input-group input-group-sm">
                            <input type="password" name="confirma_senha" id="confirmaSenhaEdit${u.id}" class="form-control border-end-0" placeholder="••••••••" autocomplete="new-password">
                            <button class="btn btn-outline-secondary border-custom bg-custom-darker border-start-0" type="button" onclick="togglePassword('confirmaSenhaEdit${u.id}', this)">
                              <i class="ph ph-eye text-muted"></i>
                            </button>
                          </div>
                        </div>

                        <div class="col-12 login-field modulos-field mt-3" style="${loginStyle}">
                          <h6 class="fw-bold text-muted mb-2 border-bottom border-custom pb-2" style="font-size:0.76rem;"><i class="ph-fill ph-shield-check text-accent me-1"></i> Controle de Módulos (Acessos)</h6>
                          <div class="row g-2">
                            ${allModules
                              .map((mod) => {
                                const isChecked = modulosUsuario.includes(mod.id) ? "checked" : "";
                                return `
                                <div class="col-6">
                                  <div class="form-check form-switch mb-1 d-flex align-items-center gap-2" style="padding-left: 0;">
                                    <input class="form-check-input cursor-pointer m-0 border-custom" type="checkbox" name="modulos" value="${mod.id}" id="mod_${u.id}_${mod.id}" ${isChecked} style="width: 28px; height: 14px;">
                                    <label class="form-check-label text-white cursor-pointer m-0 text-truncate" for="mod_${u.id}_${mod.id}" style="font-size: 0.74rem;">${mod.label}</label>
                                  </div>
                                </div>`;
                              })
                              .join("")}
                          </div>
                        </div>

                        <div class="col-12 col-md-6 no-login-field" style="${noLoginStyle}">
                          <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.74rem;">CPF</label>
                          <input type="text" name="cpf" class="form-control form-control-sm" value="${escapeHtmlAttr(cpfFormatado)}" placeholder="000.000.000-00" autocomplete="off" oninput="this.value = maskCPF(this.value)">
                        </div>
                        <div class="col-12 col-md-6 no-login-field" style="${noLoginStyle}">
                          <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.74rem;">Telefone</label>
                          <input type="text" name="telefone" class="form-control form-control-sm" value="${escapeHtmlAttr(telefoneFormatado)}" placeholder="(00) 0 0000-0000" autocomplete="off" oninput="this.value = maskPhone(this.value)">
                        </div>
                        <div class="col-12 col-md-6 no-login-field" style="${noLoginStyle}">
                          <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.74rem;">Chave PIX</label>
                          <input type="text" name="pix" class="form-control form-control-sm" value="${pixEsc}" placeholder="Chave do recebedor" autocomplete="off">
                        </div>
                        <div class="col-12 col-md-6 no-login-field" style="${noLoginStyle}">
                          <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.74rem;">Banco</label>
                          <input type="text" name="banco" class="form-control form-control-sm" value="${bancoEsc}" placeholder="Ex: Nubank, Inter, Caixa..." autocomplete="off">
                        </div>
                      </div>
                    </div>
                    <div class="modal-footer border-custom d-flex flex-nowrap">
                      <button type="button" class="btn btn-sm btn-outline-secondary text-white w-100" data-bs-dismiss="modal">Cancelar</button>
                      <button type="submit" class="btn btn-sm btn-primary w-100 fw-bold text-dark"><i class="ph-fill ph-floppy-disk me-1"></i> Salvar Alterações</button>
                    </div>
                  </form>
                </div>
              </div>

              <div class="modal fade" id="excluirUsuario${u.id}" tabindex="-1">
                <div class="modal-dialog modal-sm modal-dialog-centered">
                  <div class="modal-content erp-modal border-0 shadow-lg">
                    <form method="POST" action="/usuarios/excluir/${u.id}" onsubmit="prepararSubmissaoSimples(event, this, 'Acesso Revogado!')">
                      <div class="modal-body text-center p-4 bg-custom-darker">
                        <i class="ph-fill ph-warning-circle text-danger mb-3" style="font-size: 3rem;"></i>
                        <h6 class="mb-2 fw-bold text-white" style="font-size: 0.9rem;">Excluir Usuário?</h6>
                        <p class="text-muted mb-0" style="font-size:0.78rem;">Tem certeza que deseja excluir permanentemente o cadastro de <strong class="text-white">${nomeEsc}</strong>?</p>
                      </div>
                      <div class="modal-footer justify-content-center border-0 d-flex flex-nowrap">
                        <button type="button" class="btn btn-sm btn-outline-secondary w-100 text-white" data-bs-dismiss="modal">Cancelar</button>
                        <button type="submit" class="btn btn-sm btn-danger w-100 fw-bold">Sim, Excluir</button>
                      </div>
                    </form>
                  </div>
                </div>
              </div>
            `);

            return `
              <tr class="align-middle table-hover-row usuario-row-item"
                  data-id="${u.id}"
                  data-nome="${escapeHtmlAttr((u.nome || "").toLowerCase())}"
                  data-role="${escapeHtmlAttr(u.tipo_usuario || "")}"
                  data-acesso="${isNoLogin ? "sem_login" : "com_login"}"
                  data-termos="${termosAttr}"
                  data-pix="${pixAttr}"
                  data-search="${dadosBusca}"
                  style="cursor: pointer; height: 56px;"
                  onclick="bootstrap.Modal.getOrCreateInstance(document.getElementById('editarUsuario${u.id}')).show();"
                  title="Clique para editar este colaborador">
                <td class="py-2 px-3">
                  <div class="d-flex align-items-center">
                    <img src="${imgSrc}" alt="${nomeEsc}" class="rounded-circle me-2 border border-custom shadow-sm flex-shrink-0" style="width: 34px; height: 34px; object-fit: cover;">
                    <div class="min-w-0" style="line-height: 1.2;">
                      <strong class="text-white d-block text-truncate" style="max-width: 210px; font-size: 0.83rem;">${nomeEsc}</strong>
                      <span class="text-muted tabular-nums" style="font-size: 0.65rem;">#${u.id} · ${isNoLogin ? "Equipe avulsa" : "Usuário do sistema"}</span>
                    </div>
                  </div>
                </td>
                <td class="py-2 px-3">${contatoHtml}</td>
                <td class="py-2 px-3">
                  <span class="badge ${badgeColor} px-2 py-1" style="font-size: 0.64rem; letter-spacing: 0.04em;">
                    ${escapeHtmlAttr(roleText.toUpperCase())}
                  </span>
                </td>
                <td class="py-2 px-3">${detalhesAcessoHtml}</td>
                <td class="py-2 px-3 text-center">${termosColHtml}</td>
                <td class="text-end text-nowrap py-2 px-3" onclick="event.stopPropagation();">
                  <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-warning py-1 px-2" style="font-size: 0.74rem;" onclick="bootstrap.Modal.getOrCreateInstance(document.getElementById('editarUsuario${u.id}')).show();" title="Editar">
                    <i class="ph ph-pencil-simple"></i>
                  </button>
                  <button type="button" class="btn btn-sm btn-outline-secondary border-custom text-danger py-1 px-2 ms-1" style="font-size: 0.74rem;" onclick="bootstrap.Modal.getOrCreateInstance(document.getElementById('excluirUsuario${u.id}')).show();" title="Excluir">
                    <i class="ph ph-trash"></i>
                  </button>
                </td>
              </tr>
            `;
          })
          .join("")
      : `<tr><td colspan="6" class="text-center text-muted py-5"><i class="ph ph-users-slash fs-1 mb-2 opacity-25 d-block"></i><span style="font-size: 0.82rem;">Nenhum usuário cadastrado no sistema.</span></td></tr>`;

  const menuHTML = menuLateral(user, "/cadastro");

  return `
  <!DOCTYPE html>
  <html lang="pt-br">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Colaboradores & Usuários | Ecoflow</title>
    <link rel="icon" type="image/x-icon" href="/img/favicon.ico">
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
    <script src="https://unpkg.com/@phosphor-icons/web"></script>
    <style>
      :root {
        --bg-main: #151515;
        --surface-main: #1f1f1f;
        --surface-card: #242424;
        --surface-elevated: #2a2a2a;
        --accent: #08c068;
        --accent-hover: #06a055;
      }

      body { display: flex; height: 100vh; margin: 0; background-color: var(--bg-main); color: #ffffff; overflow: hidden; }
      .sidebar { width: 240px; background-color: var(--surface-main) !important; border-right: 1px solid rgba(255,255,255,0.05); color: white; padding: 20px; display: flex; flex-direction: column; }
      .content { flex: 1; padding: 20px 24px 64px 24px; overflow-y: auto; overflow-x: hidden; position: relative; background-color: var(--bg-main); }

      .bg-custom-dark { background-color: #2a2a2a !important; }
      .bg-custom-darker { background-color: #202020 !important; }
      .border-custom { border-color: rgba(255,255,255,0.08) !important; border-style: solid; border-width: 1px; }
      .text-accent { color: var(--accent) !important; }
      .text-dark { color: #151515 !important; }
      .text-muted { color: rgba(255,255,255,0.52) !important; }
      .cursor-pointer { cursor: pointer; }
      .tabular-nums { font-variant-numeric: tabular-nums; }

      .btn-primary, .btn-success { background-color: var(--accent); border-color: var(--accent); color: #151515; }
      .btn-primary:hover, .btn-success:hover, .btn-primary:active, .btn-success:active { background-color: var(--accent-hover) !important; border-color: var(--accent-hover) !important; color: #ffffff !important; }
      .btn-outline-secondary { color: rgba(255,255,255,0.72); border-color: rgba(255,255,255,0.14); }
      .btn-outline-secondary:hover { background-color: rgba(255,255,255,0.08); color: #fff; border-color: rgba(255,255,255,0.24); }

      .form-control, .form-select, .input-group-text { background-color: #1c1c1c; border: 1px solid rgba(255,255,255,0.1); color: #fff !important; font-size: 0.8rem; }
      .form-control:focus, .form-select:focus { background-color: #242424; border-color: var(--accent); color: #fff !important; box-shadow: 0 0 0 0.2rem rgba(8, 192, 104, 0.2); }
      .form-control::placeholder, input::placeholder, textarea::placeholder { color: rgba(255,255,255,0.4) !important; opacity: 1 !important; }
      .input-group-text { background-color: #242424; color: rgba(255,255,255,0.6) !important; }

      /* =====================================================================
         HERO SECTION + PARALLAX
      ===================================================================== */
      .usuarios-hero {
        position: relative;
        overflow: hidden;
        border-radius: 10px;
        border: 1px solid rgba(255,255,255,0.08);
        background-color: #1a1a1a;
        padding: 26px 26px 22px 26px;
        margin-bottom: 20px;
      }
      .hero-parallax-bg {
        position: absolute;
        top: -36px;
        left: 0;
        right: 0;
        bottom: -36px;
        z-index: 0;
        pointer-events: none;
        will-change: transform;
        transform: translate3d(0, 0, 0);
        background-color: #171717;
        background-image:
          radial-gradient(620px circle at 92% 12%, rgba(8, 192, 104, 0.22), transparent 62%),
          radial-gradient(460px circle at 8% 100%, rgba(13, 110, 253, 0.12), transparent 60%),
          linear-gradient(135deg, rgba(255,255,255,0.03) 0%, transparent 48%, rgba(8,192,104,0.05) 100%),
          radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1px);
        background-size: auto, auto, auto, 22px 22px;
      }
      .hero-gradient-mask {
        position: absolute;
        inset: 0;
        z-index: 1;
        pointer-events: none;
        background: linear-gradient(180deg, rgba(16,16,16,0.22) 0%, rgba(16,16,16,0.84) 100%);
      }
      .usuarios-hero-inner {
        position: relative;
        z-index: 2;
      }
      .hero-eyebrow {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 0.66rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--accent);
        background: rgba(8, 192, 104, 0.1);
        border: 1px solid rgba(8, 192, 104, 0.25);
        padding: 4px 10px;
        border-radius: 4px;
        margin-bottom: 10px;
      }
      .hero-title {
        font-size: 1.55rem;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: #fff;
        margin: 0 0 4px 0;
      }
      .hero-subtitle {
        font-size: 0.82rem;
        color: rgba(255,255,255,0.62);
        margin: 0;
      }
      .hero-kpi-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 10px;
        margin-top: 20px;
        padding-top: 16px;
        border-top: 1px solid rgba(255,255,255,0.08);
      }
      .hero-kpi-card {
        background: rgba(20, 20, 20, 0.7);
        border: 1px solid rgba(255,255,255,0.07);
        border-radius: 6px;
        padding: 12px 14px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        transition: border-color 0.2s ease, background-color 0.2s ease;
      }
      .hero-kpi-card:hover {
        border-color: rgba(8, 192, 104, 0.35);
        background: rgba(26, 26, 26, 0.86);
      }
      .hero-kpi-label {
        font-size: 0.68rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: rgba(255,255,255,0.5);
        display: block;
      }
      .hero-kpi-value {
        font-size: 1.08rem;
        font-weight: 700;
        color: #fff;
        line-height: 1.25;
      }
      .hero-kpi-sub {
        font-size: 0.68rem;
        color: rgba(255,255,255,0.48);
        display: block;
        margin-top: 2px;
      }
      .hero-kpi-icon {
        width: 34px;
        height: 34px;
        border-radius: 6px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 1.1rem;
        flex-shrink: 0;
        background: rgba(255,255,255,0.05);
        border: 1px solid rgba(255,255,255,0.06);
      }

      /* =====================================================================
         PAINEL DA TABELA & BARRA DE FILTROS
      ===================================================================== */
      .section-panel {
        background-color: var(--surface-main);
        border: 1px solid rgba(255,255,255,0.07);
        border-radius: 8px;
        overflow: hidden;
      }
      .section-toolbar {
        padding: 14px 18px;
        border-bottom: 1px solid rgba(255,255,255,0.07);
        background-color: #1c1c1c;
      }
      .filter-pill {
        background-color: #171717;
        border: 1px solid rgba(255,255,255,0.1);
        color: rgba(255,255,255,0.7);
        font-size: 0.72rem;
        font-weight: 600;
        padding: 4px 10px;
        border-radius: 4px;
        cursor: pointer;
        transition: border-color 0.16s ease, color 0.16s ease, background-color 0.16s ease;
      }
      .filter-pill:hover {
        border-color: rgba(8, 192, 104, 0.45);
        color: #fff;
      }
      .filter-pill.active {
        background-color: rgba(8, 192, 104, 0.16);
        border-color: var(--accent);
        color: var(--accent);
      }

      .table {
        --bs-table-bg: transparent;
        --bs-table-color: #fff;
        --bs-table-hover-bg: rgba(255,255,255,0.05);
        --bs-table-hover-color: #fff;
        color: #fff;
        margin-bottom: 0;
      }
      .table thead th {
        background-color: #1b1b1b !important;
        color: rgba(255,255,255,0.55) !important;
        border-bottom: 1px solid rgba(255,255,255,0.08) !important;
        font-weight: 600;
        font-size: 0.7rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .table tbody td {
        border-bottom: 1px solid rgba(255,255,255,0.05) !important;
        background-color: transparent !important;
        color: #fff !important;
      }
      .table-hover-row { transition: background-color 0.18s ease; }
      .table-hover-row:hover > td { background-color: rgba(255,255,255,0.04) !important; }

      .bank-logo-icon {
        width: 16px;
        height: 16px;
        object-fit: contain;
        border-radius: 3px;
        flex-shrink: 0;
        display: inline-block;
      }

      .erp-modal { border-radius: 10px; border: 1px solid rgba(255,255,255,0.1); background-color: #242424; color: #fff; box-shadow: 0 12px 32px rgba(0,0,0,0.55); }
      .erp-modal .modal-header { border-bottom: 1px solid rgba(255,255,255,0.08); background-color: #1b1b1b !important; }
      .erp-modal .modal-footer { border-top: 1px solid rgba(255,255,255,0.08); background-color: #1b1b1b !important; }

      .profile-upload-container {
        width: 92px;
        height: 92px;
        border-radius: 50%;
        overflow: hidden;
        background-color: #171717;
        border: 3px solid rgba(8,192,104,0.35);
        box-shadow: 0 4px 12px rgba(0,0,0,0.35);
        cursor: pointer;
      }
      .profile-upload-container img { width: 100%; height: 100%; object-fit: cover; }
      .profile-upload-overlay {
        position: absolute;
        bottom: 0; left: 0; right: 0; height: 36%;
        background: rgba(0,0,0,0.7);
        color: white; font-size: 0.65rem; font-weight: 600;
        opacity: 0; transition: opacity 0.2s ease;
      }
      .profile-upload-container:hover .profile-upload-overlay { opacity: 1; }

      .pagination .page-link { background-color: #1f1f1f; border-color: rgba(255,255,255,0.1); color: rgba(255,255,255,0.7); cursor: pointer; }
      .pagination .page-item.active .page-link { background-color: var(--accent); border-color: var(--accent); color: #151515 !important; font-weight: bold; }
      .pagination .page-link:hover { background-color: #2a2a2a; color: #fff; }
      .pagination .page-item.disabled .page-link { background-color: #171717; color: rgba(255,255,255,0.25); border-color: rgba(255,255,255,0.05); }

      .skeleton-dark {
        background: linear-gradient(90deg, rgba(255,255,255,0.04) 25%, rgba(255,255,255,0.08) 50%, rgba(255,255,255,0.04) 75%) !important;
        background-size: 200% 100% !important;
        animation: skeleton-loading-view 1.5s infinite linear !important;
        border-radius: 4px; color: transparent !important; border-color: transparent !important; box-shadow: none !important; pointer-events: none;
      }
      .skeleton-dark * { visibility: hidden !important; }
      .skeleton-text-view { height: 14px; width: 100%; margin-bottom: 8px; }
      .skeleton-btn-view { height: 24px; width: 54px; border-radius: 4px; display: inline-block; }
      .skeleton-avatar-view { height: 34px; width: 34px; border-radius: 50%; }
      @keyframes skeleton-loading-view {
        0% { background-position: 200% 0; }
        100% { background-position: -200% 0; }
      }

      .toast-timer { height: 4px; background: var(--accent); width: 100%; position: absolute; bottom: 0; left: 0; transform-origin: left; }
      .offcanvas { background-color: #1f1f1f !important; }

      @media (max-width: 1199.98px) {
        .hero-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (max-width: 767.98px) {
        body { flex-direction: column; }
        .sidebar { display: none; }
        .content { width: 100%; padding: 14px 14px 64px 14px; }
        .usuarios-hero { padding: 18px; }
        .hero-title { font-size: 1.25rem; }
        .hero-kpi-grid { grid-template-columns: 1fr; }
      }
    </style>
  </head>
  <body>
    <div class="sidebar d-none d-md-flex">
      <div class="text-center mb-4 mt-2">
        <img src="/img/logo-branca.png" alt="Logo da Empresa" class="img-fluid" style="max-width: 130px;">
      </div>
      <div class="flex-grow-1">${menuHTML}</div>
    </div>

    <div class="offcanvas offcanvas-start text-white" tabindex="-1" id="sidebarMenu">
      <div class="offcanvas-header border-bottom border-custom">
        <h5 class="offcanvas-title ms-2" style="font-size: 0.9rem;"><i class="ph ph-list text-muted me-2"></i> Menu</h5>
        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="offcanvas"></button>
      </div>
      <div class="offcanvas-body">
        <div class="text-center mb-4 mt-2">
          <img src="/img/logo.png" alt="Logo da Empresa" class="img-fluid" style="max-width:140px;">
        </div>
        ${menuHTML}
      </div>
    </div>

    <div class="content" id="mainScrollContent">

      <!-- HERO COM PARALLAX -->
      <section class="usuarios-hero shadow-sm">
        <div class="hero-parallax-bg" id="heroParallaxBg" aria-hidden="true"></div>
        <div class="hero-gradient-mask" aria-hidden="true"></div>

        <div class="usuarios-hero-inner">
          <div class="d-flex align-items-start justify-content-between flex-wrap gap-3">
            <div class="d-flex align-items-start gap-3">
              <button class="btn btn-sm btn-outline-secondary border-custom d-md-none mt-1" type="button" data-bs-toggle="offcanvas" data-bs-target="#sidebarMenu">
                <i class="ph ph-list text-white"></i>
              </button>
              <div>
                <span class="hero-eyebrow"><i class="ph-fill ph-users-three"></i> Administração · Acessos & Equipe</span>
                <h1 class="hero-title">Colaboradores & Usuários</h1>
                <p class="hero-subtitle">Gerencie contas de acesso, permissões de módulos, aceite de termos e dados bancários da equipe.</p>
              </div>
            </div>

            <div class="d-flex align-items-center flex-wrap gap-2">
              <button type="button" class="btn btn-sm btn-primary fw-bold px-3 shadow-sm" data-bs-toggle="modal" data-bs-target="#novoUsuarioModal">
                <i class="ph-bold ph-user-plus me-1"></i> Novo Usuário
              </button>
            </div>
          </div>

          <div class="hero-kpi-grid">
            <div class="hero-kpi-card cursor-pointer" onclick="aplicarAtalhoFiltro('todos')" title="Exibir todos os colaboradores">
              <div>
                <span class="hero-kpi-label">Total Cadastrado</span>
                <span class="hero-kpi-value tabular-nums">${listaUsuarios.length} pessoa(s)</span>
                <span class="hero-kpi-sub">${usuariosComLogin.length} com login · ${usuariosSemLogin.length} avulso(s)</span>
              </div>
              <span class="hero-kpi-icon text-accent"><i class="ph-fill ph-users"></i></span>
            </div>

            <div class="hero-kpi-card cursor-pointer" onclick="aplicarAtalhoFiltro('com_login')" title="Filtrar contas com acesso ao sistema">
              <div>
                <span class="hero-kpi-label">Acesso ao Sistema</span>
                <span class="hero-kpi-value tabular-nums text-info">${usuariosComLogin.length} conta(s)</span>
                <span class="hero-kpi-sub">${qtdAdmins} administrador(es)</span>
              </div>
              <span class="hero-kpi-icon text-info"><i class="ph-fill ph-shield-check"></i></span>
            </div>

            <div class="hero-kpi-card cursor-pointer" onclick="aplicarAtalhoFiltro('sem_login')" title="Filtrar equipe avulsa (sem login)">
              <div>
                <span class="hero-kpi-label">Equipe Avulsa</span>
                <span class="hero-kpi-value tabular-nums text-warning">${usuariosSemLogin.length} pessoa(s)</span>
                <span class="hero-kpi-sub">${qtdAvulsosComPix} PIX OK · ${qtdAvulsosSemPix} pendente(s)</span>
              </div>
              <span class="hero-kpi-icon text-warning"><i class="ph-fill ph-identification-badge"></i></span>
            </div>

            <div class="hero-kpi-card cursor-pointer"
                 data-bs-toggle="tooltip"
                 data-bs-placement="bottom"
                 data-bs-html="true"
                 title="${tooltipTermosHtml}"
                 onclick="aplicarAtalhoFiltro('termos_aceitos')">
              <div>
                <span class="hero-kpi-label">Termos Aceitos</span>
                <span class="hero-kpi-value tabular-nums text-accent">${qtdTermosAceitos} / ${usuariosComLogin.length}</span>
                <span class="hero-kpi-sub">${qtdTermosPendentes} pendente(s) · passe o mouse</span>
              </div>
              <span class="hero-kpi-icon text-accent"><i class="ph-fill ph-file-check"></i></span>
            </div>
          </div>
        </div>
      </section>

      <!-- PAINEL PRINCIPAL: FILTROS + TABELA DE USUÁRIOS -->
      <section class="section-panel shadow-sm mb-3" id="tabelaUsuariosPanel">
        <div class="section-toolbar">
          <div class="row g-2 align-items-center">
            <div class="col-12 col-lg-4">
              <div class="input-group input-group-sm">
                <span class="input-group-text border-custom border-end-0"><i class="ph ph-magnifying-glass text-muted"></i></span>
                <input type="text" id="searchInputUsuarios" class="form-control border-start-0 border-end-0" placeholder="Buscar por nome, e-mail, CPF, telefone, PIX ou #ID..." oninput="renderizarPaginacaoUsuarios(1)">
                <button class="btn btn-outline-secondary border-custom border-start-0 text-danger" type="button" onclick="limparBuscaUsuarios()" title="Limpar busca"><i class="ph ph-x"></i></button>
              </div>
            </div>

            <div class="col-6 col-md-3 col-lg-2">
              <select id="filtroAcessoUsuarios" class="form-select form-select-sm" onchange="sincronizarPillsEFiltrar()">
                <option value="todos">Acesso: Todos</option>
                <option value="com_login">Com Login</option>
                <option value="sem_login">Sem Login (Avulsos)</option>
              </select>
            </div>

            <div class="col-6 col-md-3 col-lg-2">
              <select id="filtroPerfilUsuarios" class="form-select form-select-sm" onchange="sincronizarPillsEFiltrar()">
                <option value="todos">Perfil: Todos</option>
                <optgroup label="Com Login">
                  <option value="admin">Administrador</option>
                  <option value="financeiro">Financeiro</option>
                  <option value="logistica">Logística</option>
                  <option value="motorista">Motorista</option>
                  <option value="design">Design</option>
                  <option value="producao">Produção</option>
                  <option value="comercial">Comercial</option>
                </optgroup>
                <optgroup label="Sem Login">
                  <option value="motorista_avulso">Mot. Avulso</option>
                  <option value="ajudante">Ajudante</option>
                  <option value="diarista">Diarista</option>
                </optgroup>
              </select>
            </div>

            <div class="col-6 col-md-3 col-lg-2">
              <select id="filtroStatusUsuarios" class="form-select form-select-sm" onchange="sincronizarPillsEFiltrar()">
                <option value="todos">Status: Todos</option>
                <option value="termos_aceitos">Termos: Aceitos</option>
                <option value="termos_pendentes">Termos: Pendentes</option>
                <option value="pix_ok">PIX: Cadastrado</option>
                <option value="pix_pendente">PIX: Pendente</option>
              </select>
            </div>

            <div class="col-6 col-md-3 col-lg-2">
              <select id="ordemUsuarios" class="form-select form-select-sm" onchange="renderizarPaginacaoUsuarios(1)">
                <option value="recentes">Ordem: Mais recentes</option>
                <option value="az">Ordem: Nome (A-Z)</option>
                <option value="za">Ordem: Nome (Z-A)</option>
                <option value="cargo">Ordem: Perfil</option>
              </select>
            </div>
          </div>

          <div class="d-flex align-items-center justify-content-between flex-wrap gap-2 mt-2 pt-2 border-top border-custom">
            <div class="d-flex align-items-center flex-wrap gap-1" id="atalhosFiltroUsuarios">
              <button type="button" class="filter-pill active" data-atalho="todos" onclick="aplicarAtalhoFiltro('todos')">Todos</button>
              <button type="button" class="filter-pill" data-atalho="com_login" onclick="aplicarAtalhoFiltro('com_login')">Com Login</button>
              <button type="button" class="filter-pill" data-atalho="sem_login" onclick="aplicarAtalhoFiltro('sem_login')">Sem Login</button>
              <button type="button" class="filter-pill" data-atalho="admins" onclick="aplicarAtalhoFiltro('admins')">Admins</button>
              <button type="button" class="filter-pill" data-atalho="termos_pendentes" onclick="aplicarAtalhoFiltro('termos_pendentes')">Termos Pendentes</button>
              <button type="button" class="filter-pill" data-atalho="pix_pendente" onclick="aplicarAtalhoFiltro('pix_pendente')">PIX Pendente</button>
            </div>

            <div class="d-flex align-items-center gap-2">
              <span id="resumoRegistrosText" class="text-muted tabular-nums" style="font-size: 0.72rem;">Exibindo registros...</span>
              <button type="button" class="btn btn-sm btn-link text-danger text-decoration-none p-0 fw-semibold" style="font-size: 0.72rem;" onclick="limparTodosFiltrosUsuarios()">
                <i class="ph ph-eraser me-1"></i>Limpar
              </button>
            </div>
          </div>
        </div>

        <div class="table-responsive" id="tabelaUsuariosResponsive">
          <table class="table table-sm align-middle mb-0" style="font-size: 0.8rem;">
            <thead>
              <tr>
                <th class="py-2 px-3">Colaborador</th>
                <th class="py-2 px-3">Contato / Acesso</th>
                <th class="py-2 px-3">Perfil</th>
                <th class="py-2 px-3">Módulos / Dados Bancários</th>
                <th class="py-2 px-3 text-center">Termos</th>
                <th class="py-2 px-3 text-end" style="width: 96px;">Ações</th>
              </tr>
            </thead>
            <tbody class="border-top-0" id="tabelaUsuariosBody">
              ${linhas}
            </tbody>
          </table>
        </div>
      </section>

      <div id="paginacaoUsuariosContainer" class="d-flex flex-column align-items-center justify-content-center mt-3 gap-2 text-white-50 small w-100">
        <nav><ul class="pagination pagination-sm mb-0 shadow-sm" id="listaPaginasUl"></ul></nav>
      </div>
    </div>

    <!-- MODAL NOVO USUÁRIO -->
    <div class="modal fade" id="novoUsuarioModal" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
        <form method="POST" action="/usuarios/novo" enctype="multipart/form-data" class="modal-content erp-modal shadow-lg border-0" autocomplete="off" onsubmit="prepararSubmissaoSimples(event, this, 'Cadastro Realizado!')">
          <div class="modal-header border-custom text-white py-3">
            <h6 class="modal-title fw-bold" style="font-size: 0.88rem;"><i class="ph-fill ph-user-plus text-accent me-2"></i> Adicionar Colaborador</h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body text-sm p-4 bg-custom-dark">
            <div class="row g-3 bg-custom-darker p-3 rounded border border-custom">
              <div class="col-12 text-center mb-1">
                <label class="form-label text-muted mb-2 fw-bold d-block" style="font-size:0.74rem;">Foto (Opcional)</label>
                <div class="profile-upload-container position-relative mx-auto" onclick="document.getElementById('uploadFotoNovo').click()" title="Escolher Foto">
                  <img id="previewFotoNovo" data-default-src="https://ui-avatars.com/api/?name=Novo+Registro&background=1f1f1f&color=08c068&size=120" src="https://ui-avatars.com/api/?name=Novo+Registro&background=1f1f1f&color=08c068&size=120" alt="Novo">
                  <div class="profile-upload-overlay d-flex align-items-center justify-content-center">
                    <span><i class="ph-fill ph-camera me-1"></i> Escolher</span>
                  </div>
                </div>
                <input type="file" name="foto" id="uploadFotoNovo" class="d-none" accept="image/*" onchange="previewImage(this, 'previewFotoNovo')">
              </div>

              <div class="col-12 col-md-6">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.74rem;">Nome Completo</label>
                <input type="text" name="nome" class="form-control form-control-sm" required placeholder="Ex: João da Silva" autocomplete="off">
              </div>

              <div class="col-12 col-md-6">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.74rem;">Perfil / Tipo de Cadastro</label>
                <select name="tipo_usuario" class="form-select form-select-sm text-white" onchange="toggleRoleFields(this, true)" required>
                  <optgroup label="Acesso ao Sistema">
                    <option value="admin">Administrador</option>
                    <option value="financeiro">Financeiro</option>
                    <option value="motorista" selected>Motorista</option>
                    <option value="design">Design</option>
                    <option value="logistica">Logística</option>
                    <option value="producao">Produção</option>
                    <option value="comercial">Comercial</option>
                  </optgroup>
                  <optgroup label="Colaboradores (Sem Login)">
                    <option value="motorista_avulso">Motorista Avulso</option>
                    <option value="ajudante">Ajudante</option>
                    <option value="diarista">Diarista</option>
                  </optgroup>
                </select>
              </div>

              <div class="col-12 login-field">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.74rem;">E-mail de Acesso</label>
                <input type="email" name="email" class="form-control form-control-sm" required placeholder="email@ecoflow.com" autocomplete="new-password">
              </div>
              <div class="col-12 col-md-6 login-field">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.74rem;">Senha</label>
                <div class="input-group input-group-sm">
                  <input type="password" name="senha" id="senhaNovo" class="form-control border-end-0" required placeholder="••••••••" autocomplete="new-password">
                  <button class="btn btn-outline-secondary bg-custom-darker border-custom border-start-0" type="button" onclick="togglePassword('senhaNovo', this)">
                    <i class="ph ph-eye text-muted"></i>
                  </button>
                </div>
              </div>
              <div class="col-12 col-md-6 login-field">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.74rem;">Confirmar Senha</label>
                <div class="input-group input-group-sm">
                  <input type="password" name="confirma_senha" id="confirmaSenhaNovo" class="form-control border-end-0" required placeholder="••••••••" autocomplete="new-password">
                  <button class="btn btn-outline-secondary bg-custom-darker border-custom border-start-0" type="button" onclick="togglePassword('confirmaSenhaNovo', this)">
                    <i class="ph ph-eye text-muted"></i>
                  </button>
                </div>
              </div>

              <div class="col-12 login-field modulos-field mt-3">
                <h6 class="fw-bold text-muted mb-2 border-bottom border-custom pb-2" style="font-size:0.76rem;"><i class="ph-fill ph-shield-check text-accent me-1"></i> Controle de Módulos (Acessos)</h6>
                <div class="row g-2">
                  ${allModules
                    .map((mod) => {
                      const checkedDefault = (defaultModulesByRole.motorista || []).includes(mod.id) ? "checked" : "";
                      return `
                      <div class="col-6">
                        <div class="form-check form-switch mb-1 d-flex align-items-center gap-2" style="padding-left: 0;">
                          <input class="form-check-input cursor-pointer m-0 border-custom" type="checkbox" name="modulos" value="${mod.id}" id="mod_novo_${mod.id}" ${checkedDefault} style="width: 28px; height: 14px;">
                          <label class="form-check-label text-white cursor-pointer m-0 text-truncate" for="mod_novo_${mod.id}" style="font-size: 0.74rem;">${mod.label}</label>
                        </div>
                      </div>`;
                    })
                    .join("")}
                </div>
              </div>

              <div class="col-12 col-md-6 no-login-field" style="display: none;">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.74rem;">CPF</label>
                <input type="text" name="cpf" class="form-control form-control-sm" placeholder="000.000.000-00" autocomplete="off" oninput="this.value = maskCPF(this.value)">
              </div>
              <div class="col-12 col-md-6 no-login-field" style="display: none;">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.74rem;">Telefone</label>
                <input type="text" name="telefone" class="form-control form-control-sm" placeholder="(00) 0 0000-0000" autocomplete="off" oninput="this.value = maskPhone(this.value)">
              </div>
              <div class="col-12 col-md-6 no-login-field" style="display: none;">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.74rem;">Chave PIX</label>
                <input type="text" name="pix" class="form-control form-control-sm" placeholder="Chave do recebedor" autocomplete="off">
              </div>
              <div class="col-12 col-md-6 no-login-field" style="display: none;">
                <label class="form-label text-muted mb-1 fw-bold" style="font-size:0.74rem;">Banco</label>
                <input type="text" name="banco" class="form-control form-control-sm" placeholder="Ex: Nubank, Inter, Caixa..." autocomplete="off">
              </div>
            </div>
          </div>
          <div class="modal-footer border-custom d-flex flex-nowrap">
            <button type="button" class="btn btn-sm btn-outline-secondary text-white w-100" data-bs-dismiss="modal">Cancelar</button>
            <button type="submit" class="btn btn-sm btn-primary w-100 fw-bold text-dark"><i class="ph-bold ph-check me-1"></i> Salvar</button>
          </div>
        </form>
      </div>
    </div>

    <!-- TOASTS -->
    <div class="toast-container position-fixed bottom-0 end-0 p-4" style="z-index: 2050;">
      <div id="sucessoToast" class="toast shadow-lg border-0 bg-custom-darker text-white overflow-hidden position-relative" style="border: 1px solid rgba(8,192,104,0.3) !important;" role="alert" aria-live="assertive" aria-atomic="true">
        <div class="toast-header bg-transparent border-bottom-0 pb-0 pt-3 px-3 text-white d-flex justify-content-between">
          <div>
            <i class="ph-fill ph-check-circle fs-5 me-2 text-accent" id="sucessoIcon"></i>
            <strong class="fs-6" id="sucessoTitulo">Concluído!</strong>
          </div>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast"></button>
        </div>
        <div class="toast-body pt-1 pb-4 px-3 position-relative">
          <p class="text-white mb-0" style="font-size:0.8rem; opacity: 0.8;" id="sucessoSub">Operação realizada com sucesso.</p>
        </div>
        <div class="toast-timer position-absolute bottom-0 start-0" id="sucessoTimer" style="display: none; height: 4px; background: #08c068;"></div>
      </div>

      <div id="erroToast" class="toast shadow-lg border-0 bg-custom-darker text-white overflow-hidden position-relative" style="border: 1px solid rgba(220,53,69,0.3) !important;" role="alert" aria-live="assertive" aria-atomic="true">
        <div class="toast-header bg-transparent border-bottom-0 pb-0 pt-3 px-3 text-white d-flex justify-content-between">
          <div>
            <i class="ph-fill ph-x-circle fs-5 me-2 text-danger"></i>
            <strong class="fs-6" id="erroTitulo">Erro!</strong>
          </div>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast"></button>
        </div>
        <div class="toast-body pt-1 pb-4 px-3 position-relative">
          <p class="text-white mb-0" style="font-size:0.8rem; opacity: 0.8;" id="erroSub">Ocorreu um erro ao processar.</p>
        </div>
        <div class="toast-timer position-absolute bottom-0 start-0 bg-danger" id="erroTimer" style="display: none; height: 4px;"></div>
      </div>
    </div>

    ${listaModais.join("")}
    ${termosHTML}

    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js"></script>
    <script src="./script/checkLogin.js"></script>

    <script>
      const defaultModulesMap = {
        admin: ${JSON.stringify(allModules.map((m) => m.id))},
        logistica: ['producao', 'veiculos', 'checklist', 'rotas', 'caderno', 'envios', 'workspaces', 'clientes', 'downloads'],
        motorista: ['checklist', 'rotas'],
        financeiro: ['precos', 'chapas', 'entradas_saidas', 'producao', 'caderno', 'envios', 'diaristas', 'pagamentos', 'workspaces', 'clientes', 'downloads'],
        design: ['propostas', 'gabaritos', 'workspaces', 'facas', 'qr_codes', 'downloads'],
        producao: ['chapas', 'facas', 'workspaces'],
        comercial: ['precos', 'chapas', 'workspaces']
      };

      // =======================================================================
      // PARALLAX SUAVE NO HERO
      // =======================================================================
      const heroParallaxState = { targetY: 0, currentY: 0, rafId: null, bound: false };

      function atualizarParallaxHero(imediato = false) {
        const scroller = document.getElementById('mainScrollContent');
        const bg = document.getElementById('heroParallaxBg');
        if (!scroller || !bg) return;

        heroParallaxState.targetY = Math.min(34, scroller.scrollTop * 0.24);

        if (imediato) {
          heroParallaxState.currentY = heroParallaxState.targetY;
          bg.style.transform = 'translate3d(0, ' + heroParallaxState.currentY.toFixed(2) + 'px, 0)';
          return;
        }

        if (!heroParallaxState.rafId) {
          const animar = () => {
            const bgAtual = document.getElementById('heroParallaxBg');
            if (!bgAtual) { heroParallaxState.rafId = null; return; }
            const dy = heroParallaxState.targetY - heroParallaxState.currentY;
            heroParallaxState.currentY += dy * 0.16;
            bgAtual.style.transform = 'translate3d(0, ' + heroParallaxState.currentY.toFixed(2) + 'px, 0)';
            if (Math.abs(dy) > 0.15) {
              heroParallaxState.rafId = window.requestAnimationFrame(animar);
            } else {
              heroParallaxState.currentY = heroParallaxState.targetY;
              bgAtual.style.transform = 'translate3d(0, ' + heroParallaxState.currentY.toFixed(2) + 'px, 0)';
              heroParallaxState.rafId = null;
            }
          };
          heroParallaxState.rafId = window.requestAnimationFrame(animar);
        }
      }

      function iniciarParallaxHero() {
        const scroller = document.getElementById('mainScrollContent');
        if (!scroller || heroParallaxState.bound) return;
        heroParallaxState.bound = true;
        scroller.addEventListener('scroll', () => atualizarParallaxHero(false), { passive: true });
        atualizarParallaxHero(true);
      }

      // =======================================================================
      // TOOLTIPS & CÓPIA RÁPIDA
      // =======================================================================
      function initTooltips() {
        document.querySelectorAll('[data-bs-toggle="tooltip"]').forEach(el => {
          const old = bootstrap.Tooltip.getInstance(el);
          if (old) old.dispose();
          new bootstrap.Tooltip(el);
        });
      }

      function copiarTextoRapido(texto, rotulo) {
        if (!texto) return;
        navigator.clipboard.writeText(texto)
          .then(() => mostrarToast('sucesso', 'Copiado!', (rotulo || 'Dado') + ' copiado para a área de transferência.'))
          .catch(() => mostrarToast('erro', 'Aviso', 'Não foi possível copiar automaticamente.'));
      }

      // =======================================================================
      // FILTROS COMBINADOS, ORDENAÇÃO E PAGINAÇÃO
      // =======================================================================
      let paginaAtual = 1;
      const limitePorPagina = 12;

      function atualizarPillAtivo(chave) {
        document.querySelectorAll('#atalhosFiltroUsuarios .filter-pill').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.atalho === chave);
        });
      }

      function aplicarAtalhoFiltro(atalho) {
        const selAcesso = document.getElementById('filtroAcessoUsuarios');
        const selPerfil = document.getElementById('filtroPerfilUsuarios');
        const selStatus = document.getElementById('filtroStatusUsuarios');

        if (selAcesso) selAcesso.value = 'todos';
        if (selPerfil) selPerfil.value = 'todos';
        if (selStatus) selStatus.value = 'todos';

        if (atalho === 'com_login' && selAcesso) selAcesso.value = 'com_login';
        else if (atalho === 'sem_login' && selAcesso) selAcesso.value = 'sem_login';
        else if (atalho === 'admins' && selPerfil) selPerfil.value = 'admin';
        else if (atalho === 'termos_aceitos' && selStatus) selStatus.value = 'termos_aceitos';
        else if (atalho === 'termos_pendentes' && selStatus) selStatus.value = 'termos_pendentes';
        else if (atalho === 'pix_pendente' && selStatus) selStatus.value = 'pix_pendente';

        atualizarPillAtivo(atalho);
        renderizarPaginacaoUsuarios(1);
      }

      function sincronizarPillsEFiltrar() {
        const acesso = document.getElementById('filtroAcessoUsuarios')?.value || 'todos';
        const perfil = document.getElementById('filtroPerfilUsuarios')?.value || 'todos';
        const status = document.getElementById('filtroStatusUsuarios')?.value || 'todos';

        let pill = '';
        if (acesso === 'todos' && perfil === 'todos' && status === 'todos') pill = 'todos';
        else if (acesso === 'com_login' && perfil === 'todos' && status === 'todos') pill = 'com_login';
        else if (acesso === 'sem_login' && perfil === 'todos' && status === 'todos') pill = 'sem_login';
        else if (acesso === 'todos' && perfil === 'admin' && status === 'todos') pill = 'admins';
        else if (acesso === 'todos' && perfil === 'todos' && status === 'termos_pendentes') pill = 'termos_pendentes';
        else if (acesso === 'todos' && perfil === 'todos' && status === 'pix_pendente') pill = 'pix_pendente';

        atualizarPillAtivo(pill);
        renderizarPaginacaoUsuarios(1);
      }

      function limparBuscaUsuarios() {
        const input = document.getElementById('searchInputUsuarios');
        if (input) {
          input.value = '';
          renderizarPaginacaoUsuarios(1);
          input.focus();
        }
      }

      function limparTodosFiltrosUsuarios() {
        const input = document.getElementById('searchInputUsuarios');
        const selAcesso = document.getElementById('filtroAcessoUsuarios');
        const selPerfil = document.getElementById('filtroPerfilUsuarios');
        const selStatus = document.getElementById('filtroStatusUsuarios');
        const selOrdem = document.getElementById('ordemUsuarios');

        if (input) input.value = '';
        if (selAcesso) selAcesso.value = 'todos';
        if (selPerfil) selPerfil.value = 'todos';
        if (selStatus) selStatus.value = 'todos';
        if (selOrdem) selOrdem.value = 'recentes';

        atualizarPillAtivo('todos');
        renderizarPaginacaoUsuarios(1);
      }

      function renderizarPaginacaoUsuarios(pg = 1) {
        paginaAtual = pg;
        const tbody = document.getElementById('tabelaUsuariosBody');
        if (!tbody) return;

        const termoBusca = (document.getElementById('searchInputUsuarios')?.value || '').toLowerCase().trim();
        const filtroAcesso = document.getElementById('filtroAcessoUsuarios')?.value || 'todos';
        const filtroPerfil = document.getElementById('filtroPerfilUsuarios')?.value || 'todos';
        const filtroStatus = document.getElementById('filtroStatusUsuarios')?.value || 'todos';
        const ordem = document.getElementById('ordemUsuarios')?.value || 'recentes';

        const linhas = Array.from(tbody.querySelectorAll('.usuario-row-item'));

        // Ordena as linhas no DOM
        linhas.sort((a, b) => {
          const idA = parseInt(a.dataset.id || '0', 10);
          const idB = parseInt(b.dataset.id || '0', 10);
          const nomeA = a.dataset.nome || '';
          const nomeB = b.dataset.nome || '';
          const roleA = a.dataset.role || '';
          const roleB = b.dataset.role || '';

          if (ordem === 'az') return nomeA.localeCompare(nomeB, 'pt-BR');
          if (ordem === 'za') return nomeB.localeCompare(nomeA, 'pt-BR');
          if (ordem === 'cargo') return roleA.localeCompare(roleB, 'pt-BR') || nomeA.localeCompare(nomeB, 'pt-BR');
          return idB - idA;
        });
        linhas.forEach(tr => tbody.appendChild(tr));

        // Filtra combinando busca + selects
        const filtradas = [];
        linhas.forEach(linha => {
          const metadados = (linha.getAttribute('data-search') || '').toLowerCase();
          const acesso = linha.dataset.acesso || '';
          const role = linha.dataset.role || '';
          const termos = linha.dataset.termos || '';
          const pix = linha.dataset.pix || '';

          let ok = true;
          if (termoBusca && !metadados.includes(termoBusca)) ok = false;
          if (ok && filtroAcesso !== 'todos' && acesso !== filtroAcesso) ok = false;
          if (ok && filtroPerfil !== 'todos' && role !== filtroPerfil) ok = false;
          if (ok && filtroStatus === 'termos_aceitos' && termos !== 'aceito') ok = false;
          if (ok && filtroStatus === 'termos_pendentes' && termos !== 'pendente') ok = false;
          if (ok && filtroStatus === 'pix_ok' && pix !== 'ok') ok = false;
          if (ok && filtroStatus === 'pix_pendente' && pix !== 'pendente') ok = false;

          if (ok) {
            filtradas.push(linha);
          } else {
            linha.style.display = 'none';
          }
        });

        const idNoMatches = 'row-no-matches-usuarios';
        const oldNoMatches = document.getElementById(idNoMatches);
        if (oldNoMatches) oldNoMatches.remove();

        const totalRegistros = filtradas.length;
        if (totalRegistros === 0) {
          if (linhas.length > 0) {
            tbody.insertAdjacentHTML(
              'beforeend',
              \`<tr id="\${idNoMatches}"><td colspan="6" class="text-center text-muted py-5"><i class="ph ph-magnifying-glass-minus fs-1 mb-2 opacity-25 d-block"></i><span style="font-size: 0.82rem;">Nenhum colaborador corresponde aos filtros selecionados.</span></td></tr>\`
            );
          }
          renderizarControlesPaginacao(0, 0, 0, 0);
          return;
        }

        const totalPaginas = Math.max(1, Math.ceil(totalRegistros / limitePorPagina));
        if (paginaAtual > totalPaginas) paginaAtual = totalPaginas;
        if (paginaAtual < 1) paginaAtual = 1;

        const inicio = (paginaAtual - 1) * limitePorPagina;
        const fim = inicio + limitePorPagina;

        filtradas.forEach((linha, idx) => {
          linha.style.display = idx >= inicio && idx < fim ? '' : 'none';
        });

        renderizarControlesPaginacao(totalPaginas, totalRegistros, inicio + 1, Math.min(fim, totalRegistros));
      }

      function renderizarControlesPaginacao(totalPaginas, totalRegistros, exibInicio, exibFim) {
        const ul = document.getElementById('listaPaginasUl');
        const infoText = document.getElementById('resumoRegistrosText');

        if (infoText) {
          infoText.innerText = totalRegistros > 0
            ? \`Exibindo \${exibInicio}–\${exibFim} de \${totalRegistros} colaborador(es)\`
            : '0 registros encontrados';
        }

        if (!ul) return;
        if (totalPaginas <= 1) { ul.innerHTML = ''; return; }

        let liHtml = \`<li class="page-item \${paginaAtual === 1 ? 'disabled' : ''}"><a class="page-link" onclick="renderizarPaginacaoUsuarios(\${paginaAtual - 1})">«</a></li>\`;

        const addBotaoPagina = (num) => {
          liHtml += \`<li class="page-item \${paginaAtual === num ? 'active' : ''}"><a class="page-link" onclick="renderizarPaginacaoUsuarios(\${num})">\${num}</a></li>\`;
        };
        const addReticencias = () => {
          liHtml += '<li class="page-item disabled"><a class="page-link">...</a></li>';
        };

        if (totalPaginas <= 7) {
          for (let i = 1; i <= totalPaginas; i++) addBotaoPagina(i);
        } else {
          addBotaoPagina(1);
          if (paginaAtual > 3) addReticencias();

          let limInf = Math.max(2, paginaAtual - 1);
          let limSup = Math.min(totalPaginas - 1, paginaAtual + 1);
          if (paginaAtual <= 2) limSup = 3;
          if (paginaAtual >= totalPaginas - 1) limInf = totalPaginas - 2;

          for (let i = limInf; i <= limSup; i++) addBotaoPagina(i);

          if (paginaAtual < totalPaginas - 2) addReticencias();
          addBotaoPagina(totalPaginas);
        }

        liHtml += \`<li class="page-item \${paginaAtual === totalPaginas ? 'disabled' : ''}"><a class="page-link" onclick="renderizarPaginacaoUsuarios(\${paginaAtual + 1})">»</a></li>\`;
        ul.innerHTML = liHtml;
      }

      // =======================================================================
      // MÁSCARAS & CONTROLE DE CAMPOS POR PERFIL
      // =======================================================================
      function maskPhone(v) {
        v = String(v || '').replace(/\\D/g, '');
        if (v.length > 11) v = v.slice(0, 11);
        if (v.length > 10) return v.replace(/^(\\d{2})(\\d{1})(\\d{4})(\\d{4}).*/, '($1) $2 $3-$4');
        if (v.length > 6) return v.replace(/^(\\d{2})(\\d{4})(\\d{0,4}).*/, '($1) $2-$3');
        if (v.length > 2) return v.replace(/^(\\d{2})(\\d{0,5})/, '($1) $2');
        if (v.length > 0) return v.replace(/^(\\d*)/, '($1');
        return v;
      }

      function maskCPF(v) {
        v = String(v || '').replace(/\\D/g, '');
        if (v.length > 11) v = v.slice(0, 11);
        if (v.length > 9) return v.replace(/^(\\d{3})(\\d{3})(\\d{3})(\\d{2}).*/, '$1.$2.$3-$4');
        if (v.length > 6) return v.replace(/^(\\d{3})(\\d{3})(\\d{0,3}).*/, '$1.$2.$3');
        if (v.length > 3) return v.replace(/^(\\d{3})(\\d{0,3})/, '$1.$2');
        return v;
      }

      function toggleRoleFields(selectEl, isUserInteraction = false) {
        const form = selectEl.closest('form');
        if (!form) return;
        const isNoLogin = ['motorista_avulso', 'ajudante', 'diarista'].includes(selectEl.value);

        const loginFields = form.querySelectorAll('.login-field');
        const noLoginFields = form.querySelectorAll('.no-login-field');

        const emailInput = form.querySelector('input[name="email"]');
        const senhaInput = form.querySelector('input[name="senha"]');
        const confirmaInput = form.querySelector('input[name="confirma_senha"]');

        if (isNoLogin) {
          loginFields.forEach(el => { el.style.display = 'none'; });
          noLoginFields.forEach(el => { el.style.display = ''; });

          if (emailInput) emailInput.removeAttribute('required');
          if (senhaInput && form.action.includes('/novo')) senhaInput.removeAttribute('required');
          if (confirmaInput && form.action.includes('/novo')) confirmaInput.removeAttribute('required');
        } else {
          loginFields.forEach(el => { el.style.display = ''; });
          noLoginFields.forEach(el => { el.style.display = 'none'; });

          if (emailInput) emailInput.setAttribute('required', 'true');
          if (form.action.includes('/novo')) {
            if (senhaInput) senhaInput.setAttribute('required', 'true');
            if (confirmaInput) confirmaInput.setAttribute('required', 'true');
          }
        }

        if (isUserInteraction) {
          const defMods = defaultModulesMap[selectEl.value] || [];
          form.querySelectorAll('input[name="modulos"]').forEach(chk => {
            chk.checked = defMods.includes(chk.value);
          });
        }
      }

      function initRoleToggles() {
        document.querySelectorAll('select[name="tipo_usuario"]').forEach(select => {
          toggleRoleFields(select, false);
        });
      }

      function togglePassword(inputId, btn) {
        const input = document.getElementById(inputId);
        const icon = btn && btn.querySelector('i');
        if (!input || !icon) return;
        if (input.type === 'password') {
          input.type = 'text';
          icon.classList.remove('ph-eye');
          icon.classList.add('ph-eye-slash');
        } else {
          input.type = 'password';
          icon.classList.remove('ph-eye-slash');
          icon.classList.add('ph-eye');
        }
      }

      function validarSenhaConfirmacao(form) {
        const tipoUsuarioSelect = form.querySelector('select[name="tipo_usuario"]');
        if (!tipoUsuarioSelect) return true;
        if (['motorista_avulso', 'ajudante', 'diarista'].includes(tipoUsuarioSelect.value)) return true;

        const senha = form.querySelector('input[name="senha"]');
        const confirma = form.querySelector('input[name="confirma_senha"]');
        if (senha && confirma && senha.value !== confirma.value) return false;
        return true;
      }

      function previewImage(inputElement, imgId) {
        if (inputElement.files && inputElement.files[0]) {
          const reader = new FileReader();
          reader.onload = function(e) {
            const img = document.getElementById(imgId);
            if (img) img.src = e.target.result;
          };
          reader.readAsDataURL(inputElement.files[0]);
        }
      }

      // =======================================================================
      // SKELETON, TOAST E SUBMISSÃO AJAX
      // =======================================================================
      function gerarSkeletonTabela(quantidade = 5) {
        let html = '';
        for (let i = 0; i < quantidade; i++) {
          html += \`
          <tr class="align-middle" style="height: 56px;">
            <td class="py-2 px-3">
              <div class="d-flex align-items-center">
                <div class="skeleton-dark skeleton-avatar-view me-2 flex-shrink-0"></div>
                <div class="skeleton-dark skeleton-text-view" style="width: 130px; margin: 0; height: 12px;"></div>
              </div>
            </td>
            <td class="py-2 px-3"><div class="skeleton-dark skeleton-text-view" style="width: 160px; margin: 0; height: 12px;"></div></td>
            <td class="py-2 px-3"><div class="skeleton-dark skeleton-text-view" style="width: 80px; margin: 0; height: 14px;"></div></td>
            <td class="py-2 px-3"><div class="skeleton-dark skeleton-text-view" style="width: 120px; margin: 0; height: 12px;"></div></td>
            <td class="py-2 px-3 text-center"><div class="skeleton-dark skeleton-text-view" style="width: 65px; margin: 0 auto; height: 14px;"></div></td>
            <td class="text-end py-2 px-3"><div class="skeleton-dark skeleton-btn-view"></div></td>
          </tr>\`;
        }
        return html;
      }

      function mostrarSkeletonGlobais() {
        const panel = document.getElementById('tabelaUsuariosPanel');
        if (!panel || document.getElementById('skeleton-temp-container')) return;

        const skeletonHTML = \`
          <div id="skeleton-temp-container" class="section-panel shadow-sm mb-3">
            <div class="table-responsive">
              <table class="table table-sm align-middle mb-0">
                <thead>
                  <tr>
                    <th class="py-2 px-3">Colaborador</th>
                    <th class="py-2 px-3">Contato / Acesso</th>
                    <th class="py-2 px-3">Perfil</th>
                    <th class="py-2 px-3">Módulos / Dados Bancários</th>
                    <th class="py-2 px-3 text-center">Termos</th>
                    <th class="py-2 px-3 text-end">Ações</th>
                  </tr>
                </thead>
                <tbody>\${gerarSkeletonTabela(6)}</tbody>
              </table>
            </div>
          </div>\`;

        panel.style.display = 'none';
        panel.insertAdjacentHTML('beforebegin', skeletonHTML);
      }

      function ocultarSkeletonGlobais() {
        const tempSkeleton = document.getElementById('skeleton-temp-container');
        if (tempSkeleton) tempSkeleton.remove();
        const panel = document.getElementById('tabelaUsuariosPanel');
        if (panel) panel.style.display = '';
      }

      function mostrarToast(tipo, titulo, mensagem) {
        const toastEl = document.getElementById(tipo === 'sucesso' ? 'sucessoToast' : 'erroToast');
        if (toastEl) {
          document.getElementById(tipo === 'sucesso' ? 'sucessoTitulo' : 'erroTitulo').innerText = titulo;
          document.getElementById(tipo === 'sucesso' ? 'sucessoSub' : 'erroSub').innerText = mensagem;

          const timerEl = document.getElementById(tipo === 'sucesso' ? 'sucessoTimer' : 'erroTimer');
          if (timerEl) {
            timerEl.style.display = 'block';
            timerEl.style.animation = 'none';
            timerEl.offsetHeight;
            timerEl.style.animation = 'shrinkToast 5s linear forwards';
          }

          const oldInstance = bootstrap.Toast.getInstance(toastEl);
          if (oldInstance) oldInstance.dispose();
          new bootstrap.Toast(toastEl, { autohide: true, delay: 5000 }).show();
        }
      }

      let isSubmitting = false;

      async function prepararSubmissaoSimples(event, form, defaultMsg) {
        event.preventDefault();

        if (!validarSenhaConfirmacao(form)) {
          mostrarToast('erro', 'Atenção', 'As senhas inseridas não coincidem!');
          return;
        }
        if (!form.checkValidity()) {
          form.reportValidity();
          return;
        }
        if (isSubmitting) return;

        const modalEl = form.closest('.modal');
        if (modalEl) {
          const modal = bootstrap.Modal.getInstance(modalEl) || bootstrap.Modal.getOrCreateInstance(modalEl);
          modal.hide();
        }

        document.querySelectorAll('.modal-backdrop').forEach(b => b.remove());
        document.body.classList.remove('modal-open');
        document.body.style = '';

        mostrarSkeletonGlobais();
        isSubmitting = true;

        try {
          const formData = new FormData(form);
          const response = await fetch(form.action, {
            method: form.method || 'POST',
            body: formData
          });

          if (response.ok) {
            const html = await response.text();
            const doc = new DOMParser().parseFromString(html, 'text/html');

            const oldContent = document.querySelector('.content');
            const newContent = doc.querySelector('.content');
            if (oldContent && newContent) oldContent.innerHTML = newContent.innerHTML;

            const staticModals = ['novoUsuarioModal', 'sidebarMenu', 'modalFotoPerfil', 'modalMeuPerfil'];
            document.querySelectorAll('.modal').forEach(m => {
              if (!staticModals.includes(m.id)) m.remove();
            });
            doc.querySelectorAll('.modal').forEach(m => {
              if (!staticModals.includes(m.id)) document.body.appendChild(m.cloneNode(true));
            });

            form.reset();
            const previewImg = form.querySelector('img[id^="previewFoto"]');
            if (previewImg) {
              previewImg.src = previewImg.dataset.defaultSrc || 'https://ui-avatars.com/api/?name=Novo+Registro&background=1f1f1f&color=08c068&size=120';
            }

            initRoleToggles();
            initTooltips();
            atualizarParallaxHero(true);
            renderizarPaginacaoUsuarios(1);

            const responseUrl = new URL(response.url);
            let finalMsg = defaultMsg;
            if (responseUrl.searchParams.has('sucesso')) finalMsg = 'Novo colaborador adicionado ao sistema.';
            if (responseUrl.searchParams.has('editado')) finalMsg = 'As informações foram salvas.';
            if (responseUrl.searchParams.has('excluido')) finalMsg = 'O registro foi removido com sucesso.';

            mostrarToast('sucesso', 'Concluído!', finalMsg);
          } else {
            mostrarToast('erro', 'Erro', 'Não foi possível salvar os dados no servidor.');
          }
        } catch (err) {
          mostrarToast('erro', 'Falha de Conexão', 'Verifique a sua rede e tente novamente.');
        } finally {
          isSubmitting = false;
          ocultarSkeletonGlobais();
        }
      }

      document.addEventListener('DOMContentLoaded', () => {
        iniciarParallaxHero();
        initRoleToggles();
        initTooltips();
        renderizarPaginacaoUsuarios(1);
      });
    </script>
  </body>
  </html>
  `;
}

module.exports = cadastroView;