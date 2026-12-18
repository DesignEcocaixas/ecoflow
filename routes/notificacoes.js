const express = require("express");
const router = express.Router();
const db = require("../db");

//------------------------------------------------------------------------------ROTAS PARA NOTIFICAÇÕES------------------------------------------------------------------------------
//LISTAR NOTIFICAÇÕES
router.get("/notificacoes", (req, res) => {
    if (!req.session.user) {
        return res.status(401).json({ erro: "Não autorizado" });
    }

    db.query(
        "SELECT id, mensagem, tipo, criado_em FROM notificacoes ORDER BY criado_em DESC LIMIT 20",
        (err, results) => {
            if (err) {
                console.error("Erro ao buscar notificações:", err);
                return res.status(500).json({ erro: "Erro ao buscar notificações" });
            }

            const notificacoes = results || [];
            if (notificacoes.length === 0) {
                return res.json([]);
            }

            db.query("SELECT nome, foto FROM usuarios", (errUsers, usuariosRows) => {
                if (errUsers) {
                    console.error("Erro ao buscar fotos dos usuários para notificações:", errUsers);
                    return res.json(notificacoes);
                }

                // Ordena do nome mais longo para o mais curto para evitar match parcial errado
                const usuarios = (usuariosRows || [])
                    .filter(u => u && u.nome)
                    .map(u => ({
                        nome: String(u.nome).trim(),
                        nomeLower: String(u.nome).trim().toLowerCase(),
                        foto: u.foto || null
                    }))
                    .sort((a, b) => b.nomeLower.length - a.nomeLower.length);

                const enriquecidas = notificacoes.map(n => {
                    const msg = String(n.mensagem || "").trim();
                    const msgLower = msg.toLowerCase();

                    let autorEncontrado = null;

                    // 1. Prioridade: nome do usuário no início da mensagem
                    for (const u of usuarios) {
                        if (
                            msgLower === u.nomeLower ||
                            msgLower.startsWith(u.nomeLower + " ") ||
                            msgLower.startsWith(u.nomeLower + ":") ||
                            msgLower.startsWith(u.nomeLower + ",")
                        ) {
                            autorEncontrado = u;
                            break;
                        }
                    }

                    // 2. Fallback: nome citado em outra parte da mensagem
                    if (!autorEncontrado) {
                        for (const u of usuarios) {
                            if (msgLower.includes(u.nomeLower)) {
                                autorEncontrado = u;
                                break;
                            }
                        }
                    }

                    let usuarioNome = autorEncontrado ? autorEncontrado.nome : null;
                    if (!usuarioNome) {
                        if (msgLower.startsWith("omie ") || msgLower.includes("via omie")) {
                            usuarioNome = "Omie";
                        } else if (msgLower.startsWith("sistema ")) {
                            usuarioNome = "Sistema";
                        }
                    }

                    return {
                        ...n,
                        usuario_nome: usuarioNome,
                        usuario_foto: autorEncontrado ? autorEncontrado.foto : null
                    };
                });

                res.json(enriquecidas);
            });
        }
    );
});

//EXCLUIR NOTIFICAÇÃO
router.post("/notificacoes/:id/excluir", (req, res) => {
    if (!req.session.user) {
        return res.status(401).json({ sucesso: false, erro: "Não autorizado" });
    }

    const { id } = req.params;

    db.query("DELETE FROM notificacoes WHERE id = ?", [id], (err) => {
        if (err) {
            console.error("Erro ao remover notificação:", err);
            return res.status(500).json({
                sucesso: false,
                erro: "Erro ao remover notificação"
            });
        }

        res.json({ sucesso: true });
    });
});

//LIMPAR NOTIFICAÇÕES
router.post("/notificacoes/limpar", (req, res) => {
    if (!req.session.user) {
        return res.status(401).json({ sucesso: false, erro: "Não autorizado" });
    }

    db.query("DELETE FROM notificacoes", (err) => {
        if (err) {
            console.error("Erro ao limpar notificações:", err);
            return res.status(500).json({
                sucesso: false,
                erro: "Erro ao limpar notificações"
            });
        }

        res.json({ sucesso: true });
    });
});

/*app.get("/notificacoes", (req, res) => {
    if (!req.session.user) return res.redirect("/login");

    db.query("SELECT * FROM notificacoes ORDER BY criado_em DESC LIMIT 10", (err, results) => {
        if (err) {
            console.error("Erro ao buscar notificações:", err);
            return res.send([]);
        }
        res.json(results);
    });
});

app.post("/notificacoes/excluir/:id", (req, res) => {
    if (!req.session.user) return res.status(401).send("Não autorizado");

    const { id } = req.params;
    db.query("DELETE FROM notificacoes WHERE id = ?", [id], (err) => {
        if (err) {
            console.error("Erro ao excluir notificação:", err);
            return res.status(500).send("Erro ao excluir notificação");
        }
        res.sendStatus(200);
    });
});*/

module.exports = router;