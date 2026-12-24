// app.js
require("dotenv").config();
const express = require("express");
const session = require("express-session");
const http = require("http");
const bodyParser = require("body-parser");
const path = require("path");
const MySQLStore = require("express-mysql-session")(session);
const { notFoundHandler, globalErrorHandler } = require("./middlewares/errorHandler");

const db = require("./db");

const { Server } = require("socket.io");
const app = express();
const PORT = process.env.PORT || 3000;

const server = http.createServer(app);

app.use(express.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public"));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Cria o armazenador de sessões aproveitando o seu pool de conexão existente
const sessionStore = new MySQLStore({
    clearExpired: true, // Limpa automaticamente sessões velhas do banco
    checkExpirationInterval: 900000, // Limpa a cada 15 minutos
    expiration: 1000 * 60 * 60 * 12 // Duração de 12 horas
}, db.promise()); // Usa a mesma promessa de conexão do banco

// Configuração da sessão atualizada
const sessionMiddleware = session({
    key: 'ecoflow_cookie',
    secret: process.env.SESSION_SECRET || 'secret_dev',
    store: sessionStore, // Define o MySQL como motor de gravação
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 1000 * 60 * 60 * 12 // 12 horas
    }
});
app.use(sessionMiddleware);

// ESCUDO DO DEV LAB (Safe Mode)
app.use((req, res, next) => {
    if (req.headers['x-devlab-safemode'] === 'true') {
        // Deixa os métodos de leitura passarem normalmente
        if (req.method === 'GET') return next();
        
        // Em POST, aborta a requisição antes do controlador para não criar "lixo" no banco,
        // mas devolve 200 OK para o Dev Lab confirmar que a rota e a rede estão ativas.
        if (req.method === 'POST') {
            return res.status(200).json({ 
                success: true, 
                message: "[Safe Mode] Rota alcançada, mas inserção no DB evitada." 
            });
        }
    }
    next(); // Para requisições normais ou testes individuais, segue o fluxo real
});

const io = new Server(server, {
    cors: { origin: "*" }
});

// Compartilha o sessionID da requisição HTTP com cada conexão Socket.IO
io.use((socket, next) => {
    const resDummy = { getHeader: () => {}, setHeader: () => {}, writeHead: () => {}, end: () => {} };
    sessionMiddleware(socket.request, resDummy, next);
});

app.set("io", io);

// HELPER GLOBAL: LOG DE RASTREIO DE CARDS (TERMINAL + DB + CONSOLE CONFIG)
const registrarRastreioCard = async (tipo, resumo, detalhes = {}, origem = "KANBAN") => {
    const topico = `RASTREIO:${tipo}`;
    const payloadObj = {
        origem,
        resumo,
        ...detalhes
    };

    console.log(`[${topico}] ${resumo}`);

    try {
        await db.promise().query(
            "INSERT INTO webhook_logs (topico, app_key, payload) VALUES (?, ?, ?)",
            [topico, String(origem || "KANBAN").slice(0, 50), JSON.stringify(payloadObj)]
        );
    } catch (err) {
        console.error("Erro ao gravar rastreio em webhook_logs:", err);
    }

    io.emit("rastreio_card_log", {
        topico,
        origem,
        resumo,
        payload: payloadObj,
        criado_em: new Date().toISOString()
    });

    const gerenciarSessoes = app.get("gerenciarSessoes");
    if (gerenciarSessoes && detalhes && detalhes.usuario && !["Omie", "Sistema"].includes(detalhes.usuario)) {
        const titulo = detalhes.titulo
            ? (detalhes.card_id ? `#${detalhes.card_id} ("${detalhes.titulo}")` : `"${detalhes.titulo}"`)
            : (detalhes.card_id ? `#${detalhes.card_id}` : "um card");
        let acaoLiteral = null;

        if (tipo === "CRIADO") {
            const colDestino = detalhes.coluna_nome ? ` na coluna "${detalhes.coluna_nome}"` : "";
            acaoLiteral = `Adicionou o card ${titulo}${colDestino}`;
        } else if (tipo === "MOVIDO") {
            const colOrigem = detalhes.coluna_origem && detalhes.coluna_origem.nome ? `"${detalhes.coluna_origem.nome}"` : null;
            const colDestino = detalhes.coluna_destino && (detalhes.coluna_destino.nome || detalhes.coluna_destino.id)
                ? `"${detalhes.coluna_destino.nome || detalhes.coluna_destino.id}"`
                : "outra coluna";
            acaoLiteral = colOrigem
                ? `Moveu o card ${titulo} de ${colOrigem} para ${colDestino}`
                : `Moveu o card ${titulo} para ${colDestino}`;
        } else if (tipo === "TRANSFERIDO") {
            // Se for remoção visual silenciosa, não sobrescreve o texto detalhado gravado na rota de transferência
            if (!detalhes.silencioso) {
                const destCol = detalhes.destino && detalhes.destino.coluna ? detalhes.destino.coluna : null;
                const destEsp = detalhes.destino && detalhes.destino.espaco ? detalhes.destino.espaco : null;
                acaoLiteral = (destEsp && destCol)
                    ? `Transferiu o card ${titulo} para ${destEsp} (${destCol})`
                    : `Transferiu o card ${titulo} para outro workspace`;
            }
        } else if (tipo === "EXCLUIDO") {
            const colOrigem = detalhes.coluna_nome ? ` da coluna "${detalhes.coluna_nome}"` : "";
            acaoLiteral = `Excluiu o card ${titulo}${colOrigem}`;
        } else if (tipo === "ECOFLOW_ATUALIZADO" || tipo === "ATUALIZADO") {
            const obsAlterada = Boolean(detalhes.auditoria_observacao && detalhes.auditoria_observacao.observacao_alterada);
            const obsEraVazia = Boolean(detalhes.observacao_era_vazia);
            const detalhesEdicao = [];
            const partes = detalhes.auditoria_observacao && Array.isArray(detalhes.auditoria_observacao.partes_alteradas)
                ? detalhes.auditoria_observacao.partes_alteradas
                : [];

            partes.forEach(p => {
                if (p.parte === "item_checkbox") {
                    const acaoCheck = p.depois === "concluído" ? "concluiu item" : "desmarcou item";
                    const nomeItem = p.item ? ` "${String(p.item).slice(0, 40)}"` : "";
                    detalhesEdicao.push(`${acaoCheck}${nomeItem}`);
                } else if (p.parte === "item_texto_ou_quantidade") {
                    detalhesEdicao.push("alterou item/quantidade na observação");
                } else if (p.parte === "observacao_geral") {
                    detalhesEdicao.push("alterou a observação geral");
                } else if (p.parte === "item_adicionado") {
                    detalhesEdicao.push("adicionou item na observação");
                } else if (p.parte === "item_removido") {
                    detalhesEdicao.push("removeu item da observação");
                } else if (p.parte === "texto_livre_ou_formatacao") {
                    detalhesEdicao.push(obsEraVazia ? "adicionou descrição na observação" : "alterou a descrição da observação");
                }
            });

            if (Array.isArray(detalhes.outros_campos_alterados) && detalhes.outros_campos_alterados.length > 0) {
                detalhesEdicao.push(`alterou ${detalhes.outros_campos_alterados.join(", ")}`);
            }

            const unicos = Array.from(new Set(detalhesEdicao));
            if (obsAlterada && obsEraVazia) {
                acaoLiteral = `Adicionou descrição/observação no card ${titulo}`;
            } else if (obsAlterada && unicos.length > 0) {
                acaoLiteral = `Alterou a observação do card ${titulo} (${unicos.slice(0, 2).join("; ")})`;
            } else if (unicos.length > 0) {
                acaoLiteral = `Editou o card ${titulo} (${unicos.slice(0, 2).join("; ")})`;
            } else {
                acaoLiteral = `Editou o card ${titulo}`;
            }
        } else {
            acaoLiteral = `Atualizou o card ${titulo}`;
        }

        if (acaoLiteral) {
            if (detalhes.sessionId) {
                gerenciarSessoes.atualizarPorSessao(detalhes.sessionId, acaoLiteral, "Kanban");
            } else {
                gerenciarSessoes.atualizarPorNomeUsuario(detalhes.usuario, acaoLiteral, "Kanban");
            }
        }
    }
};
app.set("registrarRastreioCard", registrarRastreioCard);

// AUDITORIA DE ALTERAÇÕES NA OBSERVAÇÃO/DESCRIÇÃO FEITAS NO PRÓPRIO ECOFLOW
const auditarEdicaoDescricaoEcoflow = (htmlAntesRaw, htmlDepoisRaw) => {
    const htmlAntes = String(htmlAntesRaw || "");
    const htmlDepois = String(htmlDepoisRaw || "");
    const limparTexto = (h) => String(h || "")
        .replace(/<br\s*\/?>/gi, " ")
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/\s+/g, " ")
        .trim();

    const extrairObsGeral = (h) => {
        const m = h.match(/<div\b[^>]*(?:data-omie-obs-geral=["']1["']|border-left:\s*3px\s+solid\s+#ffc107)[^>]*>([\s\S]*?)<\/div>/i);
        return m ? { raw: m[0], texto: limparTexto(m[1]) } : null;
    };

    const extrairItens = (h) => {
        const divs = h.match(/<div\b[^>]*>[\s\S]*?<\/div>/gi) || [];
        return divs
            .filter(d => /<input\b[^>]*type=["']?checkbox["']?/i.test(d))
            .map((raw, idx) => {
                const mKey = raw.match(/data-omie-item=["']([^"']+)["']/i);
                const checked = /<input\b[^>]*\bchecked\b/i.test(raw);
                const riscado = /line-through/i.test(raw);
                return {
                    key: mKey ? mKey[1] : `linha_${idx + 1}`,
                    raw,
                    texto: limparTexto(raw),
                    checked,
                    riscado
                };
            });
    };

    const observacaoAlterada = htmlAntes.trim() !== htmlDepois.trim();
    const partesAlteradas = [];

    const obsAntes = extrairObsGeral(htmlAntes);
    const obsDepois = extrairObsGeral(htmlDepois);
    if ((obsAntes?.texto || "") !== (obsDepois?.texto || "")) {
        partesAlteradas.push({
            parte: "observacao_geral",
            antes: obsAntes?.texto || "(vazio)",
            depois: obsDepois?.texto || "(removida)"
        });
    }

    const itensAntes = extrairItens(htmlAntes);
    const itensDepois = extrairItens(htmlDepois);
    const mapaDepois = new Map(itensDepois.map(i => [i.key, i]));
    const chavesAntes = new Set(itensAntes.map(i => i.key));

    let demaisTotal = 0;
    let demaisPreservados = 0;

    for (const itA of itensAntes) {
        const itD = mapaDepois.get(itA.key);
        if (!itD) {
            partesAlteradas.push({
                parte: "item_removido",
                item_key: itA.key,
                antes: itA.texto,
                depois: null
            });
            continue;
        }

        const mudouCheck = itA.checked !== itD.checked;
        const mudouTexto = itA.texto !== itD.texto;

        if (!mudouCheck && !mudouTexto) {
            demaisTotal++;
            if (itA.raw === itD.raw || (itA.riscado === itD.riscado && itA.checked === itD.checked)) {
                demaisPreservados++;
            }
        } else {
            if (mudouCheck) {
                partesAlteradas.push({
                    parte: "item_checkbox",
                    item_key: itA.key,
                    item: itD.texto || itA.texto,
                    antes: itA.checked ? "concluído" : "pendente",
                    depois: itD.checked ? "concluído" : "pendente"
                });
            }
            if (mudouTexto) {
                partesAlteradas.push({
                    parte: "item_texto_ou_quantidade",
                    item_key: itA.key,
                    antes: itA.texto,
                    depois: itD.texto
                });
            }
        }
    }

    for (const itD of itensDepois) {
        if (!chavesAntes.has(itD.key)) {
            partesAlteradas.push({
                parte: "item_adicionado",
                item_key: itD.key,
                antes: null,
                depois: itD.texto
            });
        }
    }

    if (observacaoAlterada && partesAlteradas.length === 0) {
        partesAlteradas.push({
            parte: "texto_livre_ou_formatacao",
            antes: limparTexto(htmlAntes).slice(0, 200),
            depois: limparTexto(htmlDepois).slice(0, 200)
        });
    }

    const checkedAntes = itensAntes.filter(i => i.checked).length;
    const checkedDepois = itensDepois.filter(i => i.checked).length;
    const demaisItensIntactos = demaisPreservados === demaisTotal;

    return {
        origem_alteracao: "ECOFLOW",
        observacao_alterada: observacaoAlterada,
        partes_alteradas: partesAlteradas,
        preservacao: {
            formatacao_e_demais_itens_preservados: demaisItensIntactos,
            demais_itens_intactos: demaisItensIntactos,
            demais_itens_preservados: `${demaisPreservados}/${demaisTotal}`,
            checkboxes_marcados_antes: checkedAntes,
            checkboxes_marcados_depois: checkedDepois
        }
    };
};

const motoristasOnline = new Map();
// NOVA ESTRUTURA PARA PRESENÇA NOS WORKSPACES
const kanbanPresenca = new Map(); 

io.on("connection", (socket) => {
    socket.on("motorista:online", ({ nome }) => {
        const nomeFinal = (nome || socket.data.nome || "Motorista").trim();
        socket.data.nome = nomeFinal;

        const atual = motoristasOnline.get(nomeFinal) || { id: nomeFinal, nome: nomeFinal };

        motoristasOnline.set(nomeFinal, {
            ...atual,
            id: nomeFinal,          // id fixo para o front
            nome: nomeFinal,
            socketId: socket.id,    // guarda o socket atual
            online: true,
            updatedAt: new Date()
        });

        io.to("admins").emit(
            "motoristas:update",
            Array.from(motoristasOnline.values())
        );
    });

    socket.on("motorista:posicao", ({ nome, lat, lng, accuracy, origem }) => {
        const nomeFinal = (nome || socket.data.nome || "Motorista").trim();
        socket.data.nome = nomeFinal;

        if (typeof lat !== "number" || typeof lng !== "number") return;

        const atual = motoristasOnline.get(nomeFinal) || { id: nomeFinal, nome: nomeFinal };

        motoristasOnline.set(nomeFinal, {
            ...atual,
            id: nomeFinal,          // id fixo para o front
            nome: nomeFinal,
            socketId: socket.id,    // atualiza o socket atual (importante ao reconectar)
            lat,
            lng,
            accuracy,
            origem,
            updatedAt: new Date(),
            online: true
        });

        io.to("admins").emit(
            "motoristas:update",
            Array.from(motoristasOnline.values())
        );
    });

    socket.on("admin:join", () => {
        socket.join("admins");
        // manda o snapshot atual quando o admin entrar (com id fixo)
        socket.emit("motoristas:update", Array.from(motoristasOnline.values()));
    });

    socket.on("disconnect", () => {
        const nomeFinal = (socket.data.nome || "").trim();
        if (!nomeFinal) return;

        if (motoristasOnline.has(nomeFinal)) {
            const m = motoristasOnline.get(nomeFinal);

            // Só marca offline se este disconnect for do socket ATUAL daquele motorista
            if (m && m.socketId === socket.id) {
                motoristasOnline.set(nomeFinal, {
                    ...m,
                    online: false,
                    updatedAt: new Date()
                });
            }
        }

        io.to("admins").emit(
            "motoristas:update",
            Array.from(motoristasOnline.values())
        );
    });
});

// =========================================================================
// FUNÇÃO UTILITÁRIA DE AUDITORIA (LOGS DE SISTEMA)
// =========================================================================
const registrarLogSistema = async (usuario, acao, modulo, detalhes) => {
    try {
        await db.promise().query(`
            CREATE TABLE IF NOT EXISTS logs_sistema (
                id INT AUTO_INCREMENT PRIMARY KEY,
                usuario_nome VARCHAR(255) NOT NULL,
                acao VARCHAR(255) NOT NULL,
                modulo VARCHAR(100) NOT NULL,
                detalhes TEXT,
                data_hora TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        await db.promise().query(
            "INSERT INTO logs_sistema (usuario_nome, acao, modulo, detalhes) VALUES (?, ?, ?, ?)",
            [usuario || 'Sistema', acao, modulo, detalhes]
        );
    } catch (err) {
        console.error("Falha ao registar log de auditoria:", err);
    }
};

// =========================================================================
// RASTREAMENTO DE USUÁRIOS CONECTADOS, HISTÓRICO POR USUÁRIO E DESCONEXÃO
// =========================================================================
const sessoesAtivas = new Map();

let tabelaLogsAtividadeCriada = false;

async function garantirTabelaLogsAtividade() {
    if (tabelaLogsAtividadeCriada) return;
    await db.promise().query(`
        CREATE TABLE IF NOT EXISTS usuarios_logs_atividade (
            id INT AUTO_INCREMENT PRIMARY KEY,
            usuario_id INT NULL,
            usuario_nome VARCHAR(255) NOT NULL,
            usuario_email VARCHAR(255) NULL,
            tipo_usuario VARCHAR(100) NULL,
            session_id VARCHAR(128) NULL,
            modulo VARCHAR(100) NOT NULL,
            acao TEXT NOT NULL,
            tipo_acao VARCHAR(30) DEFAULT 'acao',
            dispositivo_resumo VARCHAR(120) NULL,
            dispositivo_os VARCHAR(60) NULL,
            dispositivo_navegador VARCHAR(60) NULL,
            dispositivo_tipo VARCHAR(30) NULL,
            ip VARCHAR(64) NULL,
            criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_ula_usuario_id (usuario_id),
            INDEX idx_ula_usuario_nome (usuario_nome),
            INDEX idx_ula_criado_em (criado_em)
        )
    `);
    tabelaLogsAtividadeCriada = true;
}

async function registrarAtividadeUsuarioDB(sessaoObj, acao, modulo, tipoAcao = "acao") {
    if (!sessaoObj || !sessaoObj.nome || !acao) return;
    try {
        await garantirTabelaLogsAtividade();
        const disp = sessaoObj.dispositivo || {};
        await db.promise().query(
            `INSERT INTO usuarios_logs_atividade
                (usuario_id, usuario_nome, usuario_email, tipo_usuario, session_id, modulo, acao, tipo_acao, dispositivo_resumo, dispositivo_os, dispositivo_navegador, dispositivo_tipo, ip)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                sessaoObj.userId || null,
                sessaoObj.nome,
                sessaoObj.email || null,
                sessaoObj.tipo_usuario || null,
                sessaoObj.sessionId || null,
                modulo || sessaoObj.ultimoModulo || "Sistema",
                acao,
                tipoAcao,
                disp.resumo || null,
                disp.os || null,
                disp.navegador || null,
                disp.tipo || null,
                disp.ip || null
            ]
        );
    } catch (err) {
        console.error("Erro ao gravar histórico de atividade do usuário:", err);
    }
}

const cacheNomesEspacos = new Map();

async function carregarCacheEspacos() {
    try {
        const [rows] = await db.promise().query("SELECT id, nome FROM espacos_trabalho");
        (rows || []).forEach(r => cacheNomesEspacos.set(String(r.id), r.nome));
    } catch (err) {
        console.error("Erro ao carregar nomes dos espaços de trabalho:", err);
    }
}
carregarCacheEspacos();

async function obterNomeEspaco(espacoId) {
    if (!espacoId) return null;
    const chave = String(espacoId);
    if (cacheNomesEspacos.has(chave)) return cacheNomesEspacos.get(chave);
    try {
        const [rows] = await db.promise().query("SELECT nome FROM espacos_trabalho WHERE id = ? LIMIT 1", [espacoId]);
        if (rows && rows.length > 0 && rows[0].nome) {
            cacheNomesEspacos.set(chave, rows[0].nome);
            return rows[0].nome;
        }
    } catch (err) {
        console.error("Erro ao buscar nome do espaço:", err);
    }
    return null;
}

function formatarLabelEspaco(espacoId, prefixo = "Workspace") {
    if (!espacoId) return prefixo;
    const nome = cacheNomesEspacos.get(String(espacoId));
    return nome ? `${prefixo} ID ${espacoId} (${nome})` : `${prefixo} ID ${espacoId}`;
}

const MAPA_MODULOS_ECOFLOW = [
    { prefixo: "/home", nome: "Início" },
    { prefixo: "/caderno-entregas", nome: "Caderno de Entregas" },
    { prefixo: "/clientes", nome: "Clientes" },
    { prefixo: "/espacos-trabalho", nome: "Workspaces" },
    { prefixo: "/kanban", nome: "Kanban" },
    { prefixo: "/producao", nome: "Produção" },
    { prefixo: "/veiculos", nome: "Veículos" },
    { prefixo: "/checklist-motoristas", nome: "Checklist Motoristas" },
    { prefixo: "/entregas", nome: "Rotas / Entregas" },
    { prefixo: "/envios-whatsapp", nome: "Envios WhatsApp" },
    { prefixo: "/downloads", nome: "Downloads" },
    { prefixo: "/tabela-precos", nome: "Tabela de Preços" },
    { prefixo: "/chapas", nome: "Chapas" },
    { prefixo: "/catalogo-facas", nome: "Facas de Corte" },
    { prefixo: "/entradas-saidas", nome: "Entradas / Saídas" },
    { prefixo: "/diaristas", nome: "Diaristas" },
    { prefixo: "/pagamentos", nome: "Pagamentos" },
    { prefixo: "/propostas", nome: "Propostas" },
    { prefixo: "/admin/gabaritos", nome: "Gabaritos" },
    { prefixo: "/qr-generator", nome: "QR Codes" },
    { prefixo: "/cadastro", nome: "Usuários" },
    { prefixo: "/usuarios", nome: "Usuários" },
    { prefixo: "/configuracoes", nome: "Configurações" },
    { prefixo: "/notificacoes/global", nome: "Configurações" },
    { prefixo: "/logs", nome: "Auditoria" },
    { prefixo: "/dev/testes", nome: "Dev Lab" },
    { prefixo: "/exportar", nome: "Relatórios" }
];

const ROTAS_IGNORADAS_RASTREIO = [
    "/ping-sessao",
    "/check-session",
    "/api/sessoes-ativas",
    "/webhook/omie/logs",
    "/api/dashboard-chart",
    "/kanban/historico",
    "/uploads",
    "/img",
    "/script",
    "/audio",
    "/favicon.ico"
];

function resolverModuloPorRota(caminho) {
    const p = String(caminho || "").toLowerCase();
    for (const item of MAPA_MODULOS_ECOFLOW) {
        if (p === item.prefixo || p.startsWith(item.prefixo + "/")) {
            return item.nome;
        }
    }
    return null;
}

function extrairIdentificadorReq(req) {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const camposPrioritarios = [
        "titulo_notificacao", "titulo", "nome", "cliente", "cliente_nome",
        "modelo", "motorista", "veiculo", "placa", "fornecedor", "codigo", "descricao"
    ];

    for (const campo of camposPrioritarios) {
        const val = body[campo];
        if (typeof val === "string" && val.trim()) {
            const limpo = val.trim().slice(0, 45);
            return `"${limpo}"`;
        }
    }

    const matchId = String(req.path || "").match(/\/(\d+)(?:\/|$)/);
    if (matchId) return `#${matchId[1]}`;
    return "";
}

function descreverAcaoHttp(req, modulo) {
    const p = String(req.path || "").toLowerCase();
    const m = String(req.method || "GET").toUpperCase();
    const alvo = extrairIdentificadorReq(req);
    const sufixoAlvo = alvo ? ` ${alvo}` : "";

    // Ações específicas conhecidas
    if (p.includes("/caderno-entregas/ler-pdf")) {
        return { texto: "Importou PDF(s) de pedido no Caderno de Entregas", tipo: "acao" };
    }
    if (p.includes("/caderno-entregas/relatorio-caixas")) {
        return { texto: "Gerou relatório de Ranking de Caixas", tipo: "acao" };
    }
    if (p.includes("/kanban/relatorio")) {
        return { texto: "Exportou relatório CSV do Kanban", tipo: "acao" };
    }
    if (p.includes("/kanban/colunas/exclusao-automatica")) {
        return { texto: "Atualizou regras de exclusão automática das colunas no Kanban", tipo: "acao" };
    }
    if (p.includes("/kanban/anexos/") && m === "POST") {
        return { texto: `Anexou arquivo(s) no card${sufixoAlvo}`, tipo: "acao" };
    }
    if (p.includes("/kanban/anexos/") && m === "DELETE") {
        return { texto: `Excluiu anexo${sufixoAlvo} no Kanban`, tipo: "acao" };
    }
    if (p.includes("/notificacoes/global/nova")) {
        return { texto: `Publicou novo aviso global${sufixoAlvo}`, tipo: "acao" };
    }
    if (p.includes("/notificacoes/global/editar")) {
        return { texto: `Editou o aviso global${sufixoAlvo}`, tipo: "acao" };
    }
    if (p.includes("/notificacoes/global/deletar")) {
        return { texto: `Excluiu o aviso global${sufixoAlvo}`, tipo: "acao" };
    }
    if (p.includes("/notificacoes/global/desativar")) {
        return { texto: `Desativou o aviso global${sufixoAlvo}`, tipo: "acao" };
    }
    if (p.includes("/notificacoes/limpar")) {
        return { texto: "Limpou todas as notificações", tipo: "acao" };
    }
    if (p.includes("/usuarios/meu-perfil")) {
        return { texto: "Atualizou os dados do próprio perfil", tipo: "acao" };
    }
    if (p.includes("/espacos-trabalho/wallpaper/")) {
        const matchEsp = p.match(/\/wallpaper\/(\d+)/);
        const espLabel = matchEsp ? formatarLabelEspaco(matchEsp[1], "Espaço") : "Workspace";
        const removendo = req.body && req.body.clear === "1";
        return { texto: removendo ? `Removeu o papel de parede do ${espLabel}` : `Alterou o papel de parede do ${espLabel}`, tipo: "acao" };
    }
    if (p.includes("/espacos-trabalho/percas/")) {
        const matchEsp = p.match(/\/percas\/(\d+)/);
        const espLabel = matchEsp ? formatarLabelEspaco(matchEsp[1], "Espaço") : "Workspace";
        const ativo = req.body && req.body.percas_ativo === "1";
        return { texto: ativo ? `Ativou o controle de percas no ${espLabel}` : `Desativou o controle de percas no ${espLabel}`, tipo: "acao" };
    }

    // Ações genéricas literais para qualquer módulo
    if (m === "DELETE" || p.includes("/excluir") || p.includes("/deletar") || p.includes("/remover")) {
        return { texto: `Excluiu${sufixoAlvo || " registro"} em ${modulo}`, tipo: "acao" };
    }
    if (p.includes("/limpar")) {
        return { texto: `Executou limpeza${sufixoAlvo} em ${modulo}`, tipo: "acao" };
    }
    if (p.includes("/pdf") || p.includes("/exportar") || p.includes("/relatorio")) {
        return { texto: `Exportou PDF/Relatório${sufixoAlvo} em ${modulo}`, tipo: "acao" };
    }
    if (p.includes("/iniciar-rota")) {
        return { texto: `Iniciou rota${sufixoAlvo} em ${modulo}`, tipo: "acao" };
    }
    if (p.includes("/finalizar") || p.includes("/concluir")) {
        return { texto: `Finalizou${sufixoAlvo || " item"} em ${modulo}`, tipo: "acao" };
    }
    if (p.includes("/transferir")) {
        return { texto: `Transferiu card${sufixoAlvo} no Kanban`, tipo: "acao" };
    }
    if (m === "POST" && (p.includes("/novo") || p.includes("/criar") || p.includes("/nova") || p.includes("/adicionar"))) {
        return { texto: `Adicionou${sufixoAlvo || " novo registro"} em ${modulo}`, tipo: "acao" };
    }
    if (m === "POST" && (p.includes("/editar") || p.includes("/atualizar"))) {
        return { texto: `Editou${sufixoAlvo || " registro"} em ${modulo}`, tipo: "acao" };
    }
    if (m === "POST" || m === "PUT" || m === "PATCH") {
        return { texto: `Salvou${sufixoAlvo || " alterações"} em ${modulo}`, tipo: "acao" };
    }

    // Filtros em GET (sem confundir com flags de redirecionamento)
    const q = req.query || {};
    if (q.data_inicio || q.data_fim) {
        const periodo = [q.data_inicio, q.data_fim].filter(Boolean).join(" a ");
        return { texto: `Filtrou ${modulo} (${periodo})`, tipo: "acao" };
    }
    if (q.busca || q.pesquisa || q.search) {
        const termo = String(q.busca || q.pesquisa || q.search).trim().slice(0, 35);
        return { texto: `Pesquisou "${termo}" em ${modulo}`, tipo: "acao" };
    }

    if (p === "/kanban" && req.query && req.query.espaco_id) {
        const espLabel = formatarLabelEspaco(req.query.espaco_id, "Espaço");
        return { texto: `Acessou Kanban - ${espLabel}`, tipo: "navegacao" };
    }

    return { texto: `Acessou ${modulo}`, tipo: "navegacao" };
}

function detectarDispositivoSessao(req) {
    const ua = String(req.headers["user-agent"] || "");
    const rawIp = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "")
        .split(",")[0]
        .trim()
        .replace(/^::ffff:/, "");

    let os = "Desconhecido";
    let tipo = "desktop";

    if (/iPhone/i.test(ua)) {
        os = "iPhone";
        tipo = "mobile";
    } else if (/iPad/i.test(ua)) {
        os = "iPad";
        tipo = "tablet";
    } else if (/Android/i.test(ua)) {
        os = "Android";
        tipo = /Mobile/i.test(ua) ? "mobile" : "tablet";
    } else if (/Windows/i.test(ua)) {
        os = "Windows";
        tipo = "desktop";
    } else if (/Macintosh|Mac OS/i.test(ua)) {
        os = "macOS";
        tipo = "desktop";
    } else if (/CrOS/i.test(ua)) {
        os = "ChromeOS";
        tipo = "desktop";
    } else if (/Linux/i.test(ua)) {
        os = "Linux";
        tipo = "desktop";
    }

    let navegador = "Navegador";
    if (/Edg\/|EdgA\/|EdgiOS\//i.test(ua)) navegador = "Edge";
    else if (/OPR\/|Opera/i.test(ua)) navegador = "Opera";
    else if (/SamsungBrowser/i.test(ua)) navegador = "Samsung Internet";
    else if (/Firefox\/|FxiOS\//i.test(ua)) navegador = "Firefox";
    else if (/CriOS\/|Chrome\//i.test(ua)) navegador = "Chrome";
    else if (/Safari\//i.test(ua)) navegador = "Safari";

    return {
        os,
        navegador,
        tipo,
        ip: rawIp || "-",
        resumo: `${os} • ${navegador}`
    };
}

function listarSessoesAtivas() {
    return Array.from(sessoesAtivas.values()).sort(
        (a, b) => new Date(b.ultimaAtividade).getTime() - new Date(a.ultimaAtividade).getTime()
    );
}

function emitirAtualizacaoSessoes() {
    io.emit("sessoes:update", listarSessoesAtivas());
}

const gerenciarSessoes = {
    registrarLogin(req) {
        if (!req.session || !req.session.user || !req.sessionID) return;
        const agora = new Date().toISOString();
        const u = req.session.user;
        req.session.loginEm = req.session.loginEm || agora;
        const dispositivo = detectarDispositivoSessao(req);

        const registro = {
            sessionId: req.sessionID,
            userId: u.id,
            nome: u.nome || "Usuário",
            email: u.email || "",
            tipo_usuario: u.tipo_usuario || "admin",
            foto: u.foto || null,
            dispositivo,
            loginEm: req.session.loginEm,
            ultimoModulo: "Início",
            ultimaAcao: "Fez login no sistema",
            ultimaAcaoTipo: "login",
            ultimaAcaoEm: Date.now(),
            ultimaAtividade: agora
        };

        sessoesAtivas.set(req.sessionID, registro);
        registrarAtividadeUsuarioDB(registro, "Fez login no sistema", "Início", "login");
        emitirAtualizacaoSessoes();
    },

    registrarAtividadeHttp(req) {
        if (!req.session || !req.session.user || !req.sessionID) return;
        const agoraIso = new Date().toISOString();
        const agoraMs = Date.now();
        const u = req.session.user;
        if (!req.session.loginEm) req.session.loginEm = agoraIso;
        const dispositivo = detectarDispositivoSessao(req);

        const caminho = req.path || "";
        const rotaIgnorada =
            ROTAS_IGNORADAS_RASTREIO.some(r => caminho === r || caminho.startsWith(r + "/")) ||
            (req.method === "GET" && caminho === "/notificacoes") ||
            caminho.includes("/top5-caixas") ||
            caminho.startsWith("/kanban/anexos/") ||
            caminho === "/kanban/api/cards/transferir" ||
            /^\/kanban\/colunas\/\d+\/limpar$/i.test(caminho);

        let atual = sessoesAtivas.get(req.sessionID);
        if (!atual) {
            atual = {
                sessionId: req.sessionID,
                userId: u.id,
                nome: u.nome || "Usuário",
                email: u.email || "",
                tipo_usuario: u.tipo_usuario || "admin",
                foto: u.foto || null,
                dispositivo,
                loginEm: req.session.loginEm,
                ultimoModulo: "Início",
                ultimaAcao: "Sessão ativa",
                ultimaAcaoTipo: "navegacao",
                ultimaAcaoEm: agoraMs,
                ultimaAtividade: agoraIso
            };
        } else {
            atual.nome = u.nome || atual.nome;
            atual.foto = u.foto || atual.foto;
            atual.tipo_usuario = u.tipo_usuario || atual.tipo_usuario;
            atual.dispositivo = dispositivo;
            atual.ultimaAtividade = agoraIso;
        }

        let mudou = false;

        if (!rotaIgnorada) {
            const modulo = resolverModuloPorRota(caminho);
            if (modulo) {
                const { texto, tipo } = descreverAcaoHttp(req, modulo);
                const mesmoModulo = atual.ultimoModulo === modulo;
                const q = req.query || {};
                const isRedirectPosAcao = Boolean(q.sucesso || q.editado || q.excluido || q.perfilEditado);
                const isFetchBackground = req.xhr || req.headers["sec-fetch-dest"] === "empty";
                const acaoRecenteNoMesmoModulo =
                    mesmoModulo &&
                    (atual.ultimaAcaoTipo === "acao" || atual.ultimaAcaoTipo === "login") &&
                    (agoraMs - (atual.ultimaAcaoEm || 0) < 8000);
                const navegacaoDuplicada =
                    tipo === "navegacao" &&
                    mesmoModulo &&
                    atual.ultimaAcao === texto &&
                    (agoraMs - (atual.ultimaAcaoEm || 0) < 10000);

                // Não sobrescreve uma ação literal com "Acessou..." por causa de redirect ou refetch no mesmo módulo
                if ((tipo === "navegacao" && mesmoModulo && (isRedirectPosAcao || isFetchBackground || acaoRecenteNoMesmoModulo)) || navegacaoDuplicada) {
                    // Mantém a última ação literal preservada
                } else {
                    atual.ultimoModulo = modulo;
                    atual.ultimaAcao = texto;
                    atual.ultimaAcaoTipo = tipo;
                    atual.ultimaAcaoEm = agoraMs;
                    mudou = true;
                    registrarAtividadeUsuarioDB(atual, texto, modulo, tipo);
                }
            }
        }

        sessoesAtivas.set(req.sessionID, atual);
        if (mudou) {
            emitirAtualizacaoSessoes();
        }
    },

    atualizarPorSessao(sessionId, acao, modulo) {
        if (!sessionId || !acao) return;
        const atual = sessoesAtivas.get(sessionId);
        if (!atual) return;
        atual.ultimaAcao = acao;
        if (modulo) atual.ultimoModulo = modulo;
        atual.ultimaAcaoTipo = "acao";
        atual.ultimaAcaoEm = Date.now();
        atual.ultimaAtividade = new Date().toISOString();
        sessoesAtivas.set(sessionId, atual);
        registrarAtividadeUsuarioDB(atual, acao, modulo || atual.ultimoModulo, "acao");
        emitirAtualizacaoSessoes();
    },

    atualizarPorNomeUsuario(nomeUsuario, acao, modulo) {
        if (!nomeUsuario || !acao) return;
        const alvo = String(nomeUsuario).trim().toLowerCase();
        const agoraIso = new Date().toISOString();
        const agoraMs = Date.now();
        let sessaoPrincipal = null;

        for (const [sid, s] of sessoesAtivas.entries()) {
            if (String(s.nome || "").trim().toLowerCase() === alvo) {
                s.ultimaAcao = acao;
                if (modulo) s.ultimoModulo = modulo;
                s.ultimaAcaoTipo = "acao";
                s.ultimaAcaoEm = agoraMs;
                s.ultimaAtividade = agoraIso;
                sessoesAtivas.set(sid, s);
                if (!sessaoPrincipal) sessaoPrincipal = s;
            }
        }

        if (sessaoPrincipal) {
            registrarAtividadeUsuarioDB(sessaoPrincipal, acao, modulo || sessaoPrincipal.ultimoModulo, "acao");
            emitirAtualizacaoSessoes();
        } else {
            registrarAtividadeUsuarioDB({ nome: nomeUsuario }, acao, modulo || "Sistema", "acao");
        }
    },

    removerSessao(sessionId, motivo = null) {
        const atual = sessoesAtivas.get(sessionId);
        if (atual && motivo) {
            registrarAtividadeUsuarioDB(atual, motivo, atual.ultimoModulo || "Sistema", "logout");
        }
        if (sessoesAtivas.delete(sessionId)) {
            emitirAtualizacaoSessoes();
        }
    }
};

app.set("gerenciarSessoes", gerenciarSessoes);

// Middleware global para atualizar módulo/ação dos usuários autenticados
app.use((req, res, next) => {
    if (req.session && req.session.user && req.headers['x-devlab-safemode'] !== 'true') {
        gerenciarSessoes.registrarAtividadeHttp(req);
    }
    next();
});

// Limpeza periódica: remove da lista sessões já expiradas no MySQLStore
setInterval(() => {
    for (const sid of sessoesAtivas.keys()) {
        sessionStore.get(sid, (err, sess) => {
            if (!err && (!sess || !sess.user)) {
                gerenciarSessoes.removerSessao(sid);
            }
        });
    }
}, 5 * 60 * 1000);

// API (Admin): Listar usuários conectados
app.get("/api/sessoes-ativas", (req, res) => {
    if (!req.session || !req.session.user || req.session.user.tipo_usuario !== "admin") {
        return res.status(403).json({ success: false, message: "Acesso restrito a administradores." });
    }
    res.json({
        success: true,
        sessaoAtualId: req.sessionID,
        sessoes: listarSessoesAtivas()
    });
});

// API (Admin): Desconectar usuário remotamente
app.post("/api/sessoes-ativas/desconectar", async (req, res) => {
    if (!req.session || !req.session.user || req.session.user.tipo_usuario !== "admin") {
        return res.status(403).json({ success: false, message: "Acesso restrito a administradores." });
    }

    const { sessionId } = req.body || {};
    if (!sessionId) {
        return res.status(400).json({ success: false, message: "Sessão não informada." });
    }
    if (sessionId === req.sessionID) {
        return res.status(400).json({ success: false, message: "Você não pode desconectar a sua própria sessão atual." });
    }

    const alvo = sessoesAtivas.get(sessionId);

    sessionStore.destroy(sessionId, async (err) => {
        if (err) {
            console.error("Erro ao destruir sessão remota:", err);
            return res.status(500).json({ success: false, message: "Erro ao desconectar o usuário." });
        }

        gerenciarSessoes.removerSessao(sessionId, `Desconectado remotamente por ${req.session.user.nome}`);
        io.emit("sessao:forcar_logout", { sessionId, userId: alvo ? alvo.userId : null });

        const dispTxt = alvo && alvo.dispositivo ? ` (${alvo.dispositivo.resumo})` : "";
        await registrarLogSistema(
            req.session.user.nome,
            "Desconexão Remota",
            "Configurações",
            `Desconectou o usuário ${alvo ? alvo.nome : sessionId}${dispTxt} do sistema.`
        );

        return res.json({ success: true, message: "Usuário desconectado com sucesso." });
    });
});

// API (Admin): Baixar histórico completo do usuário em JSON agrupado por data
app.get("/api/sessoes-ativas/logs", async (req, res) => {
    if (!req.session || !req.session.user || req.session.user.tipo_usuario !== "admin") {
        return res.status(403).json({ success: false, message: "Acesso restrito a administradores." });
    }

    const userIdParam = req.query.userId ? parseInt(req.query.userId, 10) : null;
    const nomeParam = String(req.query.nome || "").trim();

    if (!userIdParam && !nomeParam) {
        return res.status(400).json({ success: false, message: "Usuário não informado." });
    }

    try {
        await garantirTabelaLogsAtividade();
        const dbPromise = db.promise();

        // 1. Dados cadastrais do usuário
        let usuarioInfo = {
            id: userIdParam || null,
            nome: nomeParam || "Usuário",
            email: null,
            perfil: null
        };

        if (userIdParam) {
            const [uRows] = await dbPromise.query(
                "SELECT id, nome, email, tipo_usuario FROM usuarios WHERE id = ? LIMIT 1",
                [userIdParam]
            );
            if (uRows && uRows.length > 0) {
                usuarioInfo = {
                    id: uRows[0].id,
                    nome: uRows[0].nome,
                    email: uRows[0].email,
                    perfil: uRows[0].tipo_usuario
                };
            }
        } else if (nomeParam) {
            const [uRows] = await dbPromise.query(
                "SELECT id, nome, email, tipo_usuario FROM usuarios WHERE nome = ? LIMIT 1",
                [nomeParam]
            );
            if (uRows && uRows.length > 0) {
                usuarioInfo = {
                    id: uRows[0].id,
                    nome: uRows[0].nome,
                    email: uRows[0].email,
                    perfil: uRows[0].tipo_usuario
                };
            }
        }

        // 2. Busca registros detalhados da tabela usuarios_logs_atividade
        let queryLogs = "SELECT * FROM usuarios_logs_atividade WHERE ";
        let paramsLogs = [];

        if (usuarioInfo.id && usuarioInfo.nome) {
            queryLogs += "(usuario_id = ? OR (usuario_id IS NULL AND usuario_nome = ?))";
            paramsLogs = [usuarioInfo.id, usuarioInfo.nome];
        } else if (usuarioInfo.id) {
            queryLogs += "usuario_id = ?";
            paramsLogs = [usuarioInfo.id];
        } else {
            queryLogs += "usuario_nome = ?";
            paramsLogs = [usuarioInfo.nome];
        }
        queryLogs += " ORDER BY criado_em ASC, id ASC";

        const [rowsAtividade] = await dbPromise.query(queryLogs, paramsLogs);

        // 3. Aproveita registros antigos de logs_sistema anteriores ao primeiro log detalhado (sem duplicar)
        let rowsLegado = [];
        try {
            if (usuarioInfo.nome) {
                const primeiraDataDetalhada = rowsAtividade.length > 0 ? rowsAtividade[0].criado_em : null;
                if (primeiraDataDetalhada) {
                    const [antigos] = await dbPromise.query(
                        "SELECT * FROM logs_sistema WHERE usuario_nome = ? AND data_hora < ? ORDER BY data_hora ASC, id ASC",
                        [usuarioInfo.nome, primeiraDataDetalhada]
                    );
                    rowsLegado = antigos || [];
                } else {
                    const [antigos] = await dbPromise.query(
                        "SELECT * FROM logs_sistema WHERE usuario_nome = ? ORDER BY data_hora ASC, id ASC",
                        [usuarioInfo.nome]
                    );
                    rowsLegado = antigos || [];
                }
            }
        } catch (errLegado) {
            // Ignora caso logs_sistema ainda não exista
        }

        const formatarPartesBR = (dataValor) => {
            const dt = new Date(dataValor);
            if (isNaN(dt.getTime())) {
                return { chaveOrdem: "0000-00-00", dataBR: "Sem data", horario: "00:00:00" };
            }
            const partes = new Intl.DateTimeFormat("pt-BR", {
                timeZone: "America/Sao_Paulo",
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: false
            }).formatToParts(dt);

            const get = (type) => (partes.find(p => p.type === type) || {}).value || "00";
            const dia = get("day");
            const mes = get("month");
            const ano = get("year");
            const hora = get("hour");
            const min = get("minute");
            const seg = get("second");

            return {
                chaveOrdem: `${ano}-${mes}-${dia}`,
                dataBR: `${dia}/${mes}/${ano}`,
                horario: `${hora}:${min}:${seg}`
            };
        };

        // Carrega mapas de espaços e cards para exibir nome/título inclusive nos logs antigos já salvos
        const [espacosRows] = await dbPromise.query("SELECT id, nome FROM espacos_trabalho");
        const mapaEspacos = new Map((espacosRows || []).map(e => [String(e.id), e.nome]));
        (espacosRows || []).forEach(e => cacheNomesEspacos.set(String(e.id), e.nome));

        const [cardsRows] = await dbPromise.query("SELECT id, titulo FROM kanban_cards");
        const mapaCards = new Map((cardsRows || []).map(c => [String(c.id), c.titulo]));

        const enriquecerTextoLog = (texto) => {
            let resTxt = String(texto || "").replace(
                /(Workspace|Espa[cç]o(?:\s+de\s+Trabalho)?)\s+ID:?\s*(\d+)(?!\s*\()/gi,
                (match, _prefixo, idStr) => {
                    const nomeEsp = mapaEspacos.get(String(idStr));
                    return nomeEsp ? `${match} (${nomeEsp})` : match;
                }
            );

            resTxt = resTxt.replace(
                /(Card)\s*(?:ID:?\s*|#)(\d+)(?!\s*\()/gi,
                (match, _prefixo, idStr) => {
                    const tituloCard = mapaCards.get(String(idStr));
                    return tituloCard ? `${match} ("${tituloCard}")` : match;
                }
            );

            return resTxt;
        };

        const todosEventos = [];

        rowsLegado.forEach(r => {
            const acaoBruta = r.detalhes ? `${r.acao}: ${r.detalhes}` : (r.acao || "Ação registrada");
            todosEventos.push({
                criado_em: r.data_hora,
                modulo: r.modulo || "Sistema",
                acao: enriquecerTextoLog(acaoBruta),
                tipo: "auditoria_anterior",
                dispositivo: {
                    resumo: "Não registrado (log anterior)",
                    sistema: null,
                    navegador: null,
                    tipo: null,
                    ip: null
                }
            });
        });

        rowsAtividade.forEach(r => {
            todosEventos.push({
                criado_em: r.criado_em,
                modulo: r.modulo || "Sistema",
                acao: enriquecerTextoLog(r.acao),
                tipo: r.tipo_acao || "acao",
                dispositivo: {
                    resumo: r.dispositivo_resumo || "Não identificado",
                    sistema: r.dispositivo_os || null,
                    navegador: r.dispositivo_navegador || null,
                    tipo: r.dispositivo_tipo || null,
                    ip: r.ip || null
                }
            });
        });

        todosEventos.sort((a, b) => new Date(a.criado_em).getTime() - new Date(b.criado_em).getTime());

        // 4. Agrupa por data (chaves mais recentes primeiro; registros em ordem cronológica dentro do dia)
        const gruposTemp = new Map();

        todosEventos.forEach(ev => {
            const { chaveOrdem, dataBR, horario } = formatarPartesBR(ev.criado_em);
            if (!gruposTemp.has(chaveOrdem)) {
                gruposTemp.set(chaveOrdem, {
                    dataBR,
                    dispositivosSet: new Set(),
                    ultimo_modulo_acessado: ev.modulo,
                    registros: []
                });
            }

            const grupo = gruposTemp.get(chaveOrdem);
            grupo.ultimo_modulo_acessado = ev.modulo;

            const dispLabel = ev.dispositivo.ip
                ? `${ev.dispositivo.resumo} (IP: ${ev.dispositivo.ip})`
                : ev.dispositivo.resumo;
            if (dispLabel) grupo.dispositivosSet.add(dispLabel);

            grupo.registros.push({
                horario,
                modulo: ev.modulo,
                acao: ev.acao,
                tipo: ev.tipo,
                dispositivo: ev.dispositivo
            });
        });

        const historicoPorData = {};
        const datasOrdenadasDesc = Array.from(gruposTemp.keys()).sort((a, b) => b.localeCompare(a));

        datasOrdenadasDesc.forEach(chaveOrdem => {
            const g = gruposTemp.get(chaveOrdem);
            historicoPorData[g.dataBR] = {
                total_acoes: g.registros.length,
                ultimo_modulo_acessado: g.ultimo_modulo_acessado,
                dispositivos_utilizados: Array.from(g.dispositivosSet),
                registros: g.registros
            };
        });

        const agoraFmt = formatarPartesBR(new Date());
        const resultado = {
            usuario: {
                id: usuarioInfo.id,
                nome: usuarioInfo.nome,
                email: usuarioInfo.email,
                perfil: usuarioInfo.perfil ? String(usuarioInfo.perfil).replace(/_/g, " ").toUpperCase() : null
            },
            gerado_em: `${agoraFmt.dataBR} às ${agoraFmt.horario}`,
            total_registros: todosEventos.length,
            historico_por_data: historicoPorData
        };

        const nomeArquivoSlug = String(usuarioInfo.nome || "usuario")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-zA-Z0-9]+/g, "_")
            .replace(/^_+|_+$/g, "")
            .toLowerCase();

        const nomeArquivo = `logs_${nomeArquivoSlug || "usuario"}_${agoraFmt.chaveOrdem}.json`;

        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="${nomeArquivo}"`);
        return res.send(JSON.stringify(resultado, null, 2));
    } catch (err) {
        console.error("Erro ao exportar logs do usuário:", err);
        return res.status(500).json({ success: false, message: "Erro interno ao gerar o arquivo de logs." });
    }
});

//---------------------------------------------------ROTAS DO SISTEMA---------------------------------------------------
const authRoutes = require("./routes/auth");
app.use("/", authRoutes);

const usuariosRoutes = require("./routes/usuarios");
app.use("/", usuariosRoutes);

const caixasRoutes = require("./routes/caixas");
app.use("/", caixasRoutes);

const fornecedoresRoutes = require("./routes/fornecedores");
app.use("/", fornecedoresRoutes);

const checklistMotoristasRoutes = require("./routes/checklistMotoristas");
app.use("/", checklistMotoristasRoutes);

const notificacoesRoutes = require("./routes/notificacoes");
app.use("/", notificacoesRoutes);

const veiculosRoutes = require("./routes/veiculos");
app.use("/", veiculosRoutes);

const entregasRoutes = require("./routes/entregas");
app.use("/", entregasRoutes);

const chapasRoutes = require("./routes/chapas");
app.use("/", chapasRoutes);

const entradasSaidasRoutes = require("./routes/entradasSaidas");
app.use("/", entradasSaidasRoutes);

const cadernosRoutes = require("./routes/cadernos");
app.use("/", cadernosRoutes);

const producaoRoutes = require("./routes/producao");
app.use("/", producaoRoutes);

const propostasRoutes = require("./routes/propostas");
app.use("/", propostasRoutes);

const gabaritosRoutes = require("./routes/gabaritos");
app.use("/", gabaritosRoutes);

const pagamentosRoutes = require("./routes/pagamentos");
app.use("/", pagamentosRoutes);

const diaristasRoutes = require("./routes/diaristas");
app.use("/", diaristasRoutes);

const mensagensRoutes = require("./routes/mensagens");
app.use("/", mensagensRoutes);

const workspacesRoutes = require("./routes/workspaces");
app.use("/", workspacesRoutes);

const kanbanRoutes = require("./routes/kanban");
app.use("/", kanbanRoutes);

const qrGeneratorRoutes = require("./routes/qrGenerator");
app.use("/", qrGeneratorRoutes);

const termosRoutes = require("./routes/termos");
app.use(termosRoutes);

const enviosRoutes = require("./routes/envios");
app.use("/", enviosRoutes);

const downloadsRoutes = require("./routes/downloads");
app.use("/", downloadsRoutes);

const facasRoutes = require('./routes/facas');
app.use('/', facasRoutes);

const testeRoutes = require('./routes/testes');
app.use('/', testeRoutes);

// ROTA DA AUDITORIA (LOGS) - Sem View
app.get("/logs", async (req, res) => {
    if (!req.session.user || req.session.user.tipo_usuario !== 'admin') {
        return res.status(403).send("Acesso restrito a administradores.");
    }
    
    try {
        // Traz as últimas 500 ações registadas
        const [logs] = await db.promise().query("SELECT * FROM logs_sistema ORDER BY data_hora DESC LIMIT 500");
        res.json(logs); // Envia direto como JSON
    } catch (err) {
        console.error("Erro ao buscar logs:", err);
        res.status(500).send("Erro interno ao aceder à auditoria.");
    }
});

// HELPER: LISTA CONSOLIDADA DE TODOS OS USUÁRIOS ONLINE NOS BOARDS KANBAN
function listarOnlineTodosBoards() {
    return Array.from(kanbanPresenca.values()).map(u => ({
        nome: u.nome,
        foto: u.foto || null,
        espaco_id: u.espaco_id,
        espaco_nome: cacheNomesEspacos.get(String(u.espaco_id)) || null,
        online: true
    }));
}

function emitirOnlineTodosBoards() {
    io.to("kanban_workspaces_overview").emit("kanban:all_online_users", listarOnlineTodosBoards());
}

//WEB SOCKETS DO CRUD DO KANBAN E PRESENÇA
io.on("connection", (socket) => {
    
    // ======== NOVO SISTEMA DE PRESENÇA NO WORKSPACE ========
    socket.on("kanban:watch_all_workspaces", () => {
        socket.join("kanban_workspaces_overview");
        socket.emit("kanban:all_online_users", listarOnlineTodosBoards());
    });

    socket.on("kanban:join_workspace", (dados) => {
        const { espaco_id, nome } = dados;
        const fotoSessao = socket.request?.session?.user?.foto || null;
        socket.join(`workspace_${espaco_id}`);
        kanbanPresenca.set(socket.id, { nome, espaco_id, foto: fotoSessao });

        const usuariosNoEspaco = Array.from(kanbanPresenca.values()).filter(u => u.espaco_id == espaco_id);
        io.to(`workspace_${espaco_id}`).emit("kanban:online_users", usuariosNoEspaco);
        emitirOnlineTodosBoards();
    });

    socket.on("disconnect", () => {
        if (kanbanPresenca.has(socket.id)) {
            const user = kanbanPresenca.get(socket.id);
            kanbanPresenca.delete(socket.id);
            
            const usuariosNoEspaco = Array.from(kanbanPresenca.values()).filter(u => u.espaco_id == user.espaco_id);
            io.to(`workspace_${user.espaco_id}`).emit("kanban:online_users", usuariosNoEspaco);
            emitirOnlineTodosBoards();
        }
    });
    // =======================================================

    const atualizarSessaoDoSocket = (nomeFallback, acao, modulo = "Kanban") => {
        const sid = socket.request && socket.request.sessionID;
        if (sid && sessoesAtivas.has(sid)) {
            gerenciarSessoes.atualizarPorSessao(sid, acao, modulo);
        } else if (nomeFallback) {
            gerenciarSessoes.atualizarPorNomeUsuario(nomeFallback, acao, modulo);
        }
    };

    // CRIAR NOVA ETIQUETA
    socket.on("nova_etiqueta", (dados) => {
        const userPresenca = kanbanPresenca.get(socket.id);
        db.query("INSERT INTO kanban_etiquetas (espaco_id, nome, cor) VALUES (?, ?, ?)", 
        [dados.espaco_id, dados.nome, dados.cor], (err, result) => {
            if (!err) {
                atualizarSessaoDoSocket(userPresenca?.nome, `Adicionou a etiqueta "${dados.nome}" no Kanban`);
                io.emit("nova_etiqueta_criada", { 
                    id: result.insertId, 
                    espaco_id: dados.espaco_id, 
                    nome: dados.nome, 
                    cor: dados.cor 
                });
            } else {
                console.error("Erro ao criar etiqueta:", err);
            }
        });
    });

    // APAGAR ETIQUETA
    socket.on("deletar_etiqueta", (id) => {
        const userPresenca = kanbanPresenca.get(socket.id);
        const usuarioNome = userPresenca ? userPresenca.nome : 'Usuário do Workspace';

        db.query("SELECT nome FROM kanban_etiquetas WHERE id = ?", [id], (err, rows) => {
            const nomeEtiqueta = (rows && rows.length > 0) ? rows[0].nome : `ID ${id}`;

            db.query("DELETE FROM kanban_etiquetas WHERE id = ?", [id], (errDel) => {
                if (!errDel) {
                    registrarLogSistema(usuarioNome, 'Exclusão', 'Kanban Etiquetas', `Apagou a etiqueta "${nomeEtiqueta}".`);
                    atualizarSessaoDoSocket(userPresenca?.nome, `Excluiu a etiqueta "${nomeEtiqueta}" no Kanban`);
                    io.emit("etiqueta_deletada_global", id);
                } else {
                    console.error("Erro ao deletar etiqueta:", errDel);
                }
            });
        });
    });

    //CRIAR NOVA COLUNA
    socket.on("nova_coluna", (dados) => {
        const userPresenca = kanbanPresenca.get(socket.id);
        db.query("SELECT MAX(ordem) as max_ordem FROM kanban_colunas WHERE espaco_id = ?", [dados.espaco_id], (err, result) => {
            const ordem = (result[0].max_ordem || 0) + 1;

            db.query("INSERT INTO kanban_colunas (titulo, ordem, cor, espaco_id) VALUES (?, ?, ?, ?)",
                [dados.titulo, ordem, dados.cor, dados.espaco_id], (err, insertRes) => {
                    if (err) return console.error(err);

                    atualizarSessaoDoSocket(userPresenca?.nome, `Adicionou a coluna "${dados.titulo}" no Kanban`);

                    io.emit("coluna_criada", {
                        id: insertRes.insertId,
                        titulo: dados.titulo,
                        ordem: ordem,
                        cor: dados.cor,
                        espaco_id: dados.espaco_id
                    });
                });
        });
    });

    //EDITAR COR DA COLUNA
    socket.on("atualizar_cor_coluna", (dados) => {
        const userPresenca = kanbanPresenca.get(socket.id);
        db.query("SELECT titulo FROM kanban_colunas WHERE id = ?", [dados.colunaId], (errSel, rows) => {
            const nomeCol = (rows && rows.length > 0) ? rows[0].titulo : `#${dados.colunaId}`;
            db.query("UPDATE kanban_colunas SET cor = ? WHERE id = ?", [dados.cor, dados.colunaId], (err) => {
                if (err) return console.error(err);
                atualizarSessaoDoSocket(userPresenca?.nome, `Alterou a cor da coluna "${nomeCol}" no Kanban`);
                io.emit("cor_coluna_atualizada", dados);
            });
        });
    });

    //EDITAR TÍTULO DA COLUNA 
    socket.on("atualizar_titulo_coluna", (dados) => {
        const userPresenca = kanbanPresenca.get(socket.id);
        db.query("UPDATE kanban_colunas SET titulo = ? WHERE id = ?", [dados.titulo, dados.colunaId], (err) => {
            if (err) return console.error(err);
            atualizarSessaoDoSocket(userPresenca?.nome, `Renomeou uma coluna para "${dados.titulo}" no Kanban`);
            io.emit("titulo_coluna_atualizado", dados);
        });
    });

    //APAGAR COLUNA
    socket.on("deletar_coluna", (colunaId) => {
        const userPresenca = kanbanPresenca.get(socket.id);
        const usuarioNome = userPresenca ? userPresenca.nome : 'Usuário do Workspace';

        db.query(
            `SELECT kc.titulo, kc.espaco_id, et.nome AS espaco_nome
             FROM kanban_colunas kc
             LEFT JOIN espacos_trabalho et ON et.id = kc.espaco_id
             WHERE kc.id = ?`,
            [colunaId],
            (err, rows) => {
                const tituloColuna = (rows && rows.length > 0) ? rows[0].titulo : `ID ${colunaId}`;
                const espacoId = (rows && rows.length > 0) ? rows[0].espaco_id : '?';
                const espacoNome = (rows && rows.length > 0) ? rows[0].espaco_nome : null;
                const espacoLabel = espacoNome ? `Workspace ID ${espacoId} (${espacoNome})` : `Workspace ID ${espacoId}`;

                db.query("DELETE FROM kanban_colunas WHERE id = ?", [colunaId], (errDel) => {
                    if (errDel) return console.error(errDel);
                    
                    registrarLogSistema(usuarioNome, 'Exclusão', 'Kanban Colunas', `Apagou permanentemente a coluna "${tituloColuna}" do ${espacoLabel}.`);
                    atualizarSessaoDoSocket(userPresenca?.nome, `Excluiu a coluna "${tituloColuna}" do ${espacoLabel}`);

                    io.emit("coluna_deletada", colunaId);
                });
            }
        );
    });

    // =========================================================================
    // REORDENAR COLUNAS (Mover para esquerda/direita)
    // =========================================================================
    socket.on("reordenar_colunas", async (dados) => {
        try {
            const { espacoId, novaOrdemIds } = dados;
            if (!novaOrdemIds || !Array.isArray(novaOrdemIds)) return;

            // Executa a atualização de ordem para todas as colunas
            const promises = novaOrdemIds.map((id, index) => {
                return db.promise().query("UPDATE kanban_colunas SET ordem = ? WHERE id = ?", [index, id]);
            });

            await Promise.all(promises);

            const userPresenca = kanbanPresenca.get(socket.id);
            const usuarioNome = userPresenca ? userPresenca.nome : 'Usuário do Workspace';
            const espacoNome = await obterNomeEspaco(espacoId);
            const espacoLabel = espacoNome ? `Workspace ID ${espacoId} (${espacoNome})` : `Workspace ID ${espacoId}`;

            // Registar no log de auditoria
            registrarLogSistema(usuarioNome, 'Reordenação', 'Kanban Colunas', `Reordenou a posição das colunas no ${espacoLabel}.`);
            atualizarSessaoDoSocket(userPresenca?.nome, `Reordenou a posição das colunas no ${espacoLabel}`);

            // Avisa todos os clientes conectados para sincronizar visualmente
            io.emit('colunas_reordenadas', dados);
        } catch (error) {
            console.error("Erro ao reordenar colunas:", error);
        }
    });

    //CRIAR CARD
    socket.on("novo_card", (dados) => {
        db.query("INSERT INTO kanban_cards (coluna_id, titulo, descricao, ordem) VALUES (?, ?, ?, 999)",
            [dados.colunaId, dados.titulo, dados.descricao], (err, result) => {
                if (err) return console.error(err);
                const newId = result.insertId;
                const usuarioCriador = dados.usuario || 'Sistema';

                db.query("SELECT titulo FROM kanban_colunas WHERE id = ?", [dados.colunaId], (errCol, colRows) => {
                    const nomeColuna = (colRows && colRows.length > 0) ? colRows[0].titulo : `ID ${dados.colunaId}`;
                    registrarRastreioCard(
                        "CRIADO",
                        `Card #${newId} ("${dados.titulo}") criado na coluna "${nomeColuna}" por ${usuarioCriador}`,
                        { card_id: newId, titulo: dados.titulo, coluna_id: dados.colunaId, coluna_nome: nomeColuna, usuario: usuarioCriador, sessionId: socket.request?.sessionID || null }
                    );
                });

                db.query("INSERT INTO kanban_historico (card_id, acao, usuario) VALUES (?, 'Card Criado', ?)", [newId, usuarioCriador]);
                db.query("INSERT INTO notificacoes (mensagem, tipo) VALUES (?, 'kanban')", [`${usuarioCriador} criou o card: "${dados.titulo}"`]);

                db.query("SELECT * FROM kanban_cards WHERE id = ?", [newId], (err, rows) => {
                    if (rows && rows.length > 0) {
                        const newCard = rows[0];
                        newCard.usuario = usuarioCriador;
                        io.emit("card_criado", newCard);
                    }
                });
            });
    });

    // WEBSOCKET: MOVER E REORDENAR CARDS
    socket.on('mover_card', async (dados) => {
        try {
            const dbPromise = db.promise();

            // Consulta estado anterior para rastreio da trajetória
            const [[estadoAnterior]] = await dbPromise.query(
                `SELECT kc.titulo, kc.coluna_id, kcol.titulo AS coluna_nome
                 FROM kanban_cards kc
                 LEFT JOIN kanban_colunas kcol ON kcol.id = kc.coluna_id
                 WHERE kc.id = ?`,
                [dados.cardId]
            );

            await dbPromise.query("UPDATE kanban_cards SET coluna_id = ? WHERE id = ?", [dados.novaColunaId, dados.cardId]);

            if (dados.novaOrdemArray && dados.novaOrdemArray.length > 0) {
                for (let i = 0; i < dados.novaOrdemArray.length; i++) {
                    await dbPromise.query("UPDATE kanban_cards SET ordem = ? WHERE id = ?", [i, dados.novaOrdemArray[i]]);
                }
            }

            const tituloCard = estadoAnterior ? estadoAnterior.titulo : "um card";
            const colOrigemNome = estadoAnterior ? (estadoAnterior.coluna_nome || estadoAnterior.coluna_id) : "N/A";
            const colOrigemId = estadoAnterior ? estadoAnterior.coluna_id : "N/A";

            await registrarRastreioCard(
                "MOVIDO",
                `Card #${dados.cardId} ("${tituloCard}") | "${colOrigemNome}" -> "${dados.nomeColuna || dados.novaColunaId}" | Por: ${dados.usuario || 'Sistema'}`,
                {
                    card_id: dados.cardId,
                    titulo: tituloCard,
                    coluna_origem: { id: colOrigemId, nome: colOrigemNome },
                    coluna_destino: { id: dados.novaColunaId, nome: dados.nomeColuna || null },
                    usuario: dados.usuario || 'Sistema',
                    sessionId: socket.request?.sessionID || null
                }
            );

            const acaoTexto = dados.nomeColuna ? `Movido para ${dados.nomeColuna}` : 'Moveu ou reordenou o card';

            await dbPromise.query(
                "INSERT INTO kanban_historico (card_id, acao, usuario) VALUES (?, ?, ?)",
                [dados.cardId, acaoTexto, dados.usuario || 'Sistema']
            );

            if (dados.nomeColuna) {
                await dbPromise.query("INSERT INTO notificacoes (mensagem, tipo) VALUES (?, 'kanban')", [`${dados.usuario || 'Sistema'} moveu o card "${tituloCard}" para a coluna "${dados.nomeColuna}"`]);
            }

            io.emit('card_movido', {
                ...dados,
                colunaAnteriorId: colOrigemId
            });

        } catch (error) {
            console.error("[RASTREIO CARD] Erro ao mover e reordenar card:", error);
        }
    });

    // EDITAR CARD KANBAN (ÚNICO E MULTI-DADOS)
    socket.on("atualizar_card", async (dados) => {
        try {
            const dbPromise = db.promise();

            // Captura estado anterior para auditar exatamente o que o usuário alterou no Ecoflow
            const [[cardAntes]] = await dbPromise.query(
                `SELECT kc.*, kcol.titulo AS coluna_nome
                 FROM kanban_cards kc
                 LEFT JOIN kanban_colunas kcol ON kcol.id = kc.coluna_id
                 WHERE kc.id = ?`,
                [dados.id]
            );

            const query = "UPDATE kanban_cards SET titulo = ?, descricao = ?, concluido = ?, prazo = ?, prioridade = ?, percas_pintura = ?, percas_corte = ? WHERE id = ?";
            const valores = [
                dados.titulo,
                dados.descricao,
                dados.concluido,
                dados.prazo || null,
                dados.prioridade || 'normal',
                dados.percas_pintura || null,
                dados.percas_corte || null,
                dados.id
            ];

            await dbPromise.query(query, valores);

            if (dados.etiquetas !== undefined) {
                await dbPromise.query("DELETE FROM kanban_cards_etiquetas WHERE card_id = ?", [dados.id]);
                if (dados.etiquetas.length > 0) {
                    const values = dados.etiquetas.map(tagId => [dados.id, tagId]);
                    await dbPromise.query("INSERT INTO kanban_cards_etiquetas (card_id, etiqueta_id) VALUES ?", [values]);
                }
            }

            const [[cardAtual]] = await dbPromise.query(
                `SELECT kc.coluna_id, kcol.titulo AS coluna_nome
                 FROM kanban_cards kc
                 LEFT JOIN kanban_colunas kcol ON kcol.id = kc.coluna_id
                 WHERE kc.id = ?`,
                [dados.id]
            );

            const auditoriaObs = auditarEdicaoDescricaoEcoflow(cardAntes ? cardAntes.descricao : "", dados.descricao || "");
            const outrosCampos = [];
            if (cardAntes) {
                if ((cardAntes.titulo || "") !== (dados.titulo || "")) outrosCampos.push("título");
                if (Boolean(cardAntes.concluido) !== Boolean(dados.concluido)) outrosCampos.push("status");
                const prazoAntes = cardAntes.prazo ? new Date(cardAntes.prazo).toISOString().split("T")[0] : "";
                if (prazoAntes !== (dados.prazo || "")) outrosCampos.push("prazo");
                if ((cardAntes.prioridade || "normal") !== (dados.prioridade || "normal")) outrosCampos.push("prioridade");
            }

            const resumoPartes = auditoriaObs.partes_alteradas.map(p => p.parte).join(", ");
            const pres = auditoriaObs.preservacao;
            const statusPreservacao = pres.formatacao_e_demais_itens_preservados
                ? `PRESERVADOS (${pres.demais_itens_preservados} itens, ${pres.checkboxes_marcados_depois} checks)`
                : `ALERTA (${pres.demais_itens_preservados} itens)`;

            const tituloFinalCard = (dados.titulo && String(dados.titulo).trim()) || (cardAntes && cardAntes.titulo) || `Card #${dados.id}`;
            const obsAntesLimpa = String(cardAntes ? cardAntes.descricao || "" : "").replace(/<[^>]*>/g, "").replace(/&nbsp;/gi, " ").trim();
            const observacaoEraVazia = obsAntesLimpa.length === 0;

            await registrarRastreioCard(
                "ECOFLOW_ATUALIZADO",
                `[ECOFLOW] Card #${dados.id} ("${tituloFinalCard}") | Obs. alterada: ${auditoriaObs.observacao_alterada ? `SIM (${resumoPartes})` : "NÃO"}${outrosCampos.length ? ` | Campos: ${outrosCampos.join(", ")}` : ""} | Demais itens: ${statusPreservacao} | Por: ${dados.usuario || "Sistema"}`,
                {
                    origem_alteracao: "ECOFLOW",
                    card_id: dados.id,
                    titulo: tituloFinalCard,
                    coluna_id: cardAtual?.coluna_id || null,
                    coluna_nome: cardAtual?.coluna_nome || null,
                    usuario: dados.usuario || "Sistema",
                    sessionId: socket.request?.sessionID || null,
                    observacao_era_vazia: observacaoEraVazia,
                    outros_campos_alterados: outrosCampos,
                    auditoria_observacao: auditoriaObs
                },
                "ECOFLOW"
            );

            io.emit("card_atualizado", {
                ...dados,
                coluna_id: cardAtual ? cardAtual.coluna_id : undefined,
                coluna_nome: cardAtual ? cardAtual.coluna_nome : undefined
            });

            const acao = dados.concluido ? "Marcado como Concluído" : "Informações atualizadas";
            await dbPromise.query(
                "INSERT INTO kanban_historico (card_id, acao, usuario) VALUES (?, ?, ?)",
                [dados.id, acao, dados.usuario || 'Sistema']
            );

            await dbPromise.query("INSERT INTO notificacoes (mensagem, tipo) VALUES (?, 'kanban')", [`${dados.usuario || 'Sistema'} atualizou o card: "${dados.titulo}"`]);
        } catch (err) {
            console.error("[RASTREIO CARD] Erro ao atualizar card:", err);
        }
    });

    // APAGAR CARD
    socket.on("deletar_card", async (dados) => {
        const cardId = typeof dados === 'object' ? dados.id : dados;
        const usuario = typeof dados === 'object' && dados.usuario ? dados.usuario : 'Um colega';
        const silencioso = typeof dados === 'object' && !!dados.silencioso;

        // Se for remoção silenciosa (transferência entre workspaces), NÃO apaga do banco
        if (silencioso) {
            await registrarRastreioCard(
                "TRANSFERIDO",
                `Card #${cardId} removido visualmente do board anterior (mantido no DB) | Por: ${usuario}`,
                { card_id: cardId, usuario, silencioso: true }
            );
            io.emit("card_deletado", { id: cardId, usuario, silencioso: true });
            return;
        }

        try {
            const dbPromise = db.promise();
            const [[infoCard]] = await dbPromise.query(
                `SELECT kc.titulo, kc.coluna_id, kcol.titulo AS coluna_nome
                 FROM kanban_cards kc
                 LEFT JOIN kanban_colunas kcol ON kcol.id = kc.coluna_id
                 WHERE kc.id = ?`,
                [cardId]
            );

            const tituloCard = infoCard ? infoCard.titulo : "um card";

            await dbPromise.query("DELETE FROM kanban_cards WHERE id = ?", [cardId]);

            await registrarRastreioCard(
                "EXCLUIDO",
                `Card #${cardId} ("${tituloCard}") excluído da coluna "${infoCard?.coluna_nome || 'N/A'}" | Por: ${usuario}`,
                {
                    card_id: cardId,
                    titulo: tituloCard,
                    coluna_id: infoCard?.coluna_id || null,
                    coluna_nome: infoCard?.coluna_nome || null,
                    usuario,
                    sessionId: socket.request?.sessionID || null
                }
            );

            registrarLogSistema(usuario, 'Exclusão', 'Kanban Cards', `Excluiu o card "${tituloCard}" (ID ${cardId}).`);
            await dbPromise.query("INSERT INTO notificacoes (mensagem, tipo) VALUES (?, 'kanban')", [`${usuario} excluiu o card "${tituloCard}"`]);

            io.emit("card_deletado", { id: cardId, usuario, silencioso: false });
        } catch (err) {
            console.error("[RASTREIO CARD] Erro ao excluir card:", err);
        }
    });
});

//ROTA PARA PINGAR A SESSÃO ENQUANTO ESTIVER COM ABA ABERTA. EVITA DESCONEXÕES INESPERADAS
app.get("/ping-sessao", (req, res) => {
    if (req.session.user) {
        return res.status(200).json({ status: "ativo" });
    }
    return res.status(401).json({ status: "expirado" });
});


app.use(notFoundHandler);     
app.use(globalErrorHandler);
server.listen(PORT, '0.0.0.0', () => console.log("Servidor rodando na porta " + PORT));