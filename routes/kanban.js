// routes/kanban.js
const express = require("express");
const router = express.Router();
const db = require("../db");
const fs = require("fs");
const path = require("path");

// Importações de Upload e Segurança
const { uploadKanban } = require("../config/uploadConfig");
const { isLogged } = require("../middlewares/authMiddleware");

// View
const kanbanView = require("../views/kanbanView");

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

const formatarLabelChapaStockly = (row) => {
    const modelo = String(row.modelo || "").trim();
    const material = String(row.material || "").trim();
    const medida = String(row.medida || "").trim();
    const fornecedor = String(row.fornecedor || "").trim();

    const partes = [];
    if (modelo) partes.push(modelo);
    if (material && !modelo.toLowerCase().includes(material.toLowerCase())) partes.push(material);
    if (medida && !modelo.toLowerCase().includes(medida.toLowerCase())) partes.push(medida);

    const base = partes.join(" - ") || (row.id ? `Chapa #${row.id}` : "");
    if (!base) return "";

    return fornecedor ? `${base} (${fornecedor})` : base;
};

const buscarChapasStockly = async () => {
    const stocklyDbName = db.stocklyDbName || process.env.STOCKLY_DB_NAME || "stockly_db";
    try {
        const pool = db.stockly || db;
        const [rows] = await pool.promise().query(`
            SELECT DISTINCT
                i.id,
                i.modelo,
                i.medida,
                i.material,
                i.chapa_modelos,
                f.nome AS fornecedor
            FROM \`${stocklyDbName}\`.insumos i
            INNER JOIN \`${stocklyDbName}\`.categorias_insumo c
                ON c.id = i.categoria_id
            LEFT JOIN \`${stocklyDbName}\`.estoque_saldos es
                ON es.insumo_id = i.id
               AND es.fornecedor_id IS NOT NULL
            LEFT JOIN \`${stocklyDbName}\`.fornecedores f
                ON f.id = es.fornecedor_id
               AND COALESCE(f.ativo, 1) = 1
            WHERE COALESCE(i.ativo, 1) = 1
              AND COALESCE(c.ativo, 1) = 1
              AND (
                  LOWER(COALESCE(c.slug, '')) LIKE '%chapa%'
                  OR LOWER(COALESCE(c.nome, '')) LIKE '%chapa%'
              )
            ORDER BY i.modelo ASC, i.material ASC, i.medida ASC, f.nome ASC
        `);

        if (!Array.isArray(rows) || rows.length === 0) return [];

        const insumosComFornecedor = new Set(
            rows
                .filter(r => r.fornecedor && String(r.fornecedor).trim() !== "")
                .map(r => r.id)
        );

        const mapaUnicos = new Map();
        rows.forEach(row => {
            const temFornecedor = Boolean(row.fornecedor && String(row.fornecedor).trim() !== "");
            if (!temFornecedor && insumosComFornecedor.has(row.id)) return;

            const label = formatarLabelChapaStockly(row);
            if (!label) return;
            const chave = label.toLowerCase();
            if (!mapaUnicos.has(chave)) {
                mapaUnicos.set(chave, { id: row.id, label });
            }
        });

        return Array.from(mapaUnicos.values()).sort((a, b) =>
            a.label.localeCompare(b.label, "pt-BR")
        );
    } catch (err) {
        console.error(`Erro ao buscar chapas em ${stocklyDbName}.insumos:`, err.message);
        return [];
    }
};

// =========================================================================
// AUTOMAÇÕES POR WORKSPACE (PERSISTÊNCIA E NORMALIZAÇÃO)
// =========================================================================
const AUTOMACOES_PADRAO = { regras: [] };
const TIPOS_AUTOMACAO_VALIDOS = new Set([
    "concluir_ao_mover",
    "reabrir_ao_sair",
    "mover_ao_concluir",
    "etiqueta_ao_mover",
    "prioridade_ao_mover",
    "prioridade_alta_prazo"
]);

const normalizarAutomacoes = (raw = {}) => {
    const src = raw && typeof raw === "object" ? raw : {};
    let listaBruta = [];

    if (Array.isArray(src)) {
        listaBruta = src;
    } else if (Array.isArray(src.regras)) {
        listaBruta = src.regras;
    } else {
        // Compatibilidade com o formato antigo
        if (src.concluirAoMover && (src.concluirAoMover.ativo || src.concluirAoMover.colunaId)) {
            listaBruta.push({
                tipo: "concluir_ao_mover",
                ativo: Boolean(src.concluirAoMover.ativo),
                colunas: src.concluirAoMover.colunaId ? [String(src.concluirAoMover.colunaId)] : []
            });
        }
        if (src.reabrirAoSairConclusao && src.reabrirAoSairConclusao.ativo) {
            listaBruta.push({ tipo: "reabrir_ao_sair", ativo: true });
        }
        if (src.moverAoConcluir && (src.moverAoConcluir.ativo || src.moverAoConcluir.colunaId)) {
            listaBruta.push({
                tipo: "mover_ao_concluir",
                ativo: Boolean(src.moverAoConcluir.ativo),
                colunaId: src.moverAoConcluir.colunaId ? String(src.moverAoConcluir.colunaId) : ""
            });
        }
        if (src.etiquetaAoMover && (src.etiquetaAoMover.ativo || src.etiquetaAoMover.colunaId)) {
            listaBruta.push({
                tipo: "etiqueta_ao_mover",
                ativo: Boolean(src.etiquetaAoMover.ativo),
                colunaId: src.etiquetaAoMover.colunaId ? String(src.etiquetaAoMover.colunaId) : "",
                etiquetaId: src.etiquetaAoMover.etiquetaId ? String(src.etiquetaAoMover.etiquetaId) : ""
            });
        }
        if (src.prioridadeAoMover && (src.prioridadeAoMover.ativo || src.prioridadeAoMover.colunaId)) {
            listaBruta.push({
                tipo: "prioridade_ao_mover",
                ativo: Boolean(src.prioridadeAoMover.ativo),
                colunaId: src.prioridadeAoMover.colunaId ? String(src.prioridadeAoMover.colunaId) : "",
                prioridade: src.prioridadeAoMover.prioridade || "alta"
            });
        }
        if (src.prioridadeAltaPrazo && src.prioridadeAltaPrazo.ativo) {
            listaBruta.push({
                tipo: "prioridade_alta_prazo",
                ativo: true,
                modo: src.prioridadeAltaPrazo.modo === "hoje" ? "hoje" : "vencido"
            });
        }
    }

    const regras = listaBruta
        .filter(r => r && TIPOS_AUTOMACAO_VALIDOS.has(r.tipo))
        .map((r, idx) => {
            const base = {
                id: String(r.id || `regra_${idx + 1}`),
                tipo: r.tipo,
                ativo: r.ativo !== false
            };

            if (r.tipo === "concluir_ao_mover") {
                const cols = Array.isArray(r.colunas)
                    ? r.colunas
                    : (r.colunaId ? [r.colunaId] : []);
                return {
                    ...base,
                    colunas: [...new Set(cols.map(c => String(c).trim()).filter(Boolean))]
                };
            }
            if (r.tipo === "reabrir_ao_sair") {
                return base;
            }
            if (r.tipo === "mover_ao_concluir") {
                return { ...base, colunaId: r.colunaId ? String(r.colunaId) : "" };
            }
            if (r.tipo === "etiqueta_ao_mover") {
                return {
                    ...base,
                    colunaId: r.colunaId ? String(r.colunaId) : "",
                    etiquetaId: r.etiquetaId ? String(r.etiquetaId) : ""
                };
            }
            if (r.tipo === "prioridade_ao_mover") {
                const prio = ["baixa", "normal", "alta"].includes(r.prioridade) ? r.prioridade : "alta";
                return {
                    ...base,
                    colunaId: r.colunaId ? String(r.colunaId) : "",
                    prioridade: prio
                };
            }
            return {
                ...base,
                modo: r.modo === "hoje" ? "hoje" : "vencido"
            };
        });

    return { regras };
};

let tabelaAutomacoesVerificada = false;
const garantirTabelaAutomacoes = async () => {
    if (tabelaAutomacoesVerificada) return;
    await db.promise().query(`
        CREATE TABLE IF NOT EXISTS kanban_automacoes (
            espaco_id INT PRIMARY KEY,
            config LONGTEXT NULL,
            atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
    `);
    tabelaAutomacoesVerificada = true;
};

const buscarAutomacoesWorkspace = async (espacoId) => {
    try {
        await garantirTabelaAutomacoes();
        const [rows] = await db.promise().query(
            "SELECT config FROM kanban_automacoes WHERE espaco_id = ? LIMIT 1",
            [espacoId]
        );
        if (!rows || rows.length === 0 || !rows[0].config) {
            return normalizarAutomacoes(AUTOMACOES_PADRAO);
        }
        const parsed = typeof rows[0].config === "string" ? JSON.parse(rows[0].config) : rows[0].config;
        return normalizarAutomacoes(parsed);
    } catch (err) {
        console.error("Erro ao carregar automações do workspace:", err.message);
        return normalizarAutomacoes(AUTOMACOES_PADRAO);
    }
};

//------------------------------------------------------------------------------ROTAS PARA KANBAN------------------------------------------------------------------------------
//LISTAR COLUNAS/CARDS E ETIQUETAS
router.get("/kanban", isLogged, async (req, res) => {
    const espaco_id = req.query.espaco_id;
    const user = req.session.user;

    if (!espaco_id) {
        return res.redirect("/espacos-trabalho");
    }

    const [listaChapas, automacoesWorkspace] = await Promise.all([
        buscarChapasStockly(),
        buscarAutomacoesWorkspace(espaco_id)
    ]);

    db.query("SELECT * FROM espacos_trabalho WHERE id = ?", [espaco_id], (err, espacosResult) => {
        if (err || espacosResult.length === 0) return res.redirect("/espacos-trabalho");
        const espacoAtual = espacosResult[0];
        espacoAtual.automacoes = automacoesWorkspace;

        // =====================================================================
        // VERIFICAÇÃO DE SEGURANÇA (BLOQUEIO POR URL)
        // =====================================================================
        const userRole = user.tipo_usuario || 'admin';
        
        let permAtuais = ['admin','financeiro','motorista','design','logistica','producao','comercial'];
        if (espacoAtual.permissoes) {
            permAtuais = typeof espacoAtual.permissoes === 'string' ? espacoAtual.permissoes.split(',') : espacoAtual.permissoes;
        }

        const isOwnerOrAdmin = userRole === 'admin' || 
                               (espacoAtual.criador && espacoAtual.criador === user.nome) || 
                               (espacoAtual.criado_por && espacoAtual.criado_por === user.nome) || 
                               (espacoAtual.usuario_id && espacoAtual.usuario_id == user.id);

        const hasAccess = isOwnerOrAdmin || 
                          permAtuais.includes(userRole) || 
                          permAtuais.includes('usr_' + user.id);

        if (!hasAccess) {
            return res.redirect("/espacos-trabalho?erro=acesso_negado");
        }

        db.query("SELECT id, nome, tipo_usuario, foto FROM usuarios", (errUsu, colaboradoresResult) => {
            const listaColaboradores = colaboradoresResult || [];

            db.query("SELECT * FROM kanban_etiquetas WHERE espaco_id = ?", [espaco_id], (err, etiquetas) => {
                espacoAtual.etiquetas = etiquetas || [];

                db.query("SELECT * FROM kanban_colunas WHERE espaco_id = ? ORDER BY ordem ASC", [espaco_id], (err, colunas) => {
                    if (err) return res.status(500).send("Erro ao carregar colunas.");

                    if (colunas.length === 0) {
                        return res.send(kanbanView(req.session.user, [], espacoAtual, [], listaColaboradores, listaChapas));
                    }

                    const idsColunas = colunas.map(c => c.id);

                    db.query("SELECT * FROM kanban_cards WHERE coluna_id IN (?) ORDER BY ordem ASC", [idsColunas], (errCards, cards) => {
                        if (errCards) return res.status(500).send("Erro ao carregar cards.");

                        const idsCards = cards.map(c => c.id);
                        if (idsCards.length === 0) {
                            colunas.forEach(col => col.cards = []);
                            return res.send(kanbanView(req.session.user, colunas, espacoAtual, [], listaColaboradores, listaChapas));
                        }

                        db.query("SELECT * FROM kanban_anexos WHERE card_id IN (?)", [idsCards], (errAnexos, anexos) => {
                            db.query("SELECT * FROM kanban_cards_etiquetas WHERE card_id IN (?)", [idsCards], (errEtiquetasCards, relacoes) => {
                                db.query(`
                                    SELECT card_id, usuario, MAX(criado_em) AS ultima_acao
                                    FROM kanban_historico
                                    WHERE card_id IN (?)
                                      AND usuario IS NOT NULL
                                      AND TRIM(usuario) != ''
                                      AND LOWER(TRIM(usuario)) NOT IN ('sistema', 'omie')
                                    GROUP BY card_id, usuario
                                    ORDER BY ultima_acao DESC
                                `, [idsCards], (errHistEditores, editoresRows) => {

                                const anexosGerais = anexos || [];
                                const relacoesGerais = relacoes || [];
                                const editoresGerais = (!errHistEditores && Array.isArray(editoresRows)) ? editoresRows : [];

                                const editoresPorCard = new Map();
                                editoresGerais.forEach(row => {
                                    const nome = String(row.usuario || '').trim();
                                    if (!nome) return;
                                    if (!editoresPorCard.has(row.card_id)) editoresPorCard.set(row.card_id, []);
                                    const lista = editoresPorCard.get(row.card_id);
                                    if (!lista.some(u => u.toLowerCase() === nome.toLowerCase())) {
                                        lista.push(nome);
                                    }
                                });

                                cards.forEach(card => {
                                    card.anexos = anexosGerais.filter(a => a.card_id === card.id);
                                    const idsEtiquetasDesteCard = relacoesGerais.filter(r => r.card_id === card.id).map(r => r.etiqueta_id);
                                    card.etiquetas = espacoAtual.etiquetas.filter(e => idsEtiquetasDesteCard.includes(e.id));
                                    card.editores = editoresPorCard.get(card.id) || [];
                                });

                                const now = new Date();
                                const hojeInicio = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                                const cardsPrioridadeElevada = [];

                                const regrasPrazo = (automacoesWorkspace.regras || []).filter(
                                    r => r.ativo && r.tipo === "prioridade_alta_prazo"
                                );
                                if (regrasPrazo.length > 0) {
                                    const incluirHoje = regrasPrazo.some(r => r.modo === "hoje");
                                    cards.forEach(card => {
                                        if (card.concluido || !card.prazo || card.prioridade === "alta") return;
                                        const prazoIso = card.prazo instanceof Date
                                            ? `${card.prazo.getFullYear()}-${String(card.prazo.getMonth() + 1).padStart(2, "0")}-${String(card.prazo.getDate()).padStart(2, "0")}`
                                            : String(card.prazo).slice(0, 10);
                                        const partes = prazoIso.split("-").map(Number);
                                        if (partes.length !== 3 || partes.some(isNaN)) return;

                                        const dataPrazo = new Date(partes[0], partes[1] - 1, partes[2]);
                                        const diffDias = Math.round((dataPrazo - hojeInicio) / (1000 * 60 * 60 * 24));
                                        const atingiu = incluirHoje ? diffDias <= 0 : diffDias < 0;

                                        if (atingiu) {
                                            card.prioridade = "alta";
                                            cardsPrioridadeElevada.push(card.id);
                                        }
                                    });
                                }

                                if (cardsPrioridadeElevada.length > 0) {
                                    db.query("UPDATE kanban_cards SET prioridade = 'alta' WHERE id IN (?)", [cardsPrioridadeElevada], () => {});
                                    const histValues = cardsPrioridadeElevada.map(id => [id, "Prioridade elevada para Alta automaticamente (prazo)", "Sistema"]);
                                    db.query("INSERT INTO kanban_historico (card_id, acao, usuario) VALUES ?", [histValues], () => {});
                                }

                                const cardsParaDeletar = [];
                                const avisosExclusao = [];

                                colunas.forEach(col => {
                                    let cardsDaColuna = cards.filter(c => c.coluna_id === col.id);

                                    if (col.dias_exclusao && col.dias_exclusao > 0) {
                                        cardsDaColuna = cardsDaColuna.filter(card => {
                                            const dataCriacao = new Date(card.criado_em);
                                            const diffTime = Math.abs(now - dataCriacao);
                                            const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
                                            
                                            if (diffDays >= col.dias_exclusao) {
                                                cardsParaDeletar.push(card.id);
                                                return false;
                                            } else if (diffDays === (col.dias_exclusao - 1)) {
                                                avisosExclusao.push(`${card.titulo || 'Sem Título'} (Coluna: ${col.titulo})`);
                                            }
                                            return true; 
                                        });
                                    }

                                    col.cards = cardsDaColuna.sort((a, b) => {
                                        if (!a.prazo && b.prazo) return 1;  
                                        if (a.prazo && !b.prazo) return -1; 
                                        if (!a.prazo && !b.prazo) return 0; 

                                        const dataA = new Date(a.prazo);
                                        const dataB = new Date(b.prazo);

                                        if (dataA.getTime() !== dataB.getTime()) {
                                            return dataA - dataB;
                                        }

                                        if (a.prioridade === 'alta' && b.prioridade !== 'alta') return -1;
                                        if (b.prioridade === 'alta' && a.prioridade !== 'alta') return 1;

                                        return 0; 
                                    });
                                });

                                if (cardsParaDeletar.length > 0) {
                                    registrarLogSistema('Sistema', 'Exclusão Automática', 'Kanban', `Os cartões com IDs ${cardsParaDeletar.join(', ')} foram automaticamente excluídos.`);
                                    
                                    db.query("DELETE FROM kanban_cards WHERE id IN (?)", [cardsParaDeletar], () => {});
                                    db.query("DELETE FROM kanban_anexos WHERE card_id IN (?)", [cardsParaDeletar], () => {});
                                    db.query("DELETE FROM kanban_historico WHERE card_id IN (?)", [cardsParaDeletar], () => {});
                                    db.query("DELETE FROM kanban_cards_etiquetas WHERE card_id IN (?)", [cardsParaDeletar], () => {});
                                }

                                res.send(kanbanView(req.session.user, colunas, espacoAtual, avisosExclusao, listaColaboradores, listaChapas));
                                });
                            });
                        });
                    });
                });
            });
        });
    });
});

// BAIXAR RELATÓRIO DO KANBAN DE FORMA DINÂMICA
router.post("/kanban/relatorio", isLogged, async (req, res) => {
    const espaco_id = req.query.espaco_id;
    if (!espaco_id) return res.status(400).send("Espaço não informado.");

    const camposSelecionados = req.body.campos || [];
    const colunasSelecionadas = req.body.colunas_selecionadas || [];
    const dataInicio = req.body.data_inicio;
    const dataFim = req.body.data_fim;
    
    if (!camposSelecionados || camposSelecionados.length === 0) {
        return res.status(400).send("Nenhum campo selecionado para o relatório.");
    }

    try {
        const [todasColunas] = await db.promise().query("SELECT id, titulo FROM kanban_colunas WHERE espaco_id = ?", [espaco_id]);
        if (todasColunas.length === 0) return res.send("Nenhuma coluna encontrada para gerar relatório.");

        const colIdsFiltro = Array.isArray(colunasSelecionadas) ? colunasSelecionadas : [colunasSelecionadas];
        const idsValidos = colIdsFiltro.length > 0 ? colIdsFiltro : todasColunas.map(c => c.id);

        let sqlCards = "SELECT * FROM kanban_cards WHERE coluna_id IN (?)";
        const queryParams = [idsValidos];

        if (dataInicio) {
            sqlCards += " AND DATE(criado_em) >= ?";
            queryParams.push(dataInicio);
        }
        if (dataFim) {
            sqlCards += " AND DATE(criado_em) <= ?";
            queryParams.push(dataFim);
        }

        const [cards] = await db.promise().query(sqlCards, queryParams);

        const [relacoesTags] = await db.promise().query(`
            SELECT ce.card_id, e.nome 
            FROM kanban_cards_etiquetas ce 
            JOIN kanban_etiquetas e ON ce.etiqueta_id = e.id 
            WHERE e.espaco_id = ?
        `, [espaco_id]);

        const [usuarios] = await db.promise().query("SELECT id, nome FROM usuarios");
        const userMap = {};
        usuarios.forEach(u => userMap[u.id] = u.nome);

        const colMap = {};
        todasColunas.forEach(c => colMap[c.id] = c.titulo);

        const titulosHeaders = {
            titulo: 'Título',
            prioridade: 'Prioridade',
            prazo: 'Prazo',
            data_criacao: 'Data de Criação',
            coluna: 'Coluna Atual',
            descricao: 'Descrição',
            etiquetas: 'Etiquetas',
            percas_pintura: 'Percas Pintura (Detalhado)',
            total_percas_pintura: 'Total Percas Pintura',
            percas_corte: 'Percas Corte (Detalhado)',
            total_percas_corte: 'Total Percas Corte'
        };

        let csv = camposSelecionados.map(campo => titulosHeaders[campo]).join(';') + '\n';

        cards.forEach(c => {
            let linhaArray = [];

            camposSelecionados.forEach(campo => {
                if (campo === 'titulo') {
                    linhaArray.push(`"${(c.titulo || '').replace(/"/g, '""')}"`);
                } 
                else if (campo === 'prioridade') {
                    linhaArray.push(`"${c.prioridade || 'normal'}"`);
                }
                else if (campo === 'prazo') {
                    linhaArray.push(`"${c.prazo ? new Date(c.prazo).toLocaleDateString('pt-BR') : ''}"`);
                }
                else if (campo === 'data_criacao') {
                    linhaArray.push(`"${c.criado_em ? new Date(c.criado_em).toLocaleDateString('pt-BR') : ''}"`);
                }
                else if (campo === 'coluna') {
                    linhaArray.push(`"${colMap[c.coluna_id] || ''}"`);
                }
                else if (campo === 'descricao') {
                    const descLimpa = (c.descricao || '').replace(/<[^>]*>?/gm, '').replace(/"/g, '""').replace(/\n/g, ' ');
                    linhaArray.push(`"${descLimpa}"`);
                }
                else if (campo === 'etiquetas') {
                    const tags = relacoesTags.filter(r => r.card_id === c.id).map(r => r.nome).join(', ');
                    linhaArray.push(`"${tags}"`);
                }
                else if (campo === 'percas_pintura' || campo === 'percas_corte') {
                    const formatPercas = (jsonStr) => {
                        try {
                            const arr = JSON.parse(jsonStr);
                            if (!Array.isArray(arr) || arr.length === 0) return '';
                            return arr.map(p => {
                                const op1 = userMap[p.op1] || '';
                                const op2 = userMap[p.op2] || '';
                                let text = `Qtd: ${p.qtd || 0} | Chapa: ${p.chapa || '-'}`;
                                if (p.material) text += ` | Mat: ${p.material}`;
                                if (op1) text += ` | Op1: ${op1}`;
                                if (op2) text += ` | Op2: ${op2}`;
                                return text;
                            }).join(' /// ');
                        } catch(e) { return ''; }
                    };
                    const valorStr = campo === 'percas_pintura' ? formatPercas(c.percas_pintura) : formatPercas(c.percas_corte);
                    linhaArray.push(`"${valorStr}"`);
                }
                else if (campo === 'total_percas_pintura' || campo === 'total_percas_corte') {
                    const somarPercas = (jsonStr) => {
                        try {
                            const arr = JSON.parse(jsonStr);
                            if (!Array.isArray(arr) || arr.length === 0) return '0';
                            return arr.reduce((acc, p) => acc + (parseInt(p.qtd) || 0), 0).toString();
                        } catch(e) { return '0'; }
                    };
                    const valorTotal = campo === 'total_percas_pintura' ? somarPercas(c.percas_pintura) : somarPercas(c.percas_corte);
                    linhaArray.push(`"${valorTotal}"`);
                }
            });

            csv += linhaArray.join(';') + '\n';
        });

        const [[espacoInfo]] = await db.promise().query("SELECT nome FROM espacos_trabalho WHERE id = ? LIMIT 1", [espaco_id]);
        const espacoLabel = espacoInfo && espacoInfo.nome
            ? `Espaço de Trabalho ID: ${espaco_id} (${espacoInfo.nome})`
            : `Espaço de Trabalho ID: ${espaco_id}`;

        registrarLogSistema(req.session.user.nome, 'Relatório Gerado', 'Kanban', `Relatório exportado para o ${espacoLabel}`);

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="relatorio_kanban_espaco_${espaco_id}.csv"`);
        res.send('\uFEFF' + csv);

    } catch (error) {
        console.error("Erro ao gerar relatório:", error);
        res.status(500).send("Erro ao gerar relatório.");
    }
});

// LIMPEZA MANUAL DE CARDS DE UMA COLUNA POR IDADE 
router.post("/kanban/colunas/:id/limpar", isLogged, async (req, res) => {
    const colId = req.params.id;
    const dias = parseInt(req.body.dias);

    if (isNaN(dias) || dias < 0) return res.status(400).json({ success: false, message: "Dias inválidos." });

    try {
        const [cards] = await db.promise().query(
            "SELECT id FROM kanban_cards WHERE coluna_id = ? AND DATEDIFF(NOW(), criado_em) >= ?", 
            [colId, dias]
        );

        let idsDeletar = [];
        if (cards.length > 0) {
            idsDeletar = cards.map(c => c.id);
            await db.promise().query("DELETE FROM kanban_cards WHERE id IN (?)", [idsDeletar]);
            await db.promise().query("DELETE FROM kanban_anexos WHERE card_id IN (?)", [idsDeletar]);
            await db.promise().query("DELETE FROM kanban_historico WHERE card_id IN (?)", [idsDeletar]);
            await db.promise().query("DELETE FROM kanban_cards_etiquetas WHERE card_id IN (?)", [idsDeletar]);
        }
        
        const [[colInfo]] = await db.promise().query("SELECT titulo FROM kanban_colunas WHERE id = ?", [colId]);
        const nomeCol = colInfo ? colInfo.titulo : `#${colId}`;

        registrarLogSistema(req.session.user.nome, 'Limpeza Manual', 'Kanban Colunas', `Coluna "${nomeCol}" teve ${cards.length} cartões apagados.`);

        const gerenciarSessoes = req.app.get("gerenciarSessoes");
        if (gerenciarSessoes) {
            gerenciarSessoes.atualizarPorSessao(
                req.sessionID,
                `Excluiu ${cards.length} card(s) antigo(s) da coluna "${nomeCol}"`,
                "Kanban"
            );
        }

        res.json({ success: true, deletados: cards.length, ids: idsDeletar });
    } catch (error) {
        console.error("Erro ao limpar cards manualmente:", error);
        res.status(500).json({ success: false });
    }
});

// ATUALIZAR REGRAS DE EXCLUSÃO AUTOMÁTICA
router.post("/kanban/colunas/exclusao-automatica", isLogged, async (req, res) => {
    try {
        const data = req.body;
        const promises = [];
        
        for (const key in data) {
            if (key.startsWith('col_')) {
                const colId = key.replace('col_', '');
                const dias = parseInt(data[key]) > 0 ? parseInt(data[key]) : null;
                promises.push(db.promise().query("UPDATE kanban_colunas SET dias_exclusao = ? WHERE id = ?", [dias, colId]));
            }
        }
        
        await Promise.all(promises);
        registrarLogSistema(req.session.user.nome, 'Regras de Exclusão Atualizadas', 'Kanban Colunas', `O utilizador definiu novas regras de exclusão automática.`);
        res.json({ success: true });
    } catch (error) {
        console.error("Erro ao atualizar regras de exclusão:", error);
        res.status(500).json({ success: false });
    }
});

// SALVAR AUTOMAÇÕES DO WORKSPACE
router.post("/kanban/automacoes/:id", express.json(), isLogged, async (req, res) => {
    const espacoId = req.params.id;
    try {
        await garantirTabelaAutomacoes();
        const configNormalizada = normalizarAutomacoes(req.body);

        await db.promise().query(
            `INSERT INTO kanban_automacoes (espaco_id, config)
             VALUES (?, ?)
             ON DUPLICATE KEY UPDATE config = VALUES(config)`,
            [espacoId, JSON.stringify(configNormalizada)]
        );

        const [[espacoInfo]] = await db.promise().query(
            "SELECT nome FROM espacos_trabalho WHERE id = ? LIMIT 1",
            [espacoId]
        );
        const espacoLabel = espacoInfo && espacoInfo.nome
            ? `Espaço ID ${espacoId} (${espacoInfo.nome})`
            : `Espaço ID ${espacoId}`;

        registrarLogSistema(
            req.session.user.nome,
            "Automações Atualizadas",
            "Kanban",
            `Regras de automação salvas no ${espacoLabel}.`
        );

        const io = req.app.get("io");
        if (io) {
            io.emit("kanban_automacoes_atualizadas", {
                espacoId: Number(espacoId),
                automacoes: configNormalizada
            });
        }

        res.json({ success: true, automacoes: configNormalizada });
    } catch (error) {
        console.error("Erro ao salvar automações do workspace:", error);
        res.status(500).json({ success: false, message: "Erro ao salvar automações." });
    }
});

// ATUALIZAR STATUS DE PERCAS DO WORKSPACE
router.post("/espacos-trabalho/percas/:id", isLogged, (req, res) => {
    const espacoId = req.params.id;
    const percasAtivo = req.body.percas_ativo === '1' ? 1 : 0;

    db.query("UPDATE espacos_trabalho SET percas_ativo = ? WHERE id = ?", [percasAtivo, espacoId], (err) => {
        if (err) {
            console.error("Erro ao atualizar status de percas:", err);
            return res.status(500).json({ success: false });
        }
        db.query("SELECT nome FROM espacos_trabalho WHERE id = ? LIMIT 1", [espacoId], (errEsp, espRows) => {
            const nomeEsp = (!errEsp && espRows && espRows.length > 0) ? espRows[0].nome : null;
            const espacoLabel = nomeEsp ? `Espaço ID ${espacoId} (${nomeEsp})` : `Espaço ID ${espacoId}`;
            registrarLogSistema(req.session.user.nome, 'Status das Percas Atualizado', 'Espaço de Trabalho', `Status alterado para ${percasAtivo} no ${espacoLabel}.`);
            res.json({ success: true });
        });
    });
});

// UPLOAD DE WALLPAPER DO ESPAÇO
router.post("/espacos-trabalho/wallpaper/:id", isLogged, uploadKanban.single("wallpaper"), (req, res) => {
    const espacoId = req.params.id;
    
    if (req.body.clear === '1') {
        db.query("UPDATE espacos_trabalho SET wallpaper = NULL WHERE id = ?", [espacoId], (err) => {
            if(err) return res.status(500).json({ success: false });
            res.json({ success: true, cleared: true });
        });
        return;
    }

    if (!req.file) return res.status(400).json({ success: false, message: "Nenhum arquivo enviado." });
    const filePath = "kanban/" + req.file.filename;

    db.query("UPDATE espacos_trabalho SET wallpaper = ? WHERE id = ?", [filePath, espacoId], (err) => {
        if (err) return res.status(500).json({ success: false });
        res.json({ success: true, path: '/uploads/' + filePath });
    });
});

// =========================================================================================
// ROTAS PARA TRANSFERÊNCIA DE CARDS ENTRE WORKSPACES E IMPORTAÇÃO
// =========================================================================================

// BUSCAR ESPAÇOS DE TRABALHO PARA O DROPDOWN DE TRANSFERÊNCIA
router.get("/kanban/api/espacos", isLogged, async (req, res) => {
    try {
        const user = req.session.user;
        const [espacos] = await db.promise().query("SELECT id, nome, permissoes, criado_por FROM espacos_trabalho ORDER BY nome ASC");
        
        const userRole = user.tipo_usuario || 'admin';
        const espacosPermitidos = espacos.filter(e => {
            const permAtuais = e.permissoes ? (typeof e.permissoes === 'string' ? e.permissoes.split(',') : e.permissoes) : [];
            const isOwnerOrAdmin = userRole === 'admin' || 
                                   (e.criado_por && e.criado_por === user.nome);
            return isOwnerOrAdmin || permAtuais.includes(userRole) || permAtuais.includes('usr_' + user.id);
        }).map(e => ({ id: e.id, nome: e.nome }));

        res.json({ success: true, espacos: espacosPermitidos });
    } catch(e) {
        console.error("Erro na busca de espaços de trabalho: ", e);
        res.status(500).json({ success: false });
    }
});

// BUSCAR AS COLUNAS DE UM ESPAÇO ESPECÍFICO (PARA TRANSFERÊNCIA)
router.get("/kanban/api/espacos/:id/colunas", isLogged, async (req, res) => {
    try {
        const [colunas] = await db.promise().query("SELECT id, titulo FROM kanban_colunas WHERE espaco_id = ? ORDER BY ordem ASC", [req.params.id]);
        res.json({ success: true, colunas });
    } catch(e) {
        res.status(500).json({ success: false });
    }
});

// EFETUAR A TRANSFERÊNCIA DO CARD PARA OUTRO ESPAÇO/COLUNA
router.post("/kanban/api/cards/transferir", express.json(), isLogged, async (req, res) => {
    try {
        const { cardId, novaColunaId } = req.body;
        const dbPromise = db.promise();

        const [[origem]] = await dbPromise.query(
            `SELECT kc.titulo, kc.coluna_id, kc.concluido, kc.prioridade, kcol.titulo AS coluna_nome, et.nome AS espaco_nome
             FROM kanban_cards kc
             LEFT JOIN kanban_colunas kcol ON kcol.id = kc.coluna_id
             LEFT JOIN espacos_trabalho et ON et.id = kcol.espaco_id
             WHERE kc.id = ?`,
            [cardId]
        );
        const [[destino]] = await dbPromise.query(
            `SELECT kcol.espaco_id, kcol.titulo AS coluna_nome, et.nome AS espaco_nome
             FROM kanban_colunas kcol
             LEFT JOIN espacos_trabalho et ON et.id = kcol.espaco_id
             WHERE kcol.id = ?`,
            [novaColunaId]
        );

        await dbPromise.query("UPDATE kanban_cards SET coluna_id = ?, ordem = 999 WHERE id = ?", [novaColunaId, cardId]);
        await dbPromise.query("INSERT INTO kanban_historico (card_id, acao, usuario) VALUES (?, 'Transferido para outro Workspace', ?)", [cardId, req.session.user.nome]);
        await dbPromise.query("DELETE FROM kanban_cards_etiquetas WHERE card_id = ?", [cardId]);

        // Aplica automações do workspace de destino ao transferir o card
        if (destino && destino.espaco_id) {
            const autoDestino = await buscarAutomacoesWorkspace(destino.espaco_id);
            const regrasAtivas = (autoDestino.regras || []).filter(r => r.ativo);
            const novaColStr = String(novaColunaId);

            const colsConclusao = new Set();
            regrasAtivas.forEach(r => {
                if (r.tipo === "concluir_ao_mover" && Array.isArray(r.colunas)) {
                    r.colunas.forEach(c => colsConclusao.add(String(c)));
                } else if (r.tipo === "mover_ao_concluir" && r.colunaId) {
                    colsConclusao.add(String(r.colunaId));
                }
            });

            const deveConcluir = regrasAtivas.some(
                r => r.tipo === "concluir_ao_mover" && Array.isArray(r.colunas) && r.colunas.includes(novaColStr)
            );
            const deveReabrir = !deveConcluir &&
                Number(origem?.concluido) &&
                regrasAtivas.some(r => r.tipo === "reabrir_ao_sair") &&
                !colsConclusao.has(novaColStr);

            if (deveConcluir) {
                const novaPrio = origem?.prioridade === "alta" ? "normal" : (origem?.prioridade || "normal");
                await dbPromise.query(
                    "UPDATE kanban_cards SET concluido = 1, prioridade = ? WHERE id = ?",
                    [novaPrio, cardId]
                );
                await dbPromise.query(
                    "INSERT INTO kanban_historico (card_id, acao, usuario) VALUES (?, 'Card concluído automaticamente (automação)', 'Sistema')",
                    [cardId]
                );
            } else if (deveReabrir) {
                await dbPromise.query("UPDATE kanban_cards SET concluido = 0 WHERE id = ?", [cardId]);
                await dbPromise.query(
                    "INSERT INTO kanban_historico (card_id, acao, usuario) VALUES (?, 'Card reaberto automaticamente (automação)', 'Sistema')",
                    [cardId]
                );
            }

            const etiquetasAplicar = new Set();
            regrasAtivas.forEach(r => {
                if (r.tipo === "etiqueta_ao_mover" && String(r.colunaId) === novaColStr && r.etiquetaId) {
                    etiquetasAplicar.add(Number(r.etiquetaId));
                }
            });
            for (const etiqId of etiquetasAplicar) {
                if (!isNaN(etiqId)) {
                    await dbPromise.query(
                        "INSERT INTO kanban_cards_etiquetas (card_id, etiqueta_id) VALUES (?, ?)",
                        [cardId, etiqId]
                    );
                }
            }

            const regraPrio = regrasAtivas.find(
                r => r.tipo === "prioridade_ao_mover" && String(r.colunaId) === novaColStr && r.prioridade
            );
            if (regraPrio) {
                await dbPromise.query(
                    "UPDATE kanban_cards SET prioridade = ? WHERE id = ?",
                    [regraPrio.prioridade, cardId]
                );
            }
        }

        const tituloCardTransf = origem?.titulo ? `"${origem.titulo}"` : "Sem título";
        registrarLogSistema(
            req.session.user.nome,
            'Transferência de Card',
            'Kanban Cards',
            `Card ID ${cardId} (${tituloCardTransf}) transferido para a coluna "${destino?.coluna_nome || novaColunaId}" (${destino?.espaco_nome || 'Workspace'}).`
        );

        const registrarRastreio = req.app.get("registrarRastreioCard");
        if (registrarRastreio) {
            await registrarRastreio(
                "TRANSFERIDO",
                `Card #${cardId} (${tituloCardTransf}) | ${origem?.espaco_nome || '?'}/${origem?.coluna_nome || '?'} -> ${destino?.espaco_nome || '?'}/${destino?.coluna_nome || novaColunaId} | Por: ${req.session.user.nome}`,
                {
                    card_id: cardId,
                    titulo: origem?.titulo || null,
                    sessionId: req.sessionID,
                    origem: { espaco: origem?.espaco_nome || null, coluna_id: origem?.coluna_id || null, coluna: origem?.coluna_nome || null },
                    destino: { espaco: destino?.espaco_nome || null, coluna_id: novaColunaId, coluna: destino?.coluna_nome || null },
                    usuario: req.session.user.nome
                }
            );
        }

        res.json({ success: true });
    } catch(e) {
        console.error("Erro na transferência do card:", e);
        res.status(500).json({ success: false });
    }
});

//HISTÓRICO CARD KANBAN
router.get("/kanban/historico/:id", isLogged, (req, res) => {
    const cardId = req.params.id;

    const query = `
        SELECT h.*, MAX(u.foto) as foto 
        FROM kanban_historico h 
        LEFT JOIN usuarios u ON h.usuario COLLATE utf8mb4_unicode_ci = u.nome COLLATE utf8mb4_unicode_ci
        WHERE h.card_id = ? 
        GROUP BY h.id
        ORDER BY h.criado_em DESC
    `;

    db.query(query, [cardId], (err, historico) => {
        if (err) {
            console.error("Erro ao buscar histórico:", err);
            return res.status(500).json({ success: false });
        }
        res.json({ success: true, historico });
    });
});

// HELPER: EXTRAIR FORMATO (.png, .jpg, .pdf, etc.) E NOME DO ANEXO PARA LOGS
const extrairFormatoAnexo = (nomeOriginal, nomeArquivo, mimeType) => {
    const ext = (path.extname(nomeOriginal || "") || path.extname(nomeArquivo || "")).toLowerCase();
    if (ext) return ext;

    const mime = String(mimeType || "").toLowerCase();
    const mapaMime = {
        "image/jpeg": ".jpg",
        "image/jpg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
        "image/gif": ".gif",
        "image/svg+xml": ".svg",
        "application/pdf": ".pdf",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
        "application/vnd.ms-excel": ".xls",
        "text/csv": ".csv",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
        "application/msword": ".doc",
        "application/zip": ".zip",
        "application/x-rar-compressed": ".rar",
        "text/plain": ".txt"
    };
    if (mapaMime[mime]) return mapaMime[mime];
    if (mime.includes("/")) {
        const sub = mime.split("/")[1].split("+")[0].replace(/[^a-z0-9]/g, "");
        if (sub) return `.${sub}`;
    }
    return "formato desconhecido";
};

const formatarDetalheAnexo = (nomeOriginal, nomeArquivo, mimeType) => {
    const nome = String(nomeOriginal || path.basename(nomeArquivo || "") || "arquivo").trim();
    const formato = extrairFormatoAnexo(nomeOriginal, nomeArquivo, mimeType);
    return `"${nome}" [${formato}]`;
};

//UPLOAD ANEXOS CARDS KANBAN
router.post("/kanban/anexos/:id", isLogged, uploadKanban.array("anexo"), (req, res) => {
    if (!req.session.user) return res.status(401).send("Não autorizado");

    const cardId = req.params.id;
    const files = req.files;

    if (!files || files.length === 0) {
        return res.status(400).send("Nenhum arquivo enviado.");
    }

    const values = files.map(file => [
        cardId,
        file.originalname,
        "kanban/" + file.filename,
        file.mimetype,
        file.path
    ]);

    const query = "INSERT INTO kanban_anexos (card_id, nome_original, nome_arquivo, tipo, caminho) VALUES ?";

    db.query(query, [values], (err, result) => {
        if (err) {
            console.error("Erro ao salvar anexos:", err);
            return res.status(500).send("Erro ao guardar anexo.");
        }
        
        db.query("SELECT titulo FROM kanban_cards WHERE id = ?", [cardId], (errSel, rows) => {
            const tituloCard = (rows && rows.length > 0 && rows[0].titulo) ? rows[0].titulo : "Sem título";
            const usuarioNome = req.session.user ? req.session.user.nome : 'Sistema';
            const listaAnexos = files
                .map(f => formatarDetalheAnexo(f.originalname, f.filename, f.mimetype))
                .join(", ");
            const detalheArqs = listaAnexos ? ` (${listaAnexos})` : "";

            db.query("INSERT INTO notificacoes (mensagem, tipo) VALUES (?, 'kanban')", [`${usuarioNome} anexou arquivo(s) no card "${tituloCard}"`]);
            
            registrarLogSistema(usuarioNome, 'Anexo Adicionado', 'Kanban Cards', `Ficheiros anexados ao Card ID ${cardId} ("${tituloCard}")${detalheArqs}.`);

            const gerenciarSessoes = req.app.get("gerenciarSessoes");
            if (gerenciarSessoes) {
                gerenciarSessoes.atualizarPorSessao(
                    req.sessionID,
                    `Adicionou ${files.length} anexo(s)${detalheArqs} no card #${cardId} ("${tituloCard}")`,
                    "Kanban"
                );
            }
        });

        res.json({ success: true, message: "Anexos salvos com sucesso!" });
    });
});

//EXCLUIR UM ANEXO DO CARD KANBAN
router.delete("/kanban/anexos/:id", isLogged, (req, res) => {
    const anexoId = req.params.id;

    db.query("SELECT card_id, nome_arquivo, nome_original, tipo FROM kanban_anexos WHERE id = ?", [anexoId], (err, results) => {
        if (err || results.length === 0) return res.status(404).send("Anexo não encontrado");

        const anexo = results[0];
        const cardId = anexo.card_id;
        const filePath = path.join(__dirname, "uploads", anexo.nome_arquivo);

        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }

        db.query("DELETE FROM kanban_anexos WHERE id = ?", [anexoId], (deleteErr) => {
            if (deleteErr) return res.status(500).send("Erro ao excluir registro do banco");
            
            db.query("SELECT titulo FROM kanban_cards WHERE id = ?", [cardId], (errSel, rows) => {
                const tituloCard = (rows && rows.length > 0 && rows[0].titulo) ? rows[0].titulo : "Sem título";
                const usuarioNome = req.session.user ? req.session.user.nome : 'Sistema';
                const detalheAnexo = formatarDetalheAnexo(anexo.nome_original, anexo.nome_arquivo, anexo.tipo);

                db.query("INSERT INTO notificacoes (mensagem, tipo) VALUES (?, 'kanban')", [`${usuarioNome} removeu um anexo do card "${tituloCard}"`]);
                
                registrarLogSistema(usuarioNome, 'Anexo Excluído', 'Kanban Cards', `Anexo ID ${anexoId} (${detalheAnexo}) removido do Card ID ${cardId} ("${tituloCard}").`);

                const gerenciarSessoes = req.app.get("gerenciarSessoes");
                if (gerenciarSessoes) {
                    gerenciarSessoes.atualizarPorSessao(
                        req.sessionID,
                        `Excluiu o anexo ${detalheAnexo} do card #${cardId} ("${tituloCard}")`,
                        "Kanban"
                    );
                }
            });
            
            res.json({ success: true });
        });
    });
});

module.exports = router;