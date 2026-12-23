const express = require("express");
const router = express.Router();
const db = require("../db");
const fs = require("fs");
const path = require("path");

const { uploadVeiculosFotos, uploadVeiculosManutencao } = require("../config/uploadConfig");
const veiculosView = require("../views/veiculosView");
const veiculoDetalhes = require("../views/veiculoDetalhes");

// =========================================================================
// HELPERS DE SCHEMA (PLACA + ALERTAS), PARSE E CÁLCULO DE VENCIMENTO
// =========================================================================
let tabelaAlertasCriada = false;
let colunaPlacaVerificada = false;

async function garantirColunaPlaca() {
    if (colunaPlacaVerificada) return;
    try {
        const [cols] = await db.promise().query(
            `SELECT COLUMN_NAME
             FROM INFORMATION_SCHEMA.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = 'veiculos'
               AND COLUMN_NAME = 'placa'`
        );
        if (!cols || cols.length === 0) {
            await db.promise().query("ALTER TABLE veiculos ADD COLUMN placa VARCHAR(20) NULL AFTER modelo");
        }
        colunaPlacaVerificada = true;
    } catch (err) {
        console.error("Erro ao verificar/criar coluna placa em veiculos:", err);
    }
}

async function garantirTabelaAlertas() {
    if (tabelaAlertasCriada) return;
    const dbPromise = db.promise();
    await dbPromise.query(`
        CREATE TABLE IF NOT EXISTS veiculo_alertas (
            id INT AUTO_INCREMENT PRIMARY KEY,
            veiculo_id INT NOT NULL,
            item VARCHAR(120) NOT NULL,
            tipo_alerta ENUM('km', 'meses', 'ambos') NOT NULL DEFAULT 'ambos',
            intervalo_km INT NULL,
            intervalo_meses INT NULL,
            ultimo_km INT NULL,
            ultima_data DATE NULL,
            proxima_data DATE NULL,
            observacao TEXT NULL,
            criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            atualizado_por VARCHAR(120) NULL,
            INDEX idx_va_veiculo (veiculo_id)
        )
    `);

    const [cols] = await dbPromise.query(
        `SELECT COLUMN_NAME
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = 'veiculo_alertas'
           AND COLUMN_NAME IN ('proxima_data', 'documento', 'ativo', 'oficina', 'mecanico', 'valor')`
    );
    const existentes = new Set((cols || []).map(c => c.COLUMN_NAME));
    if (!existentes.has("proxima_data")) {
        await dbPromise.query("ALTER TABLE veiculo_alertas ADD COLUMN proxima_data DATE NULL AFTER ultima_data");
    }
    if (!existentes.has("documento")) {
        await dbPromise.query("ALTER TABLE veiculo_alertas ADD COLUMN documento VARCHAR(255) NULL AFTER observacao");
    }
    if (!existentes.has("ativo")) {
        await dbPromise.query("ALTER TABLE veiculo_alertas ADD COLUMN ativo TINYINT(1) NOT NULL DEFAULT 1 AFTER documento");
    }
    if (!existentes.has("oficina")) {
        await dbPromise.query("ALTER TABLE veiculo_alertas ADD COLUMN oficina VARCHAR(120) NULL AFTER ativo");
    }
    if (!existentes.has("mecanico")) {
        await dbPromise.query("ALTER TABLE veiculo_alertas ADD COLUMN mecanico VARCHAR(120) NULL AFTER oficina");
    }
    if (!existentes.has("valor")) {
        await dbPromise.query("ALTER TABLE veiculo_alertas ADD COLUMN valor DECIMAL(10,2) NULL AFTER mecanico");
    }

    tabelaAlertasCriada = true;
}

function normalizarPlaca(val) {
    const limpa = String(val || "")
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, 7);
    if (!limpa) return null;
    if (limpa.length === 7 && /^\d{4}$/.test(limpa.slice(3))) {
        return `${limpa.slice(0, 3)}-${limpa.slice(3)}`;
    }
    return limpa;
}

function parseIntKM(val) {
    if (val === undefined || val === null || val === "") return 0;
    const limpo = String(val).replace(/\./g, "").replace(/[^\d]/g, "");
    return limpo ? parseInt(limpo, 10) : 0;
}

function parseDecimalValor(val) {
    if (val === undefined || val === null || val === "") return 0;
    const s = String(val).trim();
    const normalizado = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
    const num = parseFloat(normalizado);
    return Number.isFinite(num) ? num : 0;
}

function parseDataLocal(d) {
    if (!d) return null;
    if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d)) {
        const [y, m, day] = d.slice(0, 10).split("-").map(Number);
        return new Date(y, m - 1, day);
    }
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return null;
    return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

function adicionarMeses(dtBase, meses) {
    const dt = new Date(dtBase.getFullYear(), dtBase.getMonth(), dtBase.getDate());
    const diaOriginal = dt.getDate();
    dt.setMonth(dt.getMonth() + Number(meses || 0));
    if (dt.getDate() < diaOriginal) {
        dt.setDate(0);
    }
    return dt;
}

function formatIsoDate(dt) {
    if (!dt) return null;
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const d = String(dt.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function calcularStatusAlerta(alerta, kmAtualVeiculo) {
    const kmAtual = Number(kmAtualVeiculo || 0);
    const tipo = alerta.tipo_alerta || "ambos";
    const usaKm = (tipo === "km" || tipo === "ambos") && Number(alerta.intervalo_km) > 0;
    const usaMeses =
        (tipo === "meses" || tipo === "ambos") &&
        (Boolean(alerta.proxima_data) || (Number(alerta.intervalo_meses) > 0 && Boolean(alerta.ultima_data)));

    let statusKm = "ok";
    let proximoKm = null;
    let kmRestante = null;
    let pctKm = 0;

    if (usaKm) {
        const intervalo = Number(alerta.intervalo_km);
        const ultimo = alerta.ultimo_km != null ? Number(alerta.ultimo_km) : kmAtual;
        proximoKm = ultimo + intervalo;
        kmRestante = proximoKm - kmAtual;
        const rodado = Math.max(0, kmAtual - ultimo);
        pctKm = Math.min(100, Math.max(0, Math.round((rodado / intervalo) * 100)));

        const margemAlertaKm = Math.min(1000, Math.max(300, Math.round(intervalo * 0.15)));
        if (kmRestante <= 0) statusKm = "vencido";
        else if (kmRestante <= margemAlertaKm) statusKm = "proximo";
    }

    let statusTempo = "ok";
    let proximaData = null;
    let diasRestantes = null;
    let pctTempo = 0;

    if (usaMeses) {
        const agora = new Date();
        const hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
        const dtUltima = parseDataLocal(alerta.ultima_data);
        const dtProx = alerta.proxima_data
            ? parseDataLocal(alerta.proxima_data)
            : (dtUltima ? adicionarMeses(dtUltima, Number(alerta.intervalo_meses)) : null);

        if (dtProx) {
            proximaData = formatIsoDate(dtProx);
            diasRestantes = Math.ceil((dtProx.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));

            const dtBase = dtUltima || parseDataLocal(alerta.criado_em) || hoje;
            const totalDias = Math.max(1, Math.round((dtProx.getTime() - dtBase.getTime()) / (1000 * 60 * 60 * 24)));
            const diasPassados = Math.max(0, Math.round((hoje.getTime() - dtBase.getTime()) / (1000 * 60 * 60 * 24)));
            pctTempo = diasRestantes <= 0
                ? 100
                : Math.min(100, Math.max(0, Math.round((diasPassados / totalDias) * 100)));

            if (diasRestantes <= 0) statusTempo = "vencido";
            else if (diasRestantes <= 15) statusTempo = "proximo";
        }
    }

    const peso = { vencido: 3, proximo: 2, ok: 1 };
    let statusFinal = "ok";
    if (usaKm && peso[statusKm] > peso[statusFinal]) statusFinal = statusKm;
    if (usaMeses && peso[statusTempo] > peso[statusFinal]) statusFinal = statusTempo;

    const percentual = Math.max(usaKm ? pctKm : 0, usaMeses ? pctTempo : 0);

    return {
        ...alerta,
        usa_km: usaKm,
        usa_meses: usaMeses,
        status_km: statusKm,
        status_tempo: statusTempo,
        status: statusFinal,
        proximo_km: proximoKm,
        km_restante: kmRestante,
        proxima_data: proximaData,
        dias_restantes: diasRestantes,
        percentual
    };
}

async function registrarNotificacao(mensagem, tipo = "veiculo") {
    try {
        await db.promise().query(
            "INSERT INTO notificacoes (mensagem, tipo) VALUES (?, ?)",
            [mensagem, tipo]
        );
    } catch (err) {
        // Fallback caso a coluna tipo seja um ENUM sem 'veiculo'
        if (err && (err.errno === 1265 || err.code === "WARN_DATA_TRUNCATED") && tipo !== "caixa") {
            try {
                await db.promise().query(
                    "INSERT INTO notificacoes (mensagem, tipo) VALUES (?, 'caixa')",
                    [mensagem]
                );
                return;
            } catch (errFallback) {
                console.error("Erro no fallback de notificação:", errFallback);
            }
        }
        console.error("Erro ao registrar notificação de veículo:", err);
    }
}

function removerArquivoUpload(relPath) {
    if (!relPath) return;
    const p = path.join(__dirname, "..", "uploads", relPath);
    if (fs.existsSync(p)) {
        fs.unlink(p, () => { });
    }
}

function resolverRedirect(req, fallback = "/veiculos") {
    const dest = req.body && req.body.redirect_to;
    if (dest && typeof dest === "string" && dest.startsWith("/veiculos")) {
        return dest;
    }
    return fallback;
}

//------------------------------------------------------------------------------ROTAS PARA VEÍCULOS------------------------------------------------------------------------------
// LISTAR VEÍCULOS
router.get("/veiculos", async (req, res) => {
    if (!req.session.user) return res.redirect("/login");
    if (req.session.user.tipo_usuario !== "admin") return res.status(403).send("Acesso negado.");

    try {
        await garantirColunaPlaca();
        await garantirTabelaAlertas();
        const dbPromise = db.promise();

        const [veiculos] = await dbPromise.query("SELECT * FROM veiculos ORDER BY id DESC");
        if (!veiculos.length) return res.send(veiculosView(req.session.user, [], {}, {}));

        const ids = veiculos.map(v => v.id);
        const kmPorVeiculo = new Map(veiculos.map(v => [v.id, v.km]));

        const [checksRows] = await dbPromise.query(
            "SELECT * FROM veiculo_checklists WHERE veiculo_id IN (?) ORDER BY data_servico DESC, id DESC",
            [ids]
        );
        const [alertasRows] = await dbPromise.query(
            "SELECT * FROM veiculo_alertas WHERE veiculo_id IN (?) AND COALESCE(ativo, 1) = 1 ORDER BY id DESC",
            [ids]
        );

        const checksMap = {};
        (checksRows || []).forEach(r => {
            if (!checksMap[r.veiculo_id]) checksMap[r.veiculo_id] = [];
            checksMap[r.veiculo_id].push(r);
        });

        const alertasMap = {};
        (alertasRows || []).forEach(a => {
            if (!alertasMap[a.veiculo_id]) alertasMap[a.veiculo_id] = [];
            alertasMap[a.veiculo_id].push(calcularStatusAlerta(a, kmPorVeiculo.get(a.veiculo_id)));
        });

        res.send(veiculosView(req.session.user, veiculos, checksMap, alertasMap));
    } catch (err) {
        console.error("Erro ao listar veículos:", err);
        res.send("Erro ao carregar veículos.");
    }
});

// DETALHES DO VEÍCULO
router.get("/veiculos/:id", async (req, res) => {
    if (!req.session.user) return res.redirect("/login");
    if (req.session.user.tipo_usuario !== "admin") return res.status(403).send("Acesso negado.");

    const { id } = req.params;
    if (!/^\d+$/.test(id)) return res.redirect("/veiculos");

    try {
        await garantirColunaPlaca();
        await garantirTabelaAlertas();
        const dbPromise = db.promise();

        const [vRows] = await dbPromise.query("SELECT * FROM veiculos WHERE id = ? LIMIT 1", [id]);
        if (!vRows || !vRows.length) return res.redirect("/veiculos");

        const veiculo = vRows[0];

        const [checklists] = await dbPromise.query(
            "SELECT * FROM veiculo_checklists WHERE veiculo_id = ? ORDER BY data_servico DESC, id DESC",
            [id]
        );

        const [alertasRaw] = await dbPromise.query(
            "SELECT * FROM veiculo_alertas WHERE veiculo_id = ? ORDER BY id DESC",
            [id]
        );

        const [todosVeiculos] = await dbPromise.query(
            "SELECT id, marca, modelo, ano, placa, foto FROM veiculos ORDER BY id DESC"
        );

        const ordemPrioridade = { vencido: 0, proximo: 1, ok: 2 };
        const todosAlertas = (alertasRaw || []).map(a => calcularStatusAlerta(a, veiculo.km));

        const alertasAtivos = todosAlertas
            .filter(a => Number(a.ativo ?? 1) === 1)
            .sort((a, b) => ordemPrioridade[a.status] - ordemPrioridade[b.status] || b.percentual - a.percentual);

        const alertasRecorrentes = todosAlertas
            .filter(a => Number(a.ativo ?? 1) === 0)
            .sort((a, b) => new Date(b.atualizado_em || b.ultima_data || 0) - new Date(a.atualizado_em || a.ultima_data || 0));

        res.send(
            veiculoDetalhes(
                req.session.user,
                veiculo,
                checklists || [],
                alertasAtivos,
                alertasRecorrentes,
                todosVeiculos || []
            )
        );
    } catch (err) {
        console.error("Erro ao carregar detalhes do veículo:", err);
        res.redirect("/veiculos");
    }
});

// CADASTRAR VEÍCULO
router.post("/veiculos/novo", uploadVeiculosFotos.single("foto"), async (req, res) => {
    if (!req.session.user) return res.redirect("/login");
    if (req.session.user.tipo_usuario !== "admin") return res.status(403).send("Acesso negado.");

    const { marca, modelo, placa, ano, km } = req.body;
    const placaNorm = normalizarPlaca(placa);
    const foto = req.file ? "veiculos/fotos/" + req.file.filename : null;

    try {
        await garantirColunaPlaca();
        const dbPromise = db.promise();

        await dbPromise.query(
            "INSERT INTO veiculos (marca, modelo, placa, ano, km, foto, atualizado_por) VALUES (?, ?, ?, ?, ?, ?, ?)",
            [marca, modelo, placaNorm, Number(ano), parseIntKM(km), foto, req.session.user.nome]
        );

        await registrarNotificacao(
            `Veículo ${marca} ${modelo}${placaNorm ? ` (${placaNorm})` : ` (${ano})`} cadastrado por ${req.session.user.nome}`,
            "veiculo"
        );

        res.redirect("/veiculos");
    } catch (err) {
        console.error("Erro ao cadastrar veículo:", err);
        res.status(500).send("Erro ao cadastrar veículo.");
    }
});

// EDITAR VEÍCULO
router.post("/veiculos/editar/:id", uploadVeiculosFotos.single("foto"), async (req, res) => {
    if (!req.session.user) return res.redirect("/login");
    if (req.session.user.tipo_usuario !== "admin") return res.status(403).send("Acesso negado.");

    const { id } = req.params;
    const { marca, modelo, placa, ano, km } = req.body;
    const placaNorm = normalizarPlaca(placa);
    const destino = resolverRedirect(req, "/veiculos");
    const novaFoto = req.file ? "veiculos/fotos/" + req.file.filename : null;

    try {
        await garantirColunaPlaca();
        const dbPromise = db.promise();

        if (novaFoto) {
            const [r1] = await dbPromise.query("SELECT foto FROM veiculos WHERE id = ?", [id]);
            if (r1 && r1.length && r1[0].foto) removerArquivoUpload(r1[0].foto);

            await dbPromise.query(
                "UPDATE veiculos SET marca=?, modelo=?, placa=?, ano=?, km=?, foto=?, atualizado_por=? WHERE id=?",
                [marca, modelo, placaNorm, Number(ano), parseIntKM(km), novaFoto, req.session.user.nome, id]
            );
        } else {
            await dbPromise.query(
                "UPDATE veiculos SET marca=?, modelo=?, placa=?, ano=?, km=?, atualizado_por=? WHERE id=?",
                [marca, modelo, placaNorm, Number(ano), parseIntKM(km), req.session.user.nome, id]
            );
        }

        await registrarNotificacao(
            `Veículo ${marca} ${modelo}${placaNorm ? ` (${placaNorm})` : ` (${ano})`} editado por ${req.session.user.nome}`,
            "veiculo"
        );

        res.redirect(destino);
    } catch (err) {
        console.error("Erro ao editar veículo:", err);
        res.status(500).send("Erro ao editar veículo.");
    }
});

// ATUALIZAÇÃO RÁPIDA DE KM NA VIEW DE DETALHES
router.post("/veiculos/:id/atualizar-km", async (req, res) => {
    if (!req.session.user) return res.redirect("/login");
    if (req.session.user.tipo_usuario !== "admin") return res.status(403).send("Acesso negado.");

    const { id } = req.params;
    const novoKm = parseIntKM(req.body.km);

    try {
        await db.promise().query(
            "UPDATE veiculos SET km = ?, atualizado_por = ? WHERE id = ?",
            [novoKm, req.session.user.nome, id]
        );
        res.redirect(`/veiculos/${id}`);
    } catch (err) {
        console.error("Erro ao atualizar KM:", err);
        res.status(500).send("Erro ao atualizar KM.");
    }
});

// EXCLUIR VEÍCULO
router.post("/veiculos/excluir/:id", async (req, res) => {
    if (!req.session.user) return res.redirect("/login");
    if (req.session.user.tipo_usuario !== "admin") return res.status(403).send("Acesso negado.");

    const { id } = req.params;
    try {
        await garantirTabelaAlertas();
        const dbPromise = db.promise();

        const [r1] = await dbPromise.query("SELECT foto, marca, modelo, ano FROM veiculos WHERE id = ?", [id]);
        if (!r1.length) return res.redirect("/veiculos");

        const { foto, marca, modelo, ano } = r1[0];
        await dbPromise.query("DELETE FROM veiculo_alertas WHERE veiculo_id = ?", [id]);
        await dbPromise.query("DELETE FROM veiculos WHERE id = ?", [id]);

        if (foto) removerArquivoUpload(foto);
        await registrarNotificacao(
            `Veículo ${marca} ${modelo} (${ano}) excluído por ${req.session.user.nome}`,
            "veiculo"
        );

        res.redirect("/veiculos");
    } catch (err) {
        console.error("Erro ao excluir veículo:", err);
        res.send("Erro ao excluir veículo.");
    }
});

//------------------------------------------------------------------------------ROTAS PARA ALERTAS DE TROCA------------------------------------------------------------------------------
// CRIAR ALERTA
router.post("/veiculos/:id/alertas/novo", async (req, res) => {
    if (!req.session.user) return res.redirect("/login");
    if (req.session.user.tipo_usuario !== "admin") return res.status(403).send("Acesso negado.");

    const { id } = req.params;
    const { item, tipo_alerta, intervalo_km, ultimo_km, ultima_data, proxima_data, observacao } = req.body;
    const tipo = ["km", "meses", "ambos"].includes(tipo_alerta) ? tipo_alerta : "ambos";

    try {
        await garantirTabelaAlertas();
        const usaKm = tipo === "km" || tipo === "ambos";
        const usaData = tipo === "meses" || tipo === "ambos";

        await db.promise().query(
            `INSERT INTO veiculo_alertas
             (veiculo_id, item, tipo_alerta, intervalo_km, intervalo_meses, ultimo_km, ultima_data, proxima_data, observacao, atualizado_por)
             VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?)`,
            [
                id,
                String(item || "").trim(),
                tipo,
                usaKm ? parseIntKM(intervalo_km) : null,
                usaKm ? parseIntKM(ultimo_km) : null,
                usaData && ultima_data ? ultima_data : null,
                usaData && proxima_data ? proxima_data : null,
                observacao ? String(observacao).trim() : null,
                req.session.user.nome
            ]
        );

        res.redirect(`/veiculos/${id}`);
    } catch (err) {
        console.error("Erro ao criar alerta de veículo:", err);
        res.status(500).send("Erro ao criar alerta.");
    }
});

// EDITAR ALERTA
router.post("/veiculos/alertas/editar/:alertaId", async (req, res) => {
    if (!req.session.user) return res.redirect("/login");
    if (req.session.user.tipo_usuario !== "admin") return res.status(403).send("Acesso negado.");

    const { alertaId } = req.params;
    const { item, tipo_alerta, intervalo_km, ultimo_km, ultima_data, proxima_data, observacao } = req.body;
    const tipo = ["km", "meses", "ambos"].includes(tipo_alerta) ? tipo_alerta : "ambos";

    try {
        await garantirTabelaAlertas();
        const dbPromise = db.promise();
        const [[atual]] = await dbPromise.query("SELECT veiculo_id FROM veiculo_alertas WHERE id = ?", [alertaId]);
        if (!atual) return res.redirect("/veiculos");

        const usaKm = tipo === "km" || tipo === "ambos";
        const usaData = tipo === "meses" || tipo === "ambos";

        await dbPromise.query(
            `UPDATE veiculo_alertas
             SET item = ?, tipo_alerta = ?, intervalo_km = ?, intervalo_meses = NULL, ultimo_km = ?, ultima_data = ?, proxima_data = ?, observacao = ?, atualizado_por = ?
             WHERE id = ?`,
            [
                String(item || "").trim(),
                tipo,
                usaKm ? parseIntKM(intervalo_km) : null,
                usaKm ? parseIntKM(ultimo_km) : null,
                usaData && ultima_data ? ultima_data : null,
                usaData && proxima_data ? proxima_data : null,
                observacao ? String(observacao).trim() : null,
                req.session.user.nome,
                alertaId
            ]
        );

        res.redirect(`/veiculos/${atual.veiculo_id}`);
    } catch (err) {
        console.error("Erro ao editar alerta de veículo:", err);
        res.status(500).send("Erro ao editar alerta.");
    }
});

// REGISTRAR TROCA (RENOVA O CICLO DO ALERTA + ATUALIZA KM + ANEXO/OBS + OPCIONAL NO HISTÓRICO)
router.post("/veiculos/alertas/registrar-troca/:alertaId", uploadVeiculosManutencao.single("documento"), async (req, res) => {
    if (!req.session.user) return res.redirect("/login");
    if (req.session.user.tipo_usuario !== "admin") return res.status(403).send("Acesso negado.");

    const { alertaId } = req.params;
    const { ultima_data, ultimo_km, proxima_data, observacao, renovar_alerta, lancar_historico, oficina, mecanico, valor } = req.body;
    const kmTroca = parseIntKM(ultimo_km);
    const documento = req.file ? "veiculos/manutencao/" + req.file.filename : null;
    const obsInformada = observacao ? String(observacao).trim() : "";
    const renovar = renovar_alerta === "1";

    try {
        await garantirTabelaAlertas();
        const dbPromise = db.promise();
        const [[alerta]] = await dbPromise.query("SELECT * FROM veiculo_alertas WHERE id = ?", [alertaId]);
        if (!alerta) return res.redirect("/veiculos");

        const dataTroca = ultima_data || formatIsoDate(new Date());
        const novaProximaData = renovar ? (proxima_data || alerta.proxima_data || null) : null;
        const obsFinalAlerta = obsInformada || alerta.observacao || null;
        const docFinalAlerta = documento || alerta.documento || null;
        const oficinaFinal = oficina && String(oficina).trim() ? String(oficina).trim() : (alerta.oficina || null);
        const mecanicoFinal = mecanico && String(mecanico).trim() ? String(mecanico).trim() : (alerta.mecanico || null);
        const valorFinal = valor !== undefined && String(valor).trim() !== "" ? parseDecimalValor(valor) : (alerta.valor ?? null);
        const novoAtivo = renovar ? 1 : 0;

        await dbPromise.query(
            "UPDATE veiculo_alertas SET ultimo_km = ?, ultima_data = ?, proxima_data = ?, observacao = ?, documento = ?, ativo = ?, oficina = ?, mecanico = ?, valor = ?, atualizado_por = ? WHERE id = ?",
            [kmTroca, dataTroca, novaProximaData, obsFinalAlerta, docFinalAlerta, novoAtivo, oficinaFinal, mecanicoFinal, valorFinal, req.session.user.nome, alertaId]
        );

        if (kmTroca > 0) {
            await dbPromise.query(
                "UPDATE veiculos SET km = GREATEST(COALESCE(km, 0), ?), atualizado_por = ? WHERE id = ?",
                [kmTroca, req.session.user.nome, alerta.veiculo_id]
            );
        }

        if (lancar_historico === "1") {
            const obsHist = obsInformada || alerta.observacao || "";
            const descServico = obsHist ? `${alerta.item} - ${obsHist}` : alerta.item;
            await dbPromise.query(
                `INSERT INTO veiculo_checklists
                 (veiculo_id, servico, oficina, mecanico, valor, data_servico, km_servico, documento, atualizado_por)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    alerta.veiculo_id,
                    descServico,
                    (oficina || "Não informada").trim(),
                    (mecanico || "Não informado").trim(),
                    parseDecimalValor(valor),
                    dataTroca,
                    kmTroca,
                    documento,
                    req.session.user.nome
                ]
            );
        }

        await registrarNotificacao(
            `${req.session.user.nome} registrou troca de "${alerta.item}" no veículo #${alerta.veiculo_id}`,
            "veiculo"
        );

        res.redirect(`/veiculos/${alerta.veiculo_id}`);
    } catch (err) {
        console.error("Erro ao registrar troca:", err);
        res.status(500).send("Erro ao registrar troca.");
    }
});

// REATIVAR / RENOVAR ALERTA A PARTIR DO MODAL DE MANUTENÇÕES RECORRENTES
router.post("/veiculos/alertas/reativar/:alertaId", async (req, res) => {
    if (!req.session.user) return res.redirect("/login");
    if (req.session.user.tipo_usuario !== "admin") return res.status(403).send("Acesso negado.");

    const { alertaId } = req.params;
    const { tipo_alerta, intervalo_km, ultimo_km, ultima_data, proxima_data, observacao } = req.body;
    const tipo = ["km", "meses", "ambos"].includes(tipo_alerta) ? tipo_alerta : "ambos";

    try {
        await garantirTabelaAlertas();
        const dbPromise = db.promise();
        const [[atual]] = await dbPromise.query("SELECT * FROM veiculo_alertas WHERE id = ?", [alertaId]);
        if (!atual) return res.redirect("/veiculos");

        const usaKm = tipo === "km" || tipo === "ambos";
        const usaData = tipo === "meses" || tipo === "ambos";

        await dbPromise.query(
            `UPDATE veiculo_alertas
             SET tipo_alerta = ?, intervalo_km = ?, intervalo_meses = NULL, ultimo_km = ?, ultima_data = ?, proxima_data = ?, observacao = ?, ativo = 1, atualizado_por = ?
             WHERE id = ?`,
            [
                tipo,
                usaKm ? parseIntKM(intervalo_km) : null,
                usaKm ? parseIntKM(ultimo_km) : null,
                usaData && ultima_data ? ultima_data : atual.ultima_data,
                usaData && proxima_data ? proxima_data : null,
                observacao ? String(observacao).trim() : null,
                req.session.user.nome,
                alertaId
            ]
        );

        await registrarNotificacao(
            `${req.session.user.nome} renovou o alerta "${atual.item}" no veículo #${atual.veiculo_id}`,
            "veiculo"
        );

        res.redirect(`/veiculos/${atual.veiculo_id}`);
    } catch (err) {
        console.error("Erro ao reativar alerta de veículo:", err);
        res.status(500).send("Erro ao reativar alerta.");
    }
});

// EXCLUIR ALERTA
router.post("/veiculos/alertas/excluir/:alertaId", async (req, res) => {
    if (!req.session.user) return res.redirect("/login");
    if (req.session.user.tipo_usuario !== "admin") return res.status(403).send("Acesso negado.");

    const { alertaId } = req.params;
    try {
        await garantirTabelaAlertas();
        const dbPromise = db.promise();
        const [[atual]] = await dbPromise.query("SELECT veiculo_id FROM veiculo_alertas WHERE id = ?", [alertaId]);
        if (!atual) return res.redirect("/veiculos");

        await dbPromise.query("DELETE FROM veiculo_alertas WHERE id = ?", [alertaId]);
        res.redirect(`/veiculos/${atual.veiculo_id}`);
    } catch (err) {
        console.error("Erro ao excluir alerta:", err);
        res.status(500).send("Erro ao excluir alerta.");
    }
});

//------------------------------------------------------------------------------ROTAS PARA CHECKLISTS DE VEÍCULOS------------------------------------------------------------------------------
// CADASTRAR CHECKLIST DE VEÍCULO
router.post("/veiculos/:id/checklists/novo", uploadVeiculosManutencao.single("documento"), (req, res) => {
    if (!req.session.user) return res.redirect("/login");
    if (req.session.user.tipo_usuario !== "admin") return res.status(403).send("Acesso negado.");

    const { id } = req.params;
    const { servico, oficina, mecanico, valor, data_servico, km_servico } = req.body;
    const kmNum = parseIntKM(km_servico);
    const valorNum = parseDecimalValor(valor);
    const destino = resolverRedirect(req, `/veiculos/${id}`);
    const documento = req.file ? "veiculos/manutencao/" + req.file.filename : null;

    db.query(
        `INSERT INTO veiculo_checklists
         (veiculo_id, servico, oficina, mecanico, valor, data_servico, km_servico, documento, atualizado_por)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, servico, oficina, mecanico, valorNum, data_servico, kmNum, documento, req.session.user.nome],
        async (err) => {
            if (err) {
                console.error("Erro ao inserir checklist do veículo:", err);
                return res.send("Erro ao cadastrar checklist do veículo.");
            }
            if (kmNum > 0) {
                db.query("UPDATE veiculos SET km = GREATEST(COALESCE(km, 0), ?) WHERE id = ?", [kmNum, id]);
            }
            await registrarNotificacao(
                `Checklist (${oficina}) adicionado ao veículo #${id} por ${req.session.user.nome}`,
                "veiculo"
            );
            res.redirect(destino);
        }
    );
});

// EDITAR CHECKLIST DE VEÍCULO
router.post("/veiculos/checklists/editar/:chkId", uploadVeiculosManutencao.single("documento"), (req, res) => {
    if (!req.session.user) return res.redirect("/login");
    if (req.session.user.tipo_usuario !== "admin") return res.status(403).send("Acesso negado.");

    const { chkId } = req.params;
    const { servico, oficina, mecanico, valor, data_servico, km_servico } = req.body;
    const kmNum = parseIntKM(km_servico);
    const valorNum = parseDecimalValor(valor);
    const novoDoc = req.file ? "veiculos/manutencao/" + req.file.filename : null;

    const updateBase = `UPDATE veiculo_checklists
                        SET servico=?, oficina=?, mecanico=?, valor=?, data_servico=?, km_servico=?, atualizado_por=?`;
    const paramsBase = [servico, oficina, mecanico, valorNum, data_servico, kmNum, req.session.user.nome];

    db.query("SELECT documento, veiculo_id FROM veiculo_checklists WHERE id=?", [chkId], (e1, r1) => {
        if (e1 || !r1.length) return res.redirect("/veiculos");
        const { documento: oldDoc, veiculo_id: veiculoId } = r1[0];
        const destino = resolverRedirect(req, `/veiculos/${veiculoId}`);

        if (novoDoc) {
            if (oldDoc) removerArquivoUpload(oldDoc);
            db.query(updateBase + `, documento=? WHERE id=?`, [...paramsBase, novoDoc, chkId], (err) => {
                if (err) return res.send("Erro ao editar checklist.");
                res.redirect(destino);
            });
        } else {
            db.query(updateBase + ` WHERE id=?`, [...paramsBase, chkId], (err) => {
                if (err) return res.send("Erro ao editar checklist.");
                res.redirect(destino);
            });
        }
    });
});

// EXCLUIR CHECKLIST DE VEÍCULO
router.post("/veiculos/checklists/excluir/:chkId", (req, res) => {
    if (!req.session.user) return res.redirect("/login");
    if (req.session.user.tipo_usuario !== "admin") return res.status(403).send("Acesso negado.");

    const { chkId } = req.params;
    db.query("SELECT documento, veiculo_id FROM veiculo_checklists WHERE id=?", [chkId], (e1, r1) => {
        if (e1 || !r1.length) return res.redirect("/veiculos");
        const { documento: doc, veiculo_id: veiculoId } = r1[0];
        const destino = resolverRedirect(req, `/veiculos/${veiculoId}`);

        db.query("DELETE FROM veiculo_checklists WHERE id=?", [chkId], (err) => {
            if (err) return res.send("Erro ao excluir checklist.");
            if (doc) removerArquivoUpload(doc);
            res.redirect(destino);
        });
    });
});

module.exports = router;