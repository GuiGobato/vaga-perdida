import pg from "pg";

// O pg lê sozinho as variáveis PGHOST, PGUSER, PGPASSWORD... do arquivo .env
export const banco = new pg.Pool();

// Se o PostgreSQL reiniciar, a API avisa e reconecta na próxima consulta, em vez de cair.
banco.on("error", (erro) => console.error("Conexão com o banco caiu:", erro.message));
